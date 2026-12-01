// ===== Postback 小工具 =====
// Postback 就像「按鈕背面貼的便條紙」：使用者只看到按鈕文字，
// 按下去後 LINE 把便條紙內容（data）偷偷送給伺服器，聊天室不會出現這段文字。
// 便條紙格式統一用網址參數：'module=stock&action=quote&codes=2330'

// 便條紙 → 物件：'module=stock&action=menu' → { module: 'stock', action: 'menu' }
// URLSearchParams 是瀏覽器和 Node.js 都內建的「網址參數解析器」，中文也會自動處理
export const parseData = (data) => Object.fromEntries(new URLSearchParams(data))

// 物件 → 便條紙：{ module: 'stock', action: 'menu' } → 'module=stock&action=menu'
export const buildData = (params) => new URLSearchParams(params).toString()

// 產生一顆 Quick Reply 的 Postback 按鈕
// label：按鈕上的字（上限 20 字）
// params：按下去要送給伺服器的資料
// displayText：按下去後「以使用者身分」顯示在聊天室的文字，讓使用者知道自己按了什麼
export const postbackItem = (label, params, displayText = label) => ({
  type: 'action',
  action: {
    type: 'postback',
    label,
    data: buildData(params),
    displayText,
  },
})
