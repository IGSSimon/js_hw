// ===== 捐血活動卡片 =====
// 跟固定捐血站卡片（bloodBubble.js）長得像，但換成橘色，一眼就分得出「這是今天限定的活動」
const ORANGE = '#E65100'

const line = (text, color = '#333333') => ({ type: 'text', text, size: 'sm', color, wrap: true })

// 距離文字：'約 1.2 km'；沒座標 → '距離未知'
const distanceText = (e) => {
  if (e.km === null) return '距離未知'
  return `約 ${e.km < 10 ? e.km.toFixed(1) : Math.round(e.km)} km`
}

// e：services/bloodEvents.js 整理好的一場活動；rank：第幾近
export default (e, rank) => {
  // 導航：有精確座標（借用固定點的）就用座標；否則用地址，括號裡的地標說明先切掉
  const destination =
    e.coord?.precision === 'exact'
      ? `${e.coord.lat},${e.coord.lng}`
      : encodeURIComponent(e.address.replace(/[(（].*$/, ''))

  return {
    type: 'bubble',
    size: 'kilo',
    header: {
      type: 'box',
      layout: 'vertical',
      backgroundColor: ORANGE,
      paddingAll: 'lg',
      contents: [
        // 主辦單位名稱有時很長 → 最多顯示 2 行
        { type: 'text', text: `${rank}. ${e.sponsor}`, color: '#FFFFFF', weight: 'bold', size: 'md', wrap: true, maxLines: 2 },
        { type: 'text', text: [e.status.text, distanceText(e)].filter(Boolean).join('｜'), color: '#FFFFFFCC', size: 'sm' },
      ],
    },
    body: {
      type: 'box',
      layout: 'vertical',
      spacing: 'md',
      contents: [
        line(`📍 ${e.address}`),
        line(`🕘 今天 ${e.hours}`),
        typeof e.waiting === 'number' && line(`👥 現場等候 ${e.waiting} 人`, e.waiting >= 5 ? '#C62828' : '#333333'),
        e.partner && line(`🩸 在「${e.partner}」舉辦`, '#666666'),
        {
          type: 'text',
          text: '活動資訊以台灣血液基金會公告為準，贈品請看活動詳情',
          size: 'xxs',
          color: '#999999',
          wrap: true,
          margin: 'lg',
        },
      ].filter(Boolean),
    },
    footer: {
      type: 'box',
      layout: 'vertical',
      spacing: 'sm',
      contents: [
        {
          type: 'button',
          style: 'primary',
          color: ORANGE,
          height: 'sm',
          action: { type: 'uri', label: '🗺️ Google Maps 導航', uri: `https://www.google.com/maps/dir/?api=1&destination=${destination}` },
        },
        {
          type: 'button',
          style: 'link',
          height: 'sm',
          action: { type: 'uri', label: '📄 活動詳情', uri: `https://www.blood.org.tw/xcevent/cont?sid=${encodeURIComponent(e.sid)}` },
        },
      ],
    },
  }
}
