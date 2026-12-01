// ===== 主選單：歡迎訊息＋三個功能按鈕 =====
// 使用者加好友、打了看不懂的字、或傳了貼圖，都回到這裡
import { postbackItem } from '../utils/postback.js'

export default async (event) => {
  await event.reply({
    type: 'text',
    text: '👋 嗨！我是「生活大小事」小幫手\n點下方按鈕，或用最下面的選單開始查詢：',
    // Quick Reply：浮在輸入框上方的按鈕列，最多 13 顆，按一次就消失
    quickReply: {
      items: [
        postbackItem('📈 查台股', { module: 'stock', action: 'menu' }),
        postbackItem('🩸 找捐血站', { module: 'blood', action: 'menu' }),
        postbackItem('🏠 查實價', { module: 'house', action: 'menu' }),
      ],
    },
  })
}
