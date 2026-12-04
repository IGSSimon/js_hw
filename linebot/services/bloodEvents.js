// ===== 今日捐血活動服務（廚房）=====
// 固定捐血點之外，各地每天還有公司、社團、廟宇辦的「捐血活動」（捐血車開過去一天）
// 資料來源一樣是台灣血液基金會的「捐血地點查詢」，但用法不同：
//   ・依日期查詢可以直接用網址參數（GET），不用像固定點那樣先領 token 再送表單
//   ・活動頁面沒有座標（全部是 0,0）→ 有「配合某某站」的直接借用那個站的座標，其他的用 Nominatim 估算
import axios from 'axios'
import * as cheerio from 'cheerio'
import { remember } from '../utils/cache.js'
import { parseArea } from '../utils/area.js'
import { haversine } from '../utils/distance.js'
import { CITY_NEIGHBORS } from '../config/cityNeighbors.js'
import { BOT_UA, normalize, cleanHours, toRoad, geocode, getStationsWithCoords } from './bloodStations.js'

const BLOOD_BASE = 'https://www.blood.org.tw'
const PAGE_SIZE = 50
const MAX_PAGES = 6 // 最多讀 6 頁（300 筆）；假日全台大約 100 場活動，6 頁很夠用
const GEO_LIMIT = 12 // 一次最多幫 12 個地點查座標（Nominatim 每秒 1 次，12 個約 13 秒）
const FIFTEEN_MINUTES = 15 * 60

// ---------- 時間（伺服器在新加坡 / 美國，一律換算成台灣時間）----------

// 現在的台灣日期和「從午夜算起第幾分鐘」：{ date: '2026/12/04', minutes: 815 }（13:35）
export const taipeiNow = () => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23', // 24 小時制，午夜是 00 不是 24
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]), // [{type:'year', value:'2026'}, …] → { year: '2026', … }
  )
  return { date: `${parts.year}/${parts.month}/${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}

// '09:30~16:30' → { start: 570, end: 990 }（分鐘）；看不懂就回傳 null
const parseHours = (hours) => {
  const m = String(hours).match(/(\d{1,2}):(\d{2})\s*[~～-]\s*(\d{1,2}):(\d{2})/)
  if (!m) return null
  return { start: m[1] * 60 + Number(m[2]), end: m[3] * 60 + Number(m[4]) } // m[1] * 60：字串乘數字會自動轉數字
}

// 570 → '09:30'
const hhmm = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

// 活動狀態：還沒開始 / 進行中 / 已結束
const statusOf = (event, nowMinutes) => {
  const t = parseHours(event.hours)
  if (!t) return { state: 'unknown', text: '' }
  if (nowMinutes < t.start) return { state: 'upcoming', text: `${hhmm(t.start)} 開始` }
  if (nowMinutes < t.end) return { state: 'ongoing', text: `進行中・到 ${hhmm(t.end)}` }
  return { state: 'ended', text: '已結束' }
}

// ---------- ① 今天的活動清單 ----------

// 讀一頁：網址參數就能查（pgsz 每頁筆數、donationdatebegin/end 日期、page 第幾頁）
const fetchPage = async (date, page) => {
  const { data } = await axios.get(`${BLOOD_BASE}/xcevent`, {
    params: { pgsz: PAGE_SIZE, donationdatebegin: date, donationdateend: date, openwithgeo: 'N', page },
    headers: { 'User-Agent': BOT_UA },
    timeout: 10000,
  })
  const $ = cheerio.load(data)
  return $('table.rwdTable tr')
    .slice(1)
    .map((i, tr) => {
      const $td = $(tr).find('td')
      const $title = $(tr).find('td.title')
      const waiting = $(tr).find('td.waiting_num').text().trim()
      return {
        // 網站用 class 分類：station 固定點、mobile 巡迴車、drive 活動
        kind: $title.hasClass('drive') ? 'drive' : $title.hasClass('mobile') ? 'mobile' : 'station',
        date: $td.eq(1).text().trim(), // 第 2 格是日期（固定點這格是空的）
        sid: new URL($title.find('a').attr('href') || '', BLOOD_BASE).searchParams.get('sid'),
        sponsor: $title.find('a').text().trim(), // 活動的「捐血點/主辦單位」欄位，通常是主辦單位名稱
        address: normalize($(tr).find('td.location').text().trim()),
        hours: cleanHours($td.eq(0).text().trim()),
        waiting: /^\d+$/.test(waiting) ? Number(waiting) : null,
      }
    })
    .get()
}

// 今天全台的活動（存 15 分鐘）。一頁一頁讀，讀到「不滿一頁」就代表最後一頁了
const getTodayEvents = (date) =>
  remember(`bloodEvents:${date}`, FIFTEEN_MINUTES, async () => {
    const rows = []
    for (let page = 1; page <= MAX_PAGES; page++) {
      const list = await fetchPage(date, page)
      rows.push(...list)
      if (list.length < PAGE_SIZE) break
    }
    // 依日期查詢時，固定點也會混在清單後面 → 只留「今天的活動」
    return rows.filter((r) => r.kind !== 'station' && r.date === date && r.sid && r.address)
  })

// ---------- ② 座標 ----------

// 地址括號裡如果寫「配合新莊號」「豐原捐血室」，代表活動辦在那個固定點 → 直接用固定點的精確座標
// '新北市新莊區中華路+復興路口(配合新莊號)' + 固定點清單 → 新莊號捐血車
const findPartner = (address, stations) => {
  const hint = (address.match(/[(（]([^()（）]+)[)）]\s*$/) || [])[1]?.replace(/^配合/, '').trim()
  if (!hint) return null
  const key = hint.replace(/(號|站|室)$/, '') // '新莊號' → '新莊'、'板橋站' → '板橋'
  if (key.length < 2) return null // 太短（例如只寫「(室)」）容易認錯，乾脆不配對
  const city = parseArea(address)?.city
  return (
    stations.find(
      (s) =>
        s.coord &&
        (s.name === hint || s.name.startsWith(key)) &&
        (!s.area?.city || !city || s.area.city === city), // 同名但不同縣市的不算
    ) || null
  )
}

// ---------- ③ 對外：找今天附近的活動 ----------

// lat, lng：使用者座標；userArea：{ city, dist }（從使用者傳的位置解析，可能是 null）
export const findTodayEvents = async (lat, lng, userArea, count = 5) => {
  const now = taipeiNow()
  const [events, fixed] = await Promise.all([
    getTodayEvents(now.date),
    getStationsWithCoords().catch(() => ({ list: [] })), // 固定點只是拿來借座標，失敗也沒關係
  ])

  // 1. 去掉已經結束的
  const open = events.map((e) => ({ ...e, status: statusOf(e, now.minutes) })).filter((e) => e.status.state !== 'ended')

  // 2. 只看「同縣市＋隔壁縣市」，並依「同區 → 同市 → 隔壁市」排好查座標的先後順序
  const near = userArea?.city ? [userArea.city, ...(CITY_NEIGHBORS[userArea.city] || [])] : null
  const rank = (e) => {
    const area = parseArea(e.address)
    if (!near) return 0 // 不知道使用者在哪個縣市 → 全部一視同仁
    if (!area || !near.includes(area.city)) return 9 // 不在附近縣市 → 等一下排除
    if (area.city === userArea.city) return area.dist === userArea.dist ? 0 : 1
    return 2
  }
  const candidates = open
    .map((e) => ({ ...e, rank: rank(e) }))
    .filter((e) => e.rank < 9)
    .sort((a, b) => a.rank - b.rank)

  // 3. 找座標：有配合固定點的直接借；其他的用路名查（最多查 GEO_LIMIT 個不同路名）
  const located = []
  let geoCount = 0
  for (const e of candidates) {
    const partner = findPartner(e.address, fixed.list)
    if (partner) {
      located.push({ ...e, partner: partner.name, coord: { ...partner.coord } })
      continue
    }
    const road = toRoad(e.address)
    let coord = null
    if (geoCount < GEO_LIMIT) {
      geoCount++ // 同一條路第二次查會直接用快取，不會真的再打 Nominatim
      const g = await geocode(road)
      if (g?.lat) coord = { lat: g.lat, lng: g.lng, precision: 'road' }
    }
    located.push({ ...e, partner: null, coord })
  }

  // 4. 算距離、排序：有座標的依距離；沒座標的排後面（維持同區 → 同市的順序）
  const withKm = located.map((e) => ({ ...e, km: e.coord ? haversine(lat, lng, e.coord.lat, e.coord.lng) : null }))
  const sorted = [
    ...withKm.filter((e) => e.km !== null).sort((a, b) => a.km - b.km),
    ...withKm.filter((e) => e.km === null),
  ]

  return {
    list: sorted.slice(0, count),
    nearbyTotal: candidates.length, // 附近縣市今天還沒結束的活動數
    todayTotal: events.length, // 全台今天的活動數
    cities: near, // 搜尋了哪些縣市（摘要文字用）
    date: now.date,
  }
}
