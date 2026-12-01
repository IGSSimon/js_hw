// ===== 捐血站卡片 =====
const PINK = '#C2185B' // 和圖文選單「最近捐血站」同一個顏色

// 距離文字：有座標 → '約 3.2 km'；用行政區估算 → 加註；沒座標 → '距離未知'
const distanceText = (s) => {
  if (s.km === null) return '距離未知'
  const km = s.km < 10 ? s.km.toFixed(1) : Math.round(s.km) // 10 公里內顯示到小數 1 位
  return s.coord.precision === 'district' ? `約 ${km} km（估算）` : `約 ${km} km`
}

// s：services/bloodStations.js 整理好的一個站；rank：第幾近（1 開始）
export default (s, rank) => {
  // 導航目的地：「站名 + 地址」讓 Google 比較好找（捐血車在 Google 上通常有登錄站名）
  const destination = encodeURIComponent(`${s.name} ${s.address}`)

  const buttons = [
    {
      type: 'button',
      style: 'primary',
      color: PINK,
      height: 'sm',
      action: { type: 'uri', label: '🗺️ Google Maps 導航', uri: `https://www.google.com/maps/dir/?api=1&destination=${destination}` },
    },
  ]
  // 有電話才放撥號按鈕（tel: 是手機的「撥打電話」網址）
  if (s.tel) {
    buttons.push({ type: 'button', style: 'link', height: 'sm', action: { type: 'uri', label: '📞 撥打電話', uri: `tel:${s.tel}` } })
  }

  return {
    type: 'bubble',
    size: 'kilo',
    header: {
      type: 'box',
      layout: 'vertical',
      backgroundColor: PINK,
      paddingAll: 'lg',
      contents: [
        { type: 'text', text: `${rank}. ${s.name}`, color: '#FFFFFF', weight: 'bold', size: 'lg', wrap: true },
        { type: 'text', text: distanceText(s), color: '#FFFFFFCC', size: 'sm' },
      ],
    },
    body: {
      type: 'box',
      layout: 'vertical',
      spacing: 'md',
      contents: [
        { type: 'text', text: `📍 ${s.address}`, size: 'sm', color: '#333333', wrap: true },
        { type: 'text', text: `☎️ ${s.phone || '無電話資料'}`, size: 'sm', color: '#333333', wrap: true },
        {
          type: 'text',
          text: '作業時間、是否營業請以台灣血液基金會公告為準',
          size: 'xxs',
          color: '#999999',
          wrap: true,
          margin: 'lg',
        },
      ],
    },
    footer: { type: 'box', layout: 'vertical', spacing: 'sm', contents: buttons },
  }
}
