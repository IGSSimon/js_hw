// ===== 模組三：實價登錄（服務生）：縣市 → 行政區 → 成交列表（分頁）=====
import { postbackItem } from '../utils/postback.js'
import { showLoading } from '../utils/loading.js'
import { CITIES } from '../config/districts.js'
import { getDeals } from '../services/realPrice.js'
import houseBubble from '../templates/houseBubble.js'
import moreBubble from '../templates/moreBubble.js'

const DISTRICTS_PER_PAGE = 12 // Quick Reply 最多 13 顆：12 個行政區 + 1 顆「更多」
const DEALS_PER_PAGE = 10 // Carousel 最多 12 張：10 筆成交 + 1 張「下一頁」

const SOURCES = {
  TPE: '臺北市政府地政局「臺北市實價周報」（每 7 日更新）',
  NTPC: '新北市政府地政局「不動產實價登錄資訊」（每 10 日更新）',
}

// 把頁碼整理成「1 ～ 最大頁數」之間的整數（防止 0、負數、亂碼、超過範圍）
const clampPage = (value, maxPage) => Math.min(Math.max(Math.floor(Number(value)) || 1, 1), Math.max(maxPage, 1))

// 縣市按鈕
const cityItems = () =>
  Object.entries(CITIES).map(([code, c]) => postbackItem(c.name, { module: 'house', action: 'districts', city: code, p: 1 }))

// 列表下方的「接下來可以做什麼」按鈕
const afterListItems = (cityCode) => [
  postbackItem('🔄 換行政區', { module: 'house', action: 'districts', city: cityCode, p: 1 }, `換${CITIES[cityCode].name}其他行政區`),
  postbackItem('🏙️ 換縣市', { module: 'house', action: 'menu' }, '換縣市'),
]

// 第 1 層：選縣市
const replyCities = (event, text = '🏠 要查哪個縣市的實價登錄？') =>
  event.reply({ type: 'text', text, quickReply: { items: cityItems() } })

// 第 2 層：選行政區（分頁）
const replyDistricts = (event, cityCode, pageValue) => {
  const city = CITIES[cityCode]
  const maxPage = Math.ceil(city.districts.length / DISTRICTS_PER_PAGE)
  const p = clampPage(pageValue, maxPage)
  const start = (p - 1) * DISTRICTS_PER_PAGE
  const pageDists = city.districts.slice(start, start + DISTRICTS_PER_PAGE)

  const items = pageDists.map((dist) =>
    postbackItem(dist, { module: 'house', action: 'list', city: cityCode, dist, page: 1 }, `查${city.name}${dist}實價`),
  )
  if (p < maxPage) items.push(postbackItem('更多 ▶', { module: 'house', action: 'districts', city: cityCode, p: p + 1 }, '更多行政區'))
  // 最後一頁還有空位（不到 13 顆）就放「回第一頁」
  if (p > 1 && items.length < 13) items.push(postbackItem('◀ 回第一頁', { module: 'house', action: 'districts', city: cityCode, p: 1 }, '回第一頁'))

  return event.reply({
    type: 'text',
    text: `📍 ${city.name}：請選擇行政區${maxPage > 1 ? `（第 ${p}/${maxPage} 頁）` : ''}`,
    quickReply: { items },
  })
}

export default async (event, params) => {
  const cityCode = params.city
  const city = CITIES[cityCode]

  // 沒有指定縣市、或縣市代碼不認得 → 回到選縣市（這也是 action=menu 的預設行為）
  if (params.action === 'menu' || !city) return replyCities(event)

  // 第 2 層：選行政區
  if (params.action === 'districts') return replyDistricts(event, cityCode, params.p)

  // ---------- 第 3 層：成交列表（分頁）----------
  if (params.action === 'list') {
    const { dist } = params
    // 行政區不在清單裡（例如參數壞掉）→ 回到選行政區
    if (!city.districts.includes(dist)) return replyDistricts(event, cityCode, 1)

    showLoading(event.source?.userId)

    let deals
    try {
      deals = await getDeals(cityCode, dist) // 整區資料（已排序、已快取）
    } catch (error) {
      console.error('[house]', cityCode, dist, error.code || error.message)
      return event.reply({
        type: 'text',
        text: `😵 ${city.name}的實價登錄資料暫時連不上，請稍後再試`,
        quickReply: { items: afterListItems(cityCode) },
      })
    }

    if (deals.length === 0) {
      const hint = cityCode === 'TPE' ? '臺北市實價周報只包含「最近一週」公開的案件，這一區本週可能沒有住宅買賣。' : '這一區目前沒有住宅買賣資料。'
      return event.reply({
        type: 'text',
        text: `😕 ${city.name}${dist} 查無成交紀錄\n${hint}`,
        quickReply: { items: afterListItems(cityCode) },
      })
    }

    // 翻頁：從整份清單「切」出這一頁，不用重新呼叫 API
    // 頁碼超出範圍（例如快取更新後筆數變少）就自動調到最後一頁，避免送出 0 張卡片的 Carousel（LINE 會拒收）
    const maxPage = Math.ceil(deals.length / DEALS_PER_PAGE)
    const page = clampPage(params.page, maxPage)
    const start = (page - 1) * DEALS_PER_PAGE
    const pageDeals = deals.slice(start, start + DEALS_PER_PAGE)
    const remain = deals.length - (start + pageDeals.length)

    const bubbles = pageDeals.map((h) => houseBubble(h, SOURCES[cityCode]))
    if (remain > 0) {
      bubbles.push(
        moreBubble(
          remain,
          { module: 'house', action: 'list', city: cityCode, dist, page: page + 1 },
          `${dist} 第 ${page + 1} 頁`,
        ),
      )
    }

    const result = await event.reply([
      {
        type: 'text',
        text: `🏠 ${city.name}${dist} 最新住宅成交\n共 ${deals.length} 筆，第 ${start + 1}～${start + pageDeals.length} 筆（新 → 舊）\n💡 實價登錄約晚 2～4 個月才會公開`,
      },
      {
        type: 'flex',
        altText: `${city.name}${dist} 實價登錄 ${pageDeals.length} 筆`,
        contents: { type: 'carousel', contents: bubbles },
        quickReply: { items: afterListItems(cityCode) },
      },
    ])
    if (result?.message) console.error('[Flex 格式錯誤]', JSON.stringify(result))
    return
  }

  // 不認得的 action → 回到選行政區
  return replyDistricts(event, cityCode, 1)
}
