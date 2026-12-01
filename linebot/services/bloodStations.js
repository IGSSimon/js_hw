// ===== 捐血站服務（廚房）=====
// 步驟：① 從臺北市開放資料抓捐血站（只有地址，沒有座標）
//       ② 用 OpenStreetMap Nominatim 把地址轉成座標（只能查到「路名」等級，誤差約幾百公尺）
//       ③ 跟使用者的位置算直線距離、排序
import axios from 'axios'
import { remember } from '../utils/cache.js'
import { parseArea } from '../utils/area.js'
import { toHalfWidth } from '../utils/units.js'
import { haversine } from '../utils/distance.js'

const TAIPEI_URL = 'https://data.taipei/api/v1/dataset/ca736d37-2fd1-4e99-a1f4-221fd3b234a4'
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search'
// Nominatim 使用規定：要用 User-Agent 說明「我是誰、怎麼聯絡」，不能冒充瀏覽器
const NOMINATIM_UA = 'igssimon-linebot/1.0 (+https://github.com/IGSSimon/js_hw)'

const TEN_MINUTES = 10 * 60
const ONE_DAY = 24 * 60 * 60
const ONE_WEEK = 7 * ONE_DAY

// ---------- 地址整理 ----------

// 統一格式：全形 → 半形、台 → 臺、去空白、「1段」→「一段」
const normalize = (s) =>
  toHalfWidth(s)
    .replace(/台/g, '臺')
    .replace(/\s/g, '')
    .replace(/(\d)段/g, (m, d) => '〇一二三四五六七八九'[d] + '段')

// 只留到「路／街／大道（＋段）」：Nominatim 查不到門牌，但查得到路名
// '臺北市大安區大安路一段77號B1地下街' → '臺北市大安區大安路一段'
// '臺北市建國南路二段地下停車場入口旁空地' → '臺北市建國南路二段'
export const toRoad = (address) => {
  const s = normalize(address)
  const m = s.match(/^.*?(?:路|街|大道)(?:[一二三四五六七八九十]段)?/) // .*? 盡量少抓，抓到第一個路名就停
  return m ? m[0] : s
}

// 電話：資料裡混有亂碼 '?'，只留數字、空白、連字號給人看；撥號用的只留數字
const phoneText = (s) => String(s ?? '').replace(/[^\d\s-]/g, '').trim()
const phoneDial = (s) => String(s ?? '').replace(/\D/g, '')

// ---------- ① 捐血站清單 ----------

const getStations = () =>
  remember('bloodStations', (list) => (list.length ? ONE_DAY : TEN_MINUTES), async () => {
    const { data } = await axios.get(TAIPEI_URL, { params: { scope: 'resourceAquire', limit: 100 }, timeout: 10000 })
    const rows = data?.result?.results
    if (!Array.isArray(rows)) throw new Error('臺北捐血點資料格式不對')
    return rows
      .map((r) => {
        const address = normalize(r['設站地址'])
        return {
          name: String(r['捐血室名稱'] ?? '').trim(),
          address,
          phone: phoneText(r['電話']),
          tel: phoneDial(r['電話']),
          area: parseArea(address), // { city: '臺北市', dist: '北投區' }（有些地址沒寫區就是 null）
        }
      })
      .filter((s) => s.name && s.address)
  })

// ---------- ② 地址 → 座標（Nominatim）----------

// Nominatim 規定「每秒最多 1 次」→ 用「排隊叫號」的方式：每個請求都排在前一個後面，而且間隔至少 1.1 秒
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let queue = Promise.resolve()
let lastCallAt = 0
const throttled = (fn) => {
  const run = queue.then(async () => {
    const wait = 1100 - (Date.now() - lastCallAt)
    if (wait > 0) await sleep(wait)
    lastCallAt = Date.now()
    return fn()
  })
  queue = run.catch(() => {}) // 前一個失敗也不能卡住後面排隊的人
  return run
}

// 查一個地址的座標：找到 → { lat, lng }，存 7 天（地址不會常變）
// 查無結果 → { lat: null }，存 1 天；連線失敗 → null（不存，下次重試）
const geocode = (query) =>
  remember(
    `geo:${query}`,
    (g) => (g.lat ? ONE_WEEK : ONE_DAY),
    async () => {
      try {
        const { data } = await throttled(() =>
          axios.get(NOMINATIM_URL, {
            params: { q: query, format: 'json', limit: 1, countrycodes: 'tw' },
            headers: { 'User-Agent': NOMINATIM_UA, 'Accept-Language': 'zh-TW' },
            timeout: 8000,
          }),
        )
        const hit = Array.isArray(data) ? data[0] : null
        return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : { lat: null }
      } catch (error) {
        console.error('[Nominatim]', query, error.response?.status || error.code || error.message)
        return null
      }
    },
  )

// 幫一個站找座標：先用路名；查不到再退一步用「行政區」（誤差較大，卡片會註明）
const locate = async (station) => {
  const road = await geocode(toRoad(station.address))
  if (road?.lat) return { lat: road.lat, lng: road.lng, precision: 'road' }
  if (station.area) {
    const dist = await geocode(station.area.city + station.area.dist)
    if (dist?.lat) return { lat: dist.lat, lng: dist.lng, precision: 'district' }
  }
  return null
}

// 所有站點＋座標。全部都找到座標 → 存 1 天；有站點還沒座標 → 只存 10 分鐘，之後再補
// （9 個站第一次要排隊查約 10 秒；之後每個地址都有 7 天快取，幾乎是瞬間）
const getStationsWithCoords = () =>
  remember(
    'bloodStationsGeo',
    (list) => (list.every((s) => s.coord) ? ONE_DAY : TEN_MINUTES),
    async () => {
      const stations = await getStations()
      const result = []
      for (const s of stations) result.push({ ...s, coord: await locate(s) }) // 一個一個查（反正要排隊）
      return result
    },
  )

// ---------- ③ 對外：找最近的站 ----------

// lat, lng：使用者座標；userArea：從使用者地址解析出的 { city, dist }（座標全部查不到時當備援排序用）
export const findNearest = async (lat, lng, userArea, count = 5) => {
  const stations = await getStationsWithCoords()
  const withKm = stations.map((s) => ({ ...s, km: s.coord ? haversine(lat, lng, s.coord.lat, s.coord.lng) : null }))

  // 有座標的依距離排序；沒座標的排後面，其中「跟使用者同一區 / 同一市」的優先
  const sameAreaScore = (s) => (s.area?.dist === userArea?.dist ? 0 : s.area?.city === userArea?.city ? 1 : 2)
  const located = withKm.filter((s) => s.km !== null).sort((a, b) => a.km - b.km)
  const unlocated = withKm.filter((s) => s.km === null).sort((a, b) => sameAreaScore(a) - sameAreaScore(b))

  return { list: [...located, ...unlocated].slice(0, count), total: stations.length }
}
