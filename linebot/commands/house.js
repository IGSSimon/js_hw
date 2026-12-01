// ===== 模組三：實價登錄（Phase 1 先把「縣市 → 行政區 → 列表」整條路線串通，資料在 Phase 3 實作）=====
import { postbackItem } from '../utils/postback.js'

const CITIES = [
  { label: '臺北市', code: 'TPE' },
  { label: '新北市', code: 'NTPC' },
]

export default async (event, params) => {
  // 第 1 層：選縣市
  if (params.action === 'menu') {
    await event.reply({
      type: 'text',
      text: '🏠 要查哪個縣市的實價登錄？',
      quickReply: {
        items: CITIES.map((c) => postbackItem(c.label, { module: 'house', action: 'districts', city: c.code, p: 1 })),
      },
    })
    return
  }

  // 第 2 層：選行政區（Phase 3 會列出完整行政區並分頁；現在先放一個範例按鈕測試路線）
  if (params.action === 'districts') {
    await event.reply({
      type: 'text',
      text: `🚧 行政區清單施工中（Phase 3）\n收到縣市：${params.city}，第 ${params.p} 頁\n先用下面的範例按鈕測試下一層 👇`,
      quickReply: {
        items: [postbackItem('泰山區（範例）', { module: 'house', action: 'list', city: 'NTPC', dist: '泰山區', page: 1 }, '查泰山區實價')],
      },
    })
    return
  }

  // 第 3 層：成交列表
  if (params.action === 'list') {
    await event.reply(`🚧 成交列表施工中（Phase 3）\n收到：${params.city} ${params.dist} 第 ${params.page} 頁`)
  }
}
