// ===== 實價登錄成交卡片 =====
const BLUE = '#1565C0'

// 數字格式：最多 1 位小數、千分位
const fmt = (n, digits = 1) => Number(n).toLocaleString('zh-TW', { maximumFractionDigits: digits })

// 一列「標籤 …… 數值」；值是空字串就不顯示這列（Flex 的 text 不能是空字串）
const row = (label, value) =>
  value
    ? {
        type: 'box',
        layout: 'horizontal',
        contents: [
          { type: 'text', text: label, size: 'sm', color: '#888888', flex: 2 },
          { type: 'text', text: value, size: 'sm', color: '#333333', align: 'end', flex: 4, wrap: true },
        ],
      }
    : null

// h：services/realPrice.js 整理好的一筆成交；source：資料來源文字
export default (h, source) => ({
  type: 'bubble',
  size: 'kilo',
  header: {
    type: 'box',
    layout: 'horizontal',
    backgroundColor: BLUE,
    paddingAll: 'lg',
    contents: [
      { type: 'text', text: h.type || '其他', color: '#FFFFFF', weight: 'bold', size: 'md', flex: 3 },
      { type: 'text', text: h.dateText, color: '#FFFFFFCC', size: 'sm', align: 'end', gravity: 'center', flex: 2 },
    ],
  },
  body: {
    type: 'box',
    layout: 'vertical',
    spacing: 'sm',
    contents: [
      { type: 'text', text: h.address || '地址不明', size: 'sm', color: '#555555', wrap: true },
      // 總價：大字醒目
      {
        type: 'box',
        layout: 'baseline', // baseline：讓大字和小字的「底部」對齊
        margin: 'md',
        contents: [
          { type: 'text', text: fmt(h.totalWan, 0), size: '3xl', weight: 'bold', color: BLUE, flex: 0 },
          { type: 'text', text: ' 萬', size: 'md', color: BLUE, flex: 0 },
        ],
      },
      { type: 'text', text: `每坪 ${fmt(h.unitWan)} 萬`, size: 'md', weight: 'bold', color: '#333333' },
      { type: 'separator', margin: 'md' },
      {
        type: 'box',
        layout: 'vertical',
        margin: 'md',
        spacing: 'xs',
        // filter(Boolean)：把 row() 回傳的 null（沒資料的列）拿掉
        contents: [
          row('坪數', `${fmt(h.ping)} 坪`),
          row('格局', h.layout),
          row('樓層', h.floor),
          row('車位', h.parkWan ? `含車位 ${fmt(h.parkWan, 0)} 萬` : ''),
        ].filter(Boolean),
      },
      { type: 'text', text: `資料來源：${source}`, size: 'xxs', color: '#999999', margin: 'lg', wrap: true },
    ],
  },
  footer: {
    type: 'box',
    layout: 'vertical',
    contents: [
      {
        type: 'button',
        style: 'link',
        height: 'sm',
        action: {
          type: 'uri',
          label: '📍 周邊地圖',
          // encodeURIComponent：把中文和特殊符號轉成網址可以用的格式
          // 只用到「號」為止去搜尋：'…12號四樓之3' → '…12號'
          // 樓層對地圖定位沒有幫助，還可能讓 Google 判斷錯；地址是空的就搜尋「臺灣」，避免送出空白查詢
          uri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((h.address || '臺灣').replace(/號.*$/, '號'))}`,
        },
      },
    ],
  },
})
