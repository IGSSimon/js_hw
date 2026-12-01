// ===== Carousel 最後一張：「下一頁」卡片 =====
// remain：還剩幾筆；params：下一頁的 postback 參數；displayText：按下去顯示在聊天室的文字
import { buildData } from '../utils/postback.js'

export default (remain, params, displayText) => ({
  type: 'bubble',
  size: 'kilo',
  body: {
    type: 'box',
    layout: 'vertical',
    justifyContent: 'center', // 內容垂直置中
    spacing: 'md',
    contents: [
      { type: 'text', text: '還有更多成交紀錄', weight: 'bold', size: 'lg', align: 'center', color: '#1565C0' },
      { type: 'text', text: `尚有 ${remain} 筆`, size: 'sm', align: 'center', color: '#888888' },
      {
        type: 'button',
        style: 'primary',
        color: '#1565C0',
        margin: 'lg',
        action: { type: 'postback', label: '下一頁 ▶', data: buildData(params), displayText },
      },
    ],
  },
})
