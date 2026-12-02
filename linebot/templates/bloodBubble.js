// ===== 捐血站卡片 =====
const PINK = '#C2185B' // 和圖文選單「最近捐血站」同一個顏色

// 距離文字：有座標 → '約 3.2 km'；用行政區估算 → 加註；沒座標 → '距離未知'
const distanceText = (s) => {
  if (s.km === null) return '距離未知'
  const km = s.km < 10 ? s.km.toFixed(1) : Math.round(s.km) // 10 公里內顯示到小數 1 位
  return s.coord.precision === 'district' ? `約 ${km} km（估算）` : `約 ${km} km`
}

// 卡片內文的一行字（大部分長得一樣，抽成小函式少寫重複的設定）
const line = (text, color = '#333333') => ({ type: 'text', text, size: 'sm', color, wrap: true })

// s：services/bloodStations.js 整理好的一個站；rank：第幾近（1 開始）
export default (s, rank) => {
  // 導航目的地：有精確座標就直接用座標（最準）；
  // 沒有就用「站名 + 地址」讓 Google 自己找（捐血車在 Google 上通常有登錄站名）
  // 地址後面括號裡的「捷運幾號出口步行幾分鐘」是給人看的，丟給 Google 反而找不到 → 先切掉
  // 另外 LINE 的網址上限 1000 字，中文編碼後很長，切短也比較安全
  const destination =
    s.coord?.precision === 'exact'
      ? `${s.coord.lat},${s.coord.lng}`
      : encodeURIComponent(`${s.name} ${s.address.replace(/[(（].*$/, '')}`)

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
        line(`📍 ${s.address}`),
        s.hours && line(`🕘 ${s.hours}`), // 備援資料沒有作業時間 → 這行是 '' → 下面 filter 掉
        typeof s.waiting === 'number' && line(`👥 現場等候 ${s.waiting} 人`, s.waiting >= 5 ? '#C62828' : '#333333'), // 5 人以上用紅字提醒
        line(`☎️ ${s.phone || '無電話資料'}`),
        s.note && line(`ℹ️ ${s.note}`, '#666666'),
        {
          type: 'text',
          text: '等候人數約每 10 分鐘更新；作業時間請以台灣血液基金會公告為準',
          size: 'xxs',
          color: '#999999',
          wrap: true,
          margin: 'lg',
        },
      ].filter(Boolean), // 把 false / '' 這些「不顯示的行」拿掉（Flex 不接受空的元件）
    },
    footer: { type: 'box', layout: 'vertical', spacing: 'sm', contents: buttons },
  }
}
