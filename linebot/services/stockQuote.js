// ===== 台股報價服務（廚房）：負責「抓資料＋整理成統一格式」，不管畫面長怎樣 =====
// 來源分工：
//   Yahoo Finance  → 主要報價（盤中約延遲 20 分鐘，上市 .TW／上櫃 .TWO 都有）
//   證交所 OpenAPI → ① 上市股票中文名稱 ② Yahoo 掛掉時的備援收盤價
//   櫃買中心 OpenAPI → 上櫃股票中文名稱（這個 API 有時很慢，失敗就算了）
import axios from 'axios'
import { getCache, setCache, remember } from '../utils/cache.js'

const YAHOO_URL = 'https://query1.finance.yahoo.com/v8/finance/chart/'
const TWSE_URL = 'https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL'
const TPEX_URL = 'https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes'

// Yahoo 不接受 axios 預設的自我介紹，要假裝成一般瀏覽器
const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
}

// ---------- 小工具 ----------

// 民國日期字串 '1151127' → JavaScript Date（當天 13:30 台北時間 = 05:30 UTC）
const rocToDate = (s) => new Date(Date.UTC(Number(s.slice(0, 3)) + 1911, Number(s.slice(3, 5)) - 1, Number(s.slice(5, 7)), 5, 30))

// Date → '12/1 11:21'（固定用台北時區，不管伺服器在哪個國家）
// 日期、時間分開格式化再用「一般空白」接起來：
// 如果一次用 toLocaleString，中間會是「細空白 U+2009」，LINE 字型幾乎看不見，會變成 '12/113:30'
const formatTime = (date) => {
  const tz = { timeZone: 'Asia/Taipei' }
  const day = date.toLocaleDateString('zh-TW', { ...tz, month: 'numeric', day: 'numeric' }) // '12/1'
  const time = date.toLocaleTimeString('en-GB', { ...tz, hour: '2-digit', minute: '2-digit' }) // '13:30'（24 小時制）
  return `${day} ${time}`
}

// 判斷是「盤中」還是「收盤」：資料是今天的、而且現在是 09:00～13:35 → 盤中
const marketStatus = (date) => {
  const now = new Date()
  const day = (d) => d.toLocaleDateString('zh-TW', { timeZone: 'Asia/Taipei' })
  // 'en-GB' 會輸出 '11:41' 這種 24 小時制，去掉冒號變成 1141 方便比大小
  const hhmm = Number(now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit' }).replace(':', ''))
  return day(now) === day(date) && hhmm >= 900 && hhmm < 1335 ? '盤中・約延遲 20 分鐘' : '收盤價'
}

// ---------- 中文名稱 ----------

// 證交所全部上市股票（約 1400 筆），整理成 { '2330': {...}, '0050': {...} } 方便用代號查，快取 30 分鐘
const getTwseDaily = () =>
  remember('twseDaily', 30 * 60, async () => {
    const { data } = await axios.get(TWSE_URL, { timeout: 8000 })
    return Object.fromEntries(data.map((s) => [s.Code, s])) // [[代號, 資料], ...] → 物件
  })

// 櫃買中心上櫃股票名稱：成功快取 24 小時；失敗快取「空表」10 分鐘，避免每次都卡在這支慢 API
const getTpexNames = async () => {
  const cached = getCache('tpexNames')
  if (cached) return cached
  try {
    const { data } = await axios.get(TPEX_URL, { timeout: 5000 })
    const names = Object.fromEntries(data.map((s) => [s.SecuritiesCompanyCode, s.CompanyName]))
    setCache('tpexNames', names, 24 * 60 * 60)
    return names
  } catch (error) {
    console.error('[TPEx] 名稱表抓取失敗：', error.code || error.message)
    setCache('tpexNames', {}, 10 * 60)
    return {}
  }
}

// 查中文名稱：先找上市，再找上櫃，都沒有就回傳 undefined
const lookupName = async (code) => {
  const daily = await getTwseDaily().catch(() => ({})) // 失敗就當作空表
  if (daily[code]) return daily[code].Name
  const tpex = await getTpexNames()
  return tpex[code]
}

// ---------- 報價來源 ----------

// 主要：Yahoo。先試上市 .TW，404 再試上櫃 .TWO；兩個都 404 → 回傳 null（查無此股）
const fetchYahoo = async (code) => {
  for (const suffix of ['TW', 'TWO']) {
    try {
      const { data } = await axios.get(`${YAHOO_URL}${code}.${suffix}`, {
        params: { interval: '1d', range: '1d' }, // range=1d 時 chartPreviousClose 才是「昨收」
        headers: BROWSER_HEADERS,
        timeout: 8000,
      })
      const result = data.chart.result[0]
      const m = result.meta // meta 裡放著最新報價摘要
      return {
        code,
        suffix,
        name: m.shortName, // 英文名，之後會換成中文
        price: m.regularMarketPrice,
        prevClose: m.chartPreviousClose,
        open: result.indicators.quote[0].open?.[0] ?? null, // 開盤價不在 meta，在 K 線資料裡
        high: m.regularMarketDayHigh,
        low: m.regularMarketDayLow,
        volume: m.regularMarketVolume, // 單位：股
        time: new Date(m.regularMarketTime * 1000), // 秒 → 毫秒
        source: 'Yahoo',
      }
    } catch (error) {
      if (error.response?.status === 404) continue // 這個後綴沒有這檔 → 換下一個後綴
      throw error // 其他錯誤（逾時、被擋）→ 往外丟，讓外層改用備援
    }
  }
  return null
}

// 備援：證交所 OpenAPI 的收盤資料（只有上市，而且可能是前一個交易日）
const fetchTwseFallback = async (code) => {
  const daily = await getTwseDaily().catch(() => ({}))
  const s = daily[code]
  if (!s || !Number(s.ClosingPrice)) return null // 查不到或當天沒成交
  const close = Number(s.ClosingPrice) // OpenAPI 的數字都是字串，要轉型
  return {
    code,
    suffix: 'TW',
    name: s.Name,
    price: close,
    prevClose: close - Number(s.Change), // 昨收 = 收盤 − 漲跌
    open: Number(s.OpeningPrice),
    high: Number(s.HighestPrice),
    low: Number(s.LowestPrice),
    volume: Number(s.TradeVolume), // 單位：股
    time: rocToDate(s.Date),
    source: '證交所',
  }
}

// ---------- 對外只開放這一個函式 ----------

// 查一檔股票，回傳統一格式；查不到回傳 null。同一檔 60 秒內重複查直接用快取
export const getQuote = (code) =>
  remember(`quote:${code}`, 60, async () => {
    let quote = null
    let yahooFailed = false
    try {
      quote = await fetchYahoo(code)
    } catch (error) {
      yahooFailed = true
      console.error(`[Yahoo] ${code} 失敗，改用證交所備援：`, error.code || error.response?.status || error.message)
    }
    if (!quote) quote = await fetchTwseFallback(code)
    // 分清楚兩種「沒有」：Yahoo 壞掉又沒備援 → 丟錯誤（暫時查不到）；Yahoo 正常但查無此股 → null（代號錯）
    if (!quote && yahooFailed) throw new Error('報價來源暫時無法連線')
    if (!quote) return null

    quote.name = (await lookupName(code)) || quote.name || code // 中文名 → 英文名 → 代號
    quote.timeText = formatTime(quote.time)
    quote.status = quote.source === 'Yahoo' ? marketStatus(quote.time) : '證交所收盤資料'
    return quote
  })
