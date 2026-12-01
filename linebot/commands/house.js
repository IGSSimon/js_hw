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

// 縣市按鈕
const cityItems = () =>
  Object.entries(CITIES).map(([code, c]) => postbackItem(c.name, { module: 'house', action: 'districts', city: code, p: 1 }))

// 列表下方的「接下來可以做什麼」按鈕
const afterListItems = (city) => [
  postbackItem('🔄 換行政區', { module: 'house', action: 'districts', city, p: 1 }, `換${CITIES[city].name}其他行政區`),
  postbackItem('🏙️ 換縣市', { module: 'house', action: 'menu' }, '換縣市'),
]

export default async (event, params) => {
  // ---------- 第 1 層：選縣市 ----------
  if (params.action === 'menu') {
    await event.reply({
      type: 'text',
      text: '🏠 要查哪個縣市的實價登錄？',
      quickReply: { items: cityItems() },
    })
    return
  }

  const city = CITIES[params.city]
  if (!city) {
    await event.reply({ type: 'text', text: '請選擇縣市：', quickReply: { items: cityItems() } })
    return
  }

  // ---------- 第 2 層：選行政區（分頁）----------
  if (params.action === 'districts') {
    const p = Number(params.p) || 1
    const start = (p - 1) * DISTRICTS_PER_PAGE
    const pageDists = city.districts.slice(start, start + DISTRICTS_PER_PAGE)
    const hasMore = start + DISTRICTS_PER_PAGE < city.districts.length

    const items = pageDists.map((dist) =>
      postbackItem(dist, { module: 'house', action: 'list', city: params.city, dist, page: 1 }, `查${city.name}${dist}實價`),
    )
    if (hasMore) items.push(postbackItem('更多 ▶', { module: 'house', action: 'districts', city: params.city, p: p + 1 }, '更多行政區'))
    // 最後一頁還有空位（不到 13 顆）就放「回第一頁」
    if (p > 1 && items.length < 13) items.push(postbackItem('◀ 回第一頁', { module: 'house', action: 'districts', city: params.city, p: 1 }, '回第一頁'))

    await event.reply({
      type: 'text',
      text: `📍 ${city.name}：請選擇行政區${hasMore || p > 1 ? `（第 ${p} 頁）` : ''}`,
      quickReply: { items },
    })
    return
  }

  // ---------- 第 3 層：成交列表（分頁）----------
  if (params.action === 'list') {
    const { dist } = params
    const page = Number(params.page) || 1
    showLoading(event.source.userId)

    const deals = await getDeals(params.city, dist) // 整區資料（已排序、已快取）

    if (deals.length === 0) {
      const hint = params.city === 'TPE' ? '臺北市實價周報只包含「最近一週」公開的案件，這一區本週可能沒有住宅買賣。' : '這一區目前沒有住宅買賣資料。'
      await event.reply({
        type: 'text',
        text: `😕 ${city.name}${dist} 查無成交紀錄\n${hint}`,
        quickReply: { items: afterListItems(params.city) },
      })
      return
    }

    // 翻頁：從整份清單「切」出這一頁，不用重新呼叫 API
    const start = (page - 1) * DEALS_PER_PAGE
    const pageDeals = deals.slice(start, start + DEALS_PER_PAGE)
    const remain = deals.length - (start + pageDeals.length)

    const bubbles = pageDeals.map((h) => houseBubble(h, SOURCES[params.city]))
    if (remain > 0) {
      bubbles.push(
        moreBubble(
          remain,
          { module: 'house', action: 'list', city: params.city, dist, page: page + 1 },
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
        quickReply: { items: afterListItems(params.city) },
      },
    ])
    if (result?.message) console.error('[Flex 格式錯誤]', JSON.stringify(result))
  }
}
