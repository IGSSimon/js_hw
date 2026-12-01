// ===== 模組一：台股（Phase 1 只有選單，報價在 Phase 2 實作）=====
import { postbackItem } from '../utils/postback.js'

// 熱門分組：之後想加分類，只要在這個陣列多加一行
const GROUPS = [
  { label: '權值股', codes: '2330,2317,2454' },
  { label: '高股息 ETF', codes: '0050,0056,00878' },
  { label: '金融股', codes: '2881,2882,2891' },
]

// params 是路由傳進來的參數，例如 { module: 'stock', action: 'quote', codes: '2330' }
export default async (event, params) => {
  // 動作 1：顯示分類選單
  if (params.action === 'menu') {
    await event.reply({
      type: 'text',
      text: '📈 想看哪一類股票？\n（也可以直接輸入股票代號，例如 2330）',
      quickReply: {
        // map：把每個分組「變成」一顆按鈕
        items: GROUPS.map((g) =>
          postbackItem(g.label, { module: 'stock', action: 'quote', codes: g.codes }, `查詢${g.label}`),
        ),
      },
    })
    return
  }

  // 動作 2：查報價（Phase 2 會換成 Yahoo 報價卡片）
  if (params.action === 'quote') {
    await event.reply(`🚧 報價功能施工中（Phase 2）\n收到要查詢的代號：${params.codes}`)
  }
}
