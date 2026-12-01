// ===== 股票報價卡片（Flex Message Bubble）=====
// 只負責「長什麼樣子」：拿到 services/stockQuote.js 整理好的資料，組成 LINE 看得懂的 JSON
// 想調整外觀可以到 LINE Flex Message Simulator 貼 JSON 試：https://developers.line.biz/flex-simulator/
import { buildData } from '../utils/postback.js'

// 台股慣例：紅漲、綠跌、灰平盤（和美股相反！）
const COLORS = { up: '#D32F2F', down: '#2E7D32', flat: '#757575' }
const ARROWS = { up: '▲', down: '▼', flat: '－' }

// 數字格式：最多 2 位小數、千分位；沒有資料顯示 '-'
// （Flex 的 text 不能是空字串，空字串會讓整張卡片送出失敗）
const fmt = (n) => (typeof n === 'number' && !Number.isNaN(n) ? n.toLocaleString('zh-TW', { maximumFractionDigits: 2 }) : '-')

// 一列「標籤 …… 數值」
const row = (label, value) => ({
  type: 'box',
  layout: 'horizontal',
  contents: [
    { type: 'text', text: label, size: 'sm', color: '#888888', flex: 2 },
    { type: 'text', text: value, size: 'sm', color: '#333333', align: 'end', flex: 3 },
  ],
})

export default (q) => {
  const change = q.price - q.prevClose
  const pct = q.prevClose ? (change / q.prevClose) * 100 : 0
  // 三元運算子連用：漲 → 'up'，跌 → 'down'，其他 → 'flat'
  const trend = change > 0 ? 'up' : change < 0 ? 'down' : 'flat'
  const color = COLORS[trend]
  const sign = change > 0 ? '+' : '' // 負數本身就有 '-'，只有正數要補 '+'

  return {
    type: 'bubble',
    size: 'kilo', // 卡片寬度：nano < micro < kilo < mega < giga
    header: {
      type: 'box',
      layout: 'vertical',
      backgroundColor: color, // 整個標頭跟著漲跌變色
      paddingAll: 'lg',
      contents: [
        { type: 'text', text: q.name, color: '#FFFFFF', weight: 'bold', size: 'lg', wrap: true },
        { type: 'text', text: `${q.code}・${q.suffix === 'TWO' ? '上櫃' : '上市'}`, color: '#FFFFFFCC', size: 'xs' },
      ],
    },
    body: {
      type: 'box',
      layout: 'vertical',
      spacing: 'sm',
      contents: [
        // 備援資料可能是「前一個交易日」的，一定要放在最上面大大提醒，不能只寫在角落小字
        // 展開運算子 ...(條件 ? [元件] : [])：條件成立才放進陣列，不成立就什麼都不放
        ...(q.fallback
          ? [
              {
                type: 'box',
                layout: 'vertical',
                backgroundColor: '#FFF3E0', // 淺橘色警告底
                cornerRadius: 'md',
                paddingAll: 'sm',
                contents: [
                  {
                    type: 'text',
                    text: `⚠️ 即時報價暫時連不上\n以下是證交所 ${q.timeText.split(' ')[0]} 的收盤資料`,
                    size: 'xs',
                    color: '#E65100',
                    weight: 'bold',
                    wrap: true,
                  },
                ],
              },
            ]
          : []),
        { type: 'text', text: fmt(q.price), size: '3xl', weight: 'bold', color },
        { type: 'text', text: `${ARROWS[trend]} ${sign}${fmt(change)} (${sign}${pct.toFixed(2)}%)`, size: 'md', weight: 'bold', color },
        { type: 'separator', margin: 'md' },
        {
          type: 'box',
          layout: 'vertical',
          margin: 'md',
          spacing: 'xs',
          contents: [
            row('開盤', fmt(q.open)),
            row('最高', fmt(q.high)),
            row('最低', fmt(q.low)),
            row('昨收', fmt(q.prevClose)),
            row('成交量', q.volume ? `${fmt(Math.round(q.volume / 1000))} 張` : '-'), // 股 → 張
          ],
        },
        { type: 'text', text: `${q.timeText}・${q.status}・${q.source}`, size: 'xxs', color: '#999999', margin: 'lg', wrap: true },
      ],
    },
    footer: {
      type: 'box',
      layout: 'vertical',
      spacing: 'sm',
      contents: [
        {
          type: 'button',
          style: 'primary',
          color,
          height: 'sm',
          action: {
            type: 'postback',
            label: '🔄 更新報價',
            data: buildData({ module: 'stock', action: 'quote', codes: q.code }),
            displayText: `更新 ${q.code} ${q.name}`,
          },
        },
        {
          type: 'button',
          style: 'link',
          height: 'sm',
          action: { type: 'uri', label: '📈 技術線圖', uri: `https://tw.stock.yahoo.com/quote/${q.code}.${q.suffix}` },
        },
      ],
    },
  }
}
