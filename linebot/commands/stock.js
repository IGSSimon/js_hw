// ===== 模組一：台股（服務生）：決定「回什麼訊息」，資料交給 services、外觀交給 templates =====
import { postbackItem } from '../utils/postback.js'
import { showLoading } from '../utils/loading.js'
import { getQuote } from '../services/stockQuote.js'
import stockBubble from '../templates/stockBubble.js'

// 熱門分組：之後想加分類，只要在這個陣列多加一行
const GROUPS = [
  { label: '權值股', codes: '2330,2317,2454' },
  { label: '高股息 ETF', codes: '0050,0056,00878' },
  { label: '金融股', codes: '2881,2882,2891' },
]

// 分組按鈕：選單和報價卡片下方都會用到，抽成一個函式
const groupQuickReply = () => ({
  items: GROUPS.map((g) => postbackItem(g.label, { module: 'stock', action: 'quote', codes: g.codes }, `查詢${g.label}`)),
})

// 分類選單
const replyMenu = (event, text = '📈 想看哪一類股票？\n（也可以直接輸入股票代號，例如 2330 或 2330 0050）') =>
  event.reply({ type: 'text', text, quickReply: groupQuickReply() })

// params 是路由傳進來的參數，例如 { module: 'stock', action: 'quote', codes: '2330' }
export default async (event, params) => {
  // 動作 2：查報價
  if (params.action === 'quote') {
    // '2330, 2317' → ['2330', '2317']
    const codes = [
      ...new Set( // Set：自動去掉重複的代號（2330,2330 只查一次）
        String(params.codes || '')
          .split(',')
          .map((c) => c.trim().toUpperCase())
          .filter((c) => /^\d{4,6}[A-Z]?$/.test(c)), // 只留格式正確的代號，避免奇怪字元被組進網址
      ),
    ].slice(0, 10) // 最多 10 檔（Carousel 上限 12 張）

    if (codes.length === 0) return replyMenu(event)

    showLoading(event.source?.userId) // 先顯示「…」動畫

    // 每檔同時查；某一檔失敗不影響其他檔（catch 後回傳 'error' 記號）
    const quotes = await Promise.all(
      codes.map((code) =>
        getQuote(code).catch((error) => {
          console.error(`[stock] ${code}`, error.message)
          return 'error'
        }),
      ),
    )
    const found = quotes.filter((q) => q && q !== 'error') // 查到的
    const missing = codes.filter((code, i) => quotes[i] === null) // 代號錯、查無此股
    const failed = codes.filter((code, i) => quotes[i] === 'error') // 資料來源暫時連不上

    // 一檔都沒查到
    if (found.length === 0) {
      const reason = failed.length ? '報價來源暫時無法連線，請稍後再試' : '請確認股票代號，或從下方分類挑選'
      return replyMenu(event, `😕 查不到「${codes.join('、')}」\n${reason}`)
    }

    const messages = [
      {
        type: 'flex',
        // altText：通知列、電腦版不支援 Flex 時顯示的文字，上限 400 字
        // 備援資料在通知列也標「(舊)」，避免使用者只看通知就誤會
        altText: `股價：${found.map((q) => `${q.name} ${q.price}${q.fallback ? '(舊)' : ''}`).join('、')}`.slice(0, 400),
        contents: { type: 'carousel', contents: found.map(stockBubble) }, // 每檔一張卡片，左右滑動
      },
    ]
    const notes = []
    if (missing.length) notes.push(`⚠️ 查無此代號：${missing.join('、')}`)
    if (failed.length) notes.push(`⚠️ 暫時連不上：${failed.join('、')}（請稍後再按更新）`)
    if (notes.length) messages.push({ type: 'text', text: notes.join('\n') })
    messages.at(-1).quickReply = groupQuickReply() // 最後一則訊息掛上分類按鈕，方便繼續查

    // 沿用老師的除錯方法：LINE 回傳 message 欄位代表訊息格式有錯
    const result = await event.reply(messages)
    if (result?.message) console.error('[Flex 格式錯誤]', JSON.stringify(result))
    return
  }

  // 動作 1（也是預設）：顯示分類選單
  await replyMenu(event)
}
