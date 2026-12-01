// ===== 實價登錄服務（廚房）=====
// 新北、臺北兩個平台的欄位名稱和單位都不一樣，
// 這裡各寫一個 adapter（轉接頭），把兩邊統一成同一種格式，模板就不用管資料是哪來的
import axios from 'axios'
import { remember } from '../utils/cache.js'
import { CITIES } from '../config/districts.js'
import { toPing, toWanPerPing, rocMonth, toHalfWidth, toFloor } from '../utils/units.js'

// 快取時間：政府平台每 7～10 天才更新一次，存 24 小時就夠新
// （板橋一次要下載約 3MB，存久一點可以大幅減少重複下載）
const ONE_DAY = 24 * 60 * 60
const TEN_MINUTES = 10 * 60

// 單次下載上限 30MB：萬一對方回傳異常巨大的資料，寧可放棄也不要把 Render 的記憶體（512MB）塞爆
const MAX_DOWNLOAD = 30 * 1024 * 1024

// 特殊交易（親友間買賣等）價格不具參考性，排除
const isSpecial = (note) => /親友|特殊關係|員工/.test(note)

// 組出「3房2廳2衛」；三個都是 0 或空白（例如店面）就回傳空字串
const layout = (r, l, b) => (Number(r) || Number(l) || Number(b) ? `${Number(r) || 0}房${Number(l) || 0}廳${Number(b) || 0}衛` : '')

// ---------- 新北 adapter ----------
// 欄位：rps01 交易標的、rps07 日期（民國）、rps21 總價（元）、rps22 單價（元/㎡）、rps15 面積（㎡）…
const fromNtpc = (x) => {
  const area = Number(x.rps15_area) || 0
  const total = Number(x.rps21_amountsunitdollars) || 0
  const unit = Number(x.rps22_amountsunitdollars) || 0 // 元/㎡
  const ping = toPing(area) // ㎡ → 坪
  return {
    kind: x.rps01 || '',
    type: (x.rps11 || '').split('(')[0], // '住宅大樓(11層含以上有電梯)' → '住宅大樓'
    date: String(x.rps07_yyymmddroc || ''),
    address: toHalfWidth(x.rps02), // 新北的門牌是全形數字
    totalWan: total / 10000, // 元 → 萬
    ping,
    unitWan: unit ? toWanPerPing(unit) : ping ? total / 10000 / ping : 0, // 單價缺值就自己算（面積 0 時避免除以 0）
    layout: layout(x.rps16_quantity, x.rps17_quantity, x.rps18_quantity),
    floor: [toFloor(x.rps09), toFloor(x.rps10)].filter(Boolean).join(' / '), // '4F / 20F'
    parkWan: (Number(x.rps25_amountsunitdollars) || 0) / 10000,
    note: x.rps26 || '',
  }
}

// ---------- 臺北 adapter ----------
// 臺北實價周報的單位已經是「萬元、坪、萬/坪」，不用換算；但混有租賃、預售屋，要先過濾
const fromTaipei = (x) => {
  const ping = Number(x.farea) || 0
  const totalWan = Number(x.tprice) || 0
  return {
    kind: x.case_f || '',
    type: (x.buitype || '').split('(')[0],
    date: String(x.sdate || ''),
    address: `臺北市${x.district || ''}${toHalfWidth(x.location)}`, // 臺北的 location 不含市、區，自己補上
    totalWan,
    ping,
    unitWan: Number(x.uprice) || (ping ? totalWan / ping : 0),
    layout: layout(x.build_r, x.build_l, x.build_b),
    floor: [toFloor(x.sbuild), Number(x.tbuild) ? `${Number(x.tbuild)}F` : ''].filter(Boolean).join(' / '),
    parkWan: Number(x.pprice) || 0,
    note: x.rmnote || '',
  }
}

// 共同的過濾＋排序：只留有建物、價格面積正常、非特殊交易，依日期新到舊
const clean = (list) =>
  list
    .filter((h) => h.kind.includes('建物') && h.totalWan > 0 && h.ping > 0 && h.unitWan > 0 && !isSpecial(h.note))
    .map((h) => ({ ...h, dateText: rocMonth(h.date) }))
    // 用「數字」比大小：如果用字串比，民國 99 年的 '990101' 會被排在 115 年的 '1150101' 前面
    .sort((a, b) => Number(b.date) - Number(a.date))

// ---------- 抓資料 ----------

// 新北：一個行政區一個資料集。一頁 5000 筆，板橋約 4700 筆一頁就夠；
// 萬一以後超過 5000 筆，就繼續抓下一頁（最多 5 頁，避免無限迴圈）
const fetchNtpc = async (dist) => {
  const id = CITIES.NTPC.datasetIds[dist]
  if (!id) return []
  const SIZE = 5000
  let rows = []
  for (let page = 0; page < 5; page++) {
    const { data } = await axios.get(`https://data.ntpc.gov.tw/api/datasets/${id}/json`, {
      params: { page, size: SIZE },
      timeout: 15000,
      maxContentLength: MAX_DOWNLOAD,
    })
    if (!Array.isArray(data)) throw new Error('新北資料格式不對（不是陣列）')
    rows = rows.concat(data)
    if (data.length < SIZE) break // 這頁沒滿 → 已經是最後一頁
  }
  return clean(rows.map(fromNtpc))
}

// 臺北：全市一個資料集（每週約 1000 筆），整份抓下來快取，各區共用
const fetchTaipeiAll = () =>
  remember('taipeiWeekly', ONE_DAY, async () => {
    const url = `https://data.taipei/api/v1/dataset/${CITIES.TPE.datasetId}`
    let rows = []
    // data.taipei 一次最多 1000 筆，用 offset 一頁一頁拿，直到拿完（最多 10 頁）
    for (let offset = 0; offset < 10000; offset += 1000) {
      const { data } = await axios.get(url, {
        params: { scope: 'resourceAquire', limit: 1000, offset },
        timeout: 15000,
        maxContentLength: MAX_DOWNLOAD,
      })
      const page = data?.result?.results
      if (!Array.isArray(page)) throw new Error('臺北資料格式不對（找不到 result.results）')
      rows = rows.concat(page)
      if (page.length < 1000) break
    }
    return rows.filter((x) => x.case_t === '買賣') // 去掉租賃、預售屋
  })

const fetchTaipei = async (dist) => {
  const rows = await fetchTaipeiAll()
  return clean(rows.filter((x) => x.district === dist).map(fromTaipei))
}

// ---------- 對外只開放這一個函式 ----------

// 回傳某縣市某區「整理好、排好序」的成交清單（翻頁直接從快取切，不重打 API）
// 有資料存 24 小時；查無資料只存 10 分鐘（萬一是對方暫時出問題，等一下就會重抓）
// 抓取失敗會丟出錯誤（不會存進快取），由 commands/house.js 接住並回覆友善訊息
// 注意：快取存的是「整理過」的精簡資料，原始的 30 多個欄位用完就丟，比較省記憶體
export const getDeals = (city, dist) =>
  remember(
    `deals:${city}:${dist}`,
    (list) => (list.length ? ONE_DAY : TEN_MINUTES),
    () => (city === 'TPE' ? fetchTaipei(dist) : fetchNtpc(dist)),
  )
