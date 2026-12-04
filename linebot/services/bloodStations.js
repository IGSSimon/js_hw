// ===== 捐血站服務（廚房）=====
// 主要來源：台灣血液基金會「捐血地點查詢」網頁（全台固定捐血點，含即時等候人數）
//   → 這個網站沒有 API，只能「讀網頁」：用 axios 拿 HTML，再用 cheerio 把需要的欄位挑出來
//     （業界叫 web scraping，網頁爬蟲）
// 備援來源：臺北市政府開放資料（只有臺北市 9 個點），基金會網站連不上時才用
//
// 步驟：① 拿到捐血點清單（名稱、地址、作業時間、等候人數）
//       ② 每個點的「詳細頁」有精確座標；沒有座標的才用 Nominatim 依路名估算
//       ③ 跟使用者的位置算直線距離、排序
import axios from 'axios'
import * as cheerio from 'cheerio' // 伺服器版的 jQuery：用 CSS 選擇器從 HTML 裡挑資料
import { remember } from '../utils/cache.js'
import { parseArea } from '../utils/area.js'
import { toHalfWidth } from '../utils/units.js'
import { haversine } from '../utils/distance.js'

const BLOOD_BASE = 'https://www.blood.org.tw'
const BLOOD_LIST_URL = `${BLOOD_BASE}/xcevent`
const TAIPEI_URL = 'https://data.taipei/api/v1/dataset/ca736d37-2fd1-4e99-a1f4-221fd3b234a4'
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search'
// 禮貌：用 User-Agent 說明「我是誰、怎麼聯絡」，不冒充瀏覽器（Nominatim 更是明文規定）
export const BOT_UA = 'igssimon-linebot/1.0 (+https://github.com/IGSSimon/js_hw)'

const FIVE_MINUTES = 5 * 60
const TEN_MINUTES = 10 * 60
const ONE_DAY = 24 * 60 * 60
const ONE_WEEK = 7 * ONE_DAY

// ---------- 小工具 ----------

// 統一地址格式：全形 → 半形、台 → 臺、去空白、「1段」→「一段」
export const normalize = (s) =>
  toHalfWidth(s)
    .replace(/台/g, '臺')
    .replace(/\s/g, '')
    .replace(/(\d)段/g, (m, d) => '〇一二三四五六七八九'[d] + '段')

// 只留到「路／街／大道（＋段）」：Nominatim 查不到門牌，但查得到路名
// '新北市新莊區中華路一段路口大客車停車格(體育場旁)' → '新北市新莊區中華路一段'
export const toRoad = (address) => {
  const s = normalize(address)
  const m = s.match(/^.*?(?:路|街|大道)(?:[一二三四五六七八九十]段)?/) // .*? 盡量少抓，抓到第一個路名就停
  return m ? m[0] : s
}

// 電話：給人看的留原樣（去掉亂碼 '?'）；撥號用的只取「第一支」的數字
// '(02)23511601；(02)23948644' → 撥 0223511601；'(02)2897-1600轉6141' → 撥 0228971600
const phoneText = (s) => String(s ?? '').replace(/[?？]/g, '').trim()
const phoneDial = (s) => String(s ?? '').split(/[；;,，、轉#]|分機/)[0].replace(/\D/g, '')

// 名稱拆成「站名」和「備註」：'雲林捐血站(可做分離術捐血)' → { name: '雲林捐血站', note: '可做分離術捐血' }
const splitName = (raw) => {
  const m = raw.match(/^(.+?)[(（](.+)[)）]$/)
  return m ? { name: m[1].trim(), note: m[2].trim() } : { name: raw, note: '' }
}

// 作業時間整理：'08:00~17:00(08:00~17:00)' → '08:00~17:00'；'10:00~18:00(.)' → '10:00~18:00'
//              '09:00~17:00(09:00~17:00(每週一休))' → '09:00~17:00(每週一休)'
export const cleanHours = (raw) => {
  const s = raw.replace(/\(\.\)$/, '').trim()
  const m = s.match(/^([\d:~]+)\((.*)\)$/)
  if (m && m[2].startsWith(m[1])) return m[2] // 括號裡只是把時間再寫一次 → 留括號裡那份就好
  return s
}

// 一次最多同時做 limit 件事（像銀行開 4 個櫃台），避免一口氣對同一個網站發 40 幾個請求
const mapLimit = async (items, limit, fn) => {
  const results = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++ // 抽號碼牌
      results[i] = await fn(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

// ---------- ① 捐血點清單 ----------

// 回應標頭裡的 Set-Cookie → 下一次請求要帶的 Cookie 字串
// ['ASP.NET_SessionId=abc; path=/; HttpOnly', '__RequestVerificationToken=xyz; path=/'] → 'ASP.NET_SessionId=abc; __RequestVerificationToken=xyz'
const toCookie = (res) => (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ')

// 主要來源：台灣血液基金會
// 這個網站的篩選要「送出表單」，而且有 CSRF 防護（防止別的網站偷偷幫你送表單）：
//   第 1 趟 GET：拿到 cookie ＋ 表單裡藏的 token（像領號碼牌）
//   第 2 趟 POST：帶著 cookie ＋ token ＋「只要固定點、一頁 50 筆」的條件送出
const fetchFoundation = async () => {
  const headers = { 'User-Agent': BOT_UA }
  const page = await axios.get(BLOOD_LIST_URL, { headers, timeout: 10000 })
  const $page = cheerio.load(page.data)
  const $form = $page('#MainForm')
  if ($form.length === 0) throw new Error('找不到查詢表單（網站可能改版了）')

  // 把表單裡每個欄位原樣抄下來（包含 token），再改我們要的條件
  const form = new URLSearchParams()
  $form.find('input[name], select[name]').each((i, el) => {
    const $el = $page(el)
    if ($el.attr('type') === 'submit') return
    const value =
      el.tagName === 'select'
        ? ($el.find('option[selected]').attr('value') ?? $el.find('option').first().attr('value') ?? '') // 下拉選單：被選的那個，沒有就第一個
        : ($el.attr('value') ?? '')
    form.set($el.attr('name'), value)
  })
  form.set('EventTypeValue', '1') // 1 = 固定點（不含當天的捐血活動）
  form.set('PageSize', '50') // 一頁 50 筆：目前全台約 45 個，一次拿完
  form.set('DonationDateBegin', '') // 不限日期

  const result = await axios.post(BLOOD_LIST_URL, form.toString(), {
    headers: {
      ...headers,
      'Content-Type': 'application/x-www-form-urlencoded', // 跟瀏覽器送表單的格式一樣
      Cookie: toCookie(page),
      Referer: BLOOD_LIST_URL,
    },
    maxRedirects: 0, // token 不對時網站會轉址到錯誤頁 → 不跟過去，直接當成失敗
    timeout: 10000,
  })

  const $ = cheerio.load(result.data)
  const rows = $('table.rwdTable tr')
    .slice(1) // 第 1 列是表頭
    .map((i, tr) => {
      const $a = $(tr).find('td.title a')
      const href = $a.attr('href') || ''
      const waiting = $(tr).find('td.waiting_num').text().trim()
      return {
        sid: new URL(href, BLOOD_BASE).searchParams.get('sid'), // 詳細頁的編號，等一下拿座標用
        ...splitName($a.text().trim()),
        address: normalize($(tr).find('td.location').text().trim()),
        hours: cleanHours($(tr).find('td').first().text().trim()),
        waiting: /^\d+$/.test(waiting) ? Number(waiting) : null, // '-' 代表沒有叫號資料
      }
    })
    .get() // cheerio 的集合 → 一般陣列
    .filter((s) => s.sid && s.name && s.address)

  if (rows.length === 0) throw new Error('清單是空的（網站可能改版了）')

  // 去重複：'前金捐血室-社團法人高雄市善護關愛協會' 是借用前金捐血室辦的活動，跟本尊重複
  const names = new Set(rows.map((s) => s.name))
  return rows.filter((s) => !(s.name.includes('-') && names.has(s.name.split('-')[0])))
}

// 備援來源：臺北市政府開放資料（欄位不同 → 轉成跟上面一樣的格式，後面的程式就不用分兩套）
const fetchTaipei = async () => {
  const { data } = await axios.get(TAIPEI_URL, { params: { scope: 'resourceAquire', limit: 100 }, timeout: 10000 })
  const rows = data?.result?.results
  if (!Array.isArray(rows)) throw new Error('臺北捐血點資料格式不對')
  return rows
    .map((r) => ({
      sid: null, // 沒有詳細頁 → 座標只能靠 Nominatim
      name: String(r['捐血室名稱'] ?? '').trim(),
      note: '',
      address: normalize(r['設站地址']),
      hours: '',
      waiting: null,
      phone: phoneText(r['電話']),
    }))
    .filter((s) => s.name && s.address)
}

// 清單：基金會優先，失敗才用臺北市。
// 存 10 分鐘（等候人數會變）；如果是備援資料只存 5 分鐘，讓它早點再試基金會
const getStations = () =>
  remember(
    'bloodStations',
    (r) => (r.source === 'foundation' ? TEN_MINUTES : FIVE_MINUTES),
    async () => {
      try {
        return { source: 'foundation', list: await fetchFoundation() }
      } catch (error) {
        console.error('[捐血] 基金會網站失敗，改用臺北市開放資料：', error.response?.status || error.code || error.message)
        return { source: 'taipei', list: await fetchTaipei() }
      }
    },
  )

// ---------- ② 座標 ----------

// 基金會詳細頁：裡面「街景」按鈕的網址藏著座標 viewpoint=24.98,121.53；電話也在這頁
// 有座標 → 存 7 天（站點很少搬家）；座標是 0,0（網站沒填）→ 存 1 天
const getDetail = (sid) =>
  remember(
    `bloodDetail:${sid}`,
    (d) => (d.coord ? ONE_WEEK : ONE_DAY),
    async () => {
      const { data } = await axios.get(`${BLOOD_BASE}/xcevent/cont`, {
        params: { sid },
        headers: { 'User-Agent': BOT_UA },
        timeout: 10000,
      })
      const $ = cheerio.load(data)
      const m = ($('a.street_view').attr('href') || '').match(/viewpoint=(-?[\d.]+),(-?[\d.]+)/)
      const lat = Number(m?.[1])
      const lng = Number(m?.[2])
      // 只接受台灣範圍內的座標（擋掉 0,0 這種「沒填」）
      const inTaiwan = lat > 21 && lat < 27 && lng > 118 && lng < 123
      // 電話：<dt>電話</dt><dd>(02)2218-8867</dd> → 找到「電話」那個 dt 的下一個 dd
      const phone = $('dt').filter((i, el) => $(el).text().trim() === '電話').next('dd').text()
      return { coord: inTaiwan ? { lat, lng } : null, phone: phoneText(phone) }
    },
  )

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

// 查一個地址的座標：找到 → { lat, lng }，存 7 天
// 查無結果 → { lat: null }，存 1 天；連線失敗 → null（不存，下次重試）
// export：捐血活動（bloodEvents.js）也會用到
export const geocode = (query) =>
  remember(
    `geo:${query}`,
    (g) => (g.lat ? ONE_WEEK : ONE_DAY),
    async () => {
      try {
        const { data } = await throttled(() =>
          axios.get(NOMINATIM_URL, {
            params: { q: query, format: 'json', limit: 1, countrycodes: 'tw' },
            headers: { 'User-Agent': BOT_UA, 'Accept-Language': 'zh-TW' },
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

// 幫一個站找座標和電話：詳細頁座標（精確）→ 路名（誤差幾百公尺）→ 行政區（誤差更大，卡片會註明）
const locate = async (station) => {
  let phone = station.phone || ''
  if (station.sid) {
    const detail = await getDetail(station.sid).catch((error) => {
      console.error('[捐血] 詳細頁', station.sid, error.response?.status || error.code || error.message)
      return null // 一個站失敗不影響其他站
    })
    phone = phone || detail?.phone || ''
    if (detail?.coord) return { ...station, phone, coord: { ...detail.coord, precision: 'exact' } }
  }

  // 地址沒寫縣市（例如 '漢口路187號'）就不估了：全台叫「漢口路」的地方不只一個，估錯比不估更糟
  const area = parseArea(station.address)
  if (area?.city) {
    const road = await geocode(toRoad(station.address))
    if (road?.lat) return { ...station, phone, coord: { lat: road.lat, lng: road.lng, precision: 'road' } }
    if (area.dist) {
      const dist = await geocode(area.city + area.dist)
      if (dist?.lat) return { ...station, phone, coord: { lat: dist.lat, lng: dist.lng, precision: 'district' } }
    }
  }
  return { ...station, phone, coord: null }
}

// 所有站點＋座標，存 10 分鐘（跟清單一起更新等候人數）
// 第一次要讀約 45 個詳細頁（4 個一組，約 5～10 秒）；之後詳細頁有 7 天快取，幾乎是瞬間
export const getStationsWithCoords = () =>
  remember('bloodStationsGeo', TEN_MINUTES, async () => {
    const { source, list } = await getStations()
    const located = await mapLimit(list, 4, locate)
    return {
      source,
      list: located.map((s) => ({ ...s, tel: phoneDial(s.phone), area: parseArea(s.address) })),
    }
  })

// 伺服器一開機就先在背景把資料準備好（不等結果；失敗也沒關係，使用者查詢時會再試）
export const warmUp = () => getStationsWithCoords().catch(() => {})

// ---------- ③ 對外：找最近的站 ----------

// lat, lng：使用者座標；userArea：從使用者地址解析出的 { city, dist }（座標全部查不到時當備援排序用）
export const findNearest = async (lat, lng, userArea, count = 5) => {
  const { source, list: stations } = await getStationsWithCoords()
  const withKm = stations.map((s) => ({ ...s, km: s.coord ? haversine(lat, lng, s.coord.lat, s.coord.lng) : null }))

  // 有座標的依距離排序；沒座標的排後面，其中「跟使用者同一區 / 同一市」的優先
  const sameAreaScore = (s) => (s.area?.dist === userArea?.dist ? 0 : s.area?.city === userArea?.city ? 1 : 2)
  const located = withKm.filter((s) => s.km !== null).sort((a, b) => a.km - b.km)
  const unlocated = withKm.filter((s) => s.km === null).sort((a, b) => sameAreaScore(a) - sameAreaScore(b))

  return { list: [...located, ...unlocated].slice(0, count), total: stations.length, source }
}
