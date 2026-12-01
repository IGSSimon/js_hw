// ===== 單位換算與格式整理（實價登錄用）=====

export const SQM_TO_PING = 0.3025 // 1 平方公尺 = 0.3025 坪

// 面積：平方公尺 × 0.3025 = 坪
export const toPing = (sqm) => Number(sqm) * SQM_TO_PING

// 單價：元/平方公尺 → 萬/坪
// 1 坪比 1 平方公尺「大」，所以每坪的價錢一定比每平方公尺「貴」→ 要「除以」0.3025，不是乘
// 例：150,000 元/㎡ ÷ 0.3025 ÷ 10000 ≈ 49.6 萬/坪
export const toWanPerPing = (yuanPerSqm) => Number(yuanPerSqm) / SQM_TO_PING / 10000

// 民國日期 '1150805' → '115年8月'；民國 99 年以前是 6 碼：'990101' → '99年1月'
// 做法：「最後 4 碼」固定是月日，前面剩下的就是年，不管年份是 2 碼還是 3 碼都對
// 注意：參數預設值 (s = '') 只在「沒傳 / undefined」時生效，傳 null 進來還是 null！
// 開放資料常有 null 欄位，所以一律用 String(s ?? '') 把 null、undefined 都變成空字串
export const rocMonth = (s) => {
  const str = String(s ?? '').trim()
  if (!/^\d{6,7}$/.test(str)) return '日期不明'
  const year = str.slice(0, -4) // 去掉最後 4 碼
  const month = Number(str.slice(-4, -2)) // 倒數第 4、3 碼
  return `${Number(year)}年${month}月`
}

// 全形數字 → 半形：'９９８號' → '998號'
// 全形 '０' 的編碼比半形 '0' 多 0xFEE0，減回去就好
export const toHalfWidth = (s) => String(s ?? '').replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))

// 國字數字 → 阿拉伯數字（1～99 夠用了）：'四' → 4、'十三' → 13、'二十' → 20、'二十四' → 24
const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }
const cnToNumber = (s) => {
  if (/^\d+$/.test(s)) return Number(s) // 本來就是數字（臺北的 '008'）
  if (!s.includes('十')) return CN[s] ?? NaN
  const [tens, ones] = s.split('十') // '二十四' → ['二', '四']；'十三' → ['', '三']
  return (tens ? CN[tens] : 1) * 10 + (ones ? CN[ones] : 0)
}

// 樓層：'四層' → '4F'；'地下一層' → 'B1'；'二層，陽台' → '2F'；看不懂就原樣顯示
export const toFloor = (s) => {
  const first = toHalfWidth(s).split(/[，,]/)[0].replace('層', '').trim() // 多個樓層只取第一個
  if (!first) return ''
  const basement = first.startsWith('地下')
  const n = cnToNumber(first.replace('地下', ''))
  if (Number.isNaN(n)) return first
  return basement ? `B${n}` : `${n}F`
}
