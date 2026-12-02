// ===== 台股報價服務（廚房）：負責「抓資料＋整理成統一格式」，不管畫面長怎樣 =====
// 來源分工：
//   Yahoo Finance  → 主要報價（盤中約延遲 20 分鐘，上市 .TW／上櫃 .TWO 都有）
//   證交所 OpenAPI → ① 上市股票中文名稱 ② Yahoo 掛掉時的備援收盤價
//   櫃買中心 OpenAPI → 上櫃股票中文名稱（這個 API 有時很慢，失敗就算了）
import axios from 'axios'
import { remember } from '../utils/cache.js'
import { KNOWN_NAMES } from '../config/stockGroups.js' // 分類設定裡寫的中文名稱，當最後的備用

// Yahoo 有兩台主機提供一樣的資料：第一台失敗（例如被限流）就換第二台再試
const YAHOO_HOSTS = ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com']
const TWSE_URL = 'https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL'
const TPEX_URL = 'https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes'

// Yahoo 不接受 axios 預設的自我介紹，要假裝成一般瀏覽器
const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
  Accept: 'application/json',
}

// 打 Yahoo：依序試兩台主機
// 404 = 真的沒有這個代號，換主機也一樣 → 直接往外丟；其他錯誤（429 限流、逾時…）→ 換下一台
const yahooGet = async (symbol) => {
  let lastError
  for (const host of YAHOO_HOSTS) {
    try {
      const { data } = await axios.get(`${host}/v8/finance/chart/${symbol}`, {
        params: { interval: '1d', range: '1d' }, // range=1d 時 chartPreviousClose 才是「昨收」
        headers: BROWSER_HEADERS,
        timeout: 8000,
      })
      return data
    } catch (error) {
      if (error.response?.status === 404) throw error
      lastError = error
      // 把「哪台主機、什麼錯誤」記清楚：429 = 被限流、ECONNRESET = 被擋、ECONNABORTED = 逾時
      console.error(`[Yahoo] ${symbol} @ ${host} 失敗：`, error.response?.status || error.code || error.message)
    }
  }
  throw lastError
}

// ---------- 小工具 ----------

// 是不是「正常的數字」（排除 undefined、null、NaN、字串）
const isNum = (n) => typeof n === 'number' && Number.isFinite(n)

// 民國日期字串 '1151127' → JavaScript Date（當天 13:30 台北時間 = 05:30 UTC）；格式不對就用現在時間
const rocToDate = (s) => {
  const str = String(s ?? '')
  if (!/^\d{7}$/.test(str)) return new Date()
  return new Date(Date.UTC(Number(str.slice(0, 3)) + 1911, Number(str.slice(3, 5)) - 1, Number(str.slice(5, 7)), 5, 30))
}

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

// ---------- 名稱表（中文名稱＋備援資料）----------
// 兩張表的共同規則：抓成功 → 存久一點；抓失敗 → 存「空表」幾分鐘，避免每次查詢都卡在壞掉的 API 上

// 證交所全部上市股票（約 1400 筆、約 300KB），整理成 { '2330': {...}, '0050': {...} } 方便用代號查
// 這份資料一天只更新一次（收盤後），存 1 小時就夠新，又不會一直重複下載
const getTwseDaily = () =>
  remember(
    'twseDaily',
    (table) => (Object.keys(table).length ? 60 * 60 : 5 * 60), // 成功存 1 小時、失敗存 5 分鐘
    async () => {
      try {
        const { data } = await axios.get(TWSE_URL, { timeout: 8000 })
        if (!Array.isArray(data)) throw new Error('回傳格式不是陣列')
        return Object.fromEntries(data.map((s) => [s.Code, s])) // [[代號, 資料], ...] → 物件
      } catch (error) {
        console.error('[TWSE] 名稱表抓取失敗：', error.code || error.message)
        return {}
      }
    },
  )

// 櫃買中心上櫃股票名稱：{ '6547': '高端疫苗', ... }
const getTpexNames = () =>
  remember(
    'tpexNames',
    (table) => (Object.keys(table).length ? 24 * 60 * 60 : 10 * 60), // 成功存 1 天、失敗存 10 分鐘
    async () => {
      try {
        const { data } = await axios.get(TPEX_URL, { timeout: 5000 })
        if (!Array.isArray(data)) throw new Error('回傳格式不是陣列')
        return Object.fromEntries(data.map((s) => [s.SecuritiesCompanyCode, s.CompanyName]))
      } catch (error) {
        console.error('[TPEx] 名稱表抓取失敗：', error.code || error.message)
        return {}
      }
    },
  )

// 查中文名稱：上市名單 → 上櫃名單 → 分類設定檔 → 都沒有就回傳 undefined
// （債券 ETF 不在上櫃「股票」名單裡，Yahoo 又只給英文的投信公司名，就靠設定檔補上）
const lookupName = async (code) => {
  const daily = await getTwseDaily()
  if (daily[code]) return daily[code].Name
  const tpex = await getTpexNames()
  return tpex[code] || KNOWN_NAMES[code]
}

// ---------- 報價來源 ----------

// 先用名稱表判斷「上市還是上櫃」，只打一次 Yahoo
// 不判斷的話，上櫃股每次都要先打 .TW 吃一個 404，再打 .TWO —— 白白多一次網路請求
const guessSuffixes = async (code) => {
  if ((await getTwseDaily())[code]) return ['TW'] // 在上市名單裡
  if ((await getTpexNames())[code]) return ['TWO'] // 在上櫃名單裡
  if (/^\d+B$/.test(code)) return ['TWO', 'TW'] // 代號結尾是 B 的債券 ETF 幾乎都在櫃買中心，先試 .TWO
  return ['TW', 'TWO'] // 都判斷不出來（新上市、或名稱表暫時抓不到）→ 兩個都試
}

// 主要：Yahoo。依 suffixes 順序試，查不到就試下一個；全部都沒有 → 回傳 null（查無此股）
const fetchYahoo = async (code, suffixes) => {
  for (const suffix of suffixes) {
    let data
    try {
      data = await yahooGet(`${code}.${suffix}`)
    } catch (error) {
      if (error.response?.status === 404) continue // 這個後綴沒有這檔 → 換下一個後綴
      throw error // 其他錯誤（逾時、被擋）→ 往外丟，讓外層改用備援
    }

    const result = data?.chart?.result?.[0] // ?. 一路檢查，任何一層不存在都不會報錯
    const m = result?.meta
    // 有回應但沒有價格（例如已下市、停牌）→ 當作這個後綴查不到
    if (!isNum(m?.regularMarketPrice) || !isNum(m?.chartPreviousClose)) continue

    return {
      code,
      suffix,
      name: m.shortName, // 英文名，之後會換成中文
      price: m.regularMarketPrice,
      prevClose: m.chartPreviousClose,
      open: result.indicators?.quote?.[0]?.open?.[0] ?? null, // 開盤價不在 meta，在 K 線資料裡
      high: m.regularMarketDayHigh ?? null,
      low: m.regularMarketDayLow ?? null,
      volume: m.regularMarketVolume ?? null, // 單位：股
      time: isNum(m.regularMarketTime) ? new Date(m.regularMarketTime * 1000) : new Date(), // 秒 → 毫秒
      source: 'Yahoo',
    }
  }
  return null
}

// 備援：證交所 OpenAPI 的收盤資料（只有上市，而且可能是前一個交易日）
const fetchTwseFallback = async (code) => {
  const daily = await getTwseDaily()
  const s = daily[code]
  const close = Number(s?.ClosingPrice) // OpenAPI 的數字都是字串，要轉型
  if (!s || !close) return null // 查不到或當天沒成交
  const change = Number(s.Change) || 0
  return {
    code,
    suffix: 'TW',
    name: s.Name,
    price: close,
    prevClose: close - change, // 昨收 = 收盤 − 漲跌
    open: Number(s.OpeningPrice) || null,
    high: Number(s.HighestPrice) || null,
    low: Number(s.LowestPrice) || null,
    volume: Number(s.TradeVolume) || null, // 單位：股
    time: rocToDate(s.Date),
    source: '證交所',
  }
}

// ---------- 對外只開放這一個函式 ----------

// 查一檔股票，回傳統一格式；查不到回傳 null
// 快取：Yahoo 的資料存 60 秒；備援（證交所舊資料）只存 15 秒 —— 讓使用者按「更新」時很快就能再試 Yahoo
export const getQuote = (code) =>
  remember(`quote:${code}`, (q) => (q.fallback ? 15 : 60), async () => {
    let quote = null
    let yahooFailed = false
    try {
      quote = await fetchYahoo(code, await guessSuffixes(code))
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
    quote.fallback = quote.source !== 'Yahoo' // 是不是備援資料（卡片要大大警告）
    quote.status = quote.fallback ? '證交所收盤資料' : marketStatus(quote.time)
    return quote
  })
