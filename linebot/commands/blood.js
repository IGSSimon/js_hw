// ===== 模組二：最近捐血站（服務生）=====
import { parseArea } from '../utils/area.js'
import { showLoading } from '../utils/loading.js'
import { postbackItem } from '../utils/postback.js'
import { findNearest } from '../services/bloodStations.js'
import { findTodayEvents } from '../services/bloodEvents.js'
import bloodBubble from '../templates/bloodBubble.js'
import eventBubble from '../templates/eventBubble.js'

const BLOOD_SITE = 'https://www.blood.org.tw/xcevent' // 台灣血液基金會「捐血地點查詢」
const FAR_KM = 30 // 最近的固定點超過 30 公里，代表使用者附近可能只有「捐血活動」，沒有固定點

// 浮在輸入框上方的按鈕：重新定位、（今日活動）、看全台捐血點
// spot：使用者上一次傳的位置 { lat, lng, city, dist }；有的話就多一顆「今日附近捐血活動」
// → 把座標寫在 postback 便條紙裡，使用者不用再傳一次位置
const quickItems = (spot) =>
  [
    { type: 'action', action: { type: 'location', label: '📍 重新定位' } }, // LINE 內建的「傳送位置」
    spot && postbackItem('🎪 今日附近捐血活動', { module: 'blood', action: 'events', ...spot }, '查今天附近的捐血活動'),
    { type: 'action', action: { type: 'uri', label: '🌐 全台捐血地點', uri: BLOOD_SITE } },
  ].filter(Boolean)

// 說明＋請使用者傳位置
const replyMenu = (event) =>
  event.reply({
    type: 'text',
    text:
      '🩸 捐血前小提醒\n・前一晚睡飽、捐血前吃過正餐\n・記得帶身分證件\n・實際條件以捐血中心現場說明為準\n\n' +
      '按下方按鈕傳送你的位置，幫你找最近的捐血站和今天的捐血活動 👇\n（資料來源：台灣血液基金會）',
    quickReply: { items: [{ type: 'action', action: { type: 'location', label: '📍 傳送目前位置' } }] },
  })

// ---------- 動作 1：最近的固定捐血站（使用者傳位置進來）----------
const replyNearest = async (event) => {
  const { latitude, longitude, address } = event.message
  const area = parseArea(address)
  // 便條紙要短：座標留 4 位小數（約 10 公尺）就夠準
  const spot = {
    lat: latitude.toFixed(4),
    lng: longitude.toFixed(4),
    ...(area && { city: area.city, dist: area.dist }), // 解析不出縣市就不放
  }
  // 第一次查詢要讀全部站點的詳細頁拿座標，約 5～10 秒 → 動畫開 20 秒
  showLoading(event.source?.userId, 20)

  let result
  try {
    result = await findNearest(latitude, longitude, area)
  } catch (error) {
    console.error('[blood]', error.code || error.message)
    return event.reply({
      type: 'text',
      text: '😵 捐血站資料暫時連不上，請稍後再試，或直接查台灣血液基金會網站',
      quickReply: { items: quickItems(spot) },
    })
  }

  const { list, total, source } = result
  if (list.length === 0) {
    return event.reply({ type: 'text', text: '😕 目前查不到捐血站資料', quickReply: { items: quickItems(spot) } })
  }

  // 摘要文字：說明是「直線距離」，再依情況加提醒
  const nearest = list[0]
  let summary = `🩸 離你最近的 ${list.length} 個捐血站（直線距離，全台共 ${total} 個固定點）\n👉 想找今天的捐血活動，點下方「今日附近捐血活動」`
  if (source === 'taipei') {
    // 用的是備援資料 → 老實說只有臺北市
    summary = `🩸 離你最近的 ${list.length} 個捐血站（直線距離）\n\n⚠️ 台灣血液基金會網站暫時連不上，目前只能查臺北市的 ${total} 個捐血點。`
  } else if (nearest.km !== null && nearest.km > FAR_KM) {
    summary += `\n\n⚠️ 最近的固定捐血點也有 ${Math.round(nearest.km)} 公里，你附近可能有今天的捐血活動，或桃竹苗地區的捐血室（這份清單沒有收錄）。`
  } else if (nearest.km === null) {
    summary += '\n\n⚠️ 地址定位服務暫時無法使用，以下依行政區排列，距離僅供參考。'
  }

  const reply = await event.reply([
    { type: 'text', text: summary },
    {
      type: 'flex',
      altText: `最近的捐血站：${list.map((s) => s.name).join('、')}`.slice(0, 400),
      contents: { type: 'carousel', contents: list.map((s, i) => bloodBubble(s, i + 1)) },
      quickReply: { items: quickItems(spot) },
    },
  ])
  if (reply?.message) console.error('[Flex 格式錯誤]', JSON.stringify(reply))
}

// ---------- 動作 2：今天附近的捐血活動（點 Quick Reply 進來，座標在便條紙裡）----------
const replyEvents = async (event, params) => {
  const lat = Number(params.lat)
  const lng = Number(params.lng)
  // 便條紙內容是使用者端送來的，還是檢查一下：不是台灣附近的座標就請他重新傳位置
  if (!(lat > 21 && lat < 27 && lng > 118 && lng < 123)) return replyMenu(event)

  const area = params.city ? { city: params.city, dist: params.dist } : null
  const spot = { lat: params.lat, lng: params.lng, ...(area && { city: area.city, dist: area.dist }) }
  // 第一次要讀今天的活動清單，再幫附近的地點查座標，最久約 15～20 秒
  showLoading(event.source?.userId, 30)

  let result
  try {
    result = await findTodayEvents(lat, lng, area)
  } catch (error) {
    console.error('[blood events]', error.code || error.message)
    return event.reply({
      type: 'text',
      text: '😵 捐血活動資料暫時連不上，請稍後再試，或直接查台灣血液基金會網站',
      quickReply: { items: quickItems(spot) },
    })
  }

  const { list, nearbyTotal, todayTotal, cities, date } = result
  const today = date.slice(5) // '2026/12/04' → '12/04'
  const where = cities ? cities.join('、') : '全台'

  if (list.length === 0) {
    return event.reply({
      type: 'text',
      text: `🎪 今天（${today}）${where}目前沒有還在進行或即將開始的捐血活動。\n（全台今天共有 ${todayTotal} 場活動）\n\n可以改去固定捐血站，或點「全台捐血地點」看其他日期的活動。`,
      quickReply: { items: quickItems(spot) },
    })
  }

  const summary =
    `🎪 今天（${today}）你附近的捐血活動\n` +
    `搜尋範圍：${where}，還沒結束的有 ${nearbyTotal} 場，以下是最近的 ${list.length} 場（直線距離）` +
    (list.some((e) => e.km === null) ? '\n⚠️ 部分地點查不到座標，排在最後面' : '')

  const reply = await event.reply([
    { type: 'text', text: summary },
    {
      type: 'flex',
      altText: `今天附近的捐血活動：${list.map((e) => e.sponsor).join('、')}`.slice(0, 400),
      contents: { type: 'carousel', contents: list.map((e, i) => eventBubble(e, i + 1)) },
      quickReply: { items: quickItems(spot) },
    },
  ])
  if (reply?.message) console.error('[Flex 格式錯誤]', JSON.stringify(reply))
}

// params 是路由傳進來的參數，例如 { module: 'blood', action: 'nearest' }
export default async (event, params) => {
  if (params.action === 'events') return replyEvents(event, params)
  // ?. 保護：萬一不是從位置訊息進來（沒有座標），就改回說明選單
  if (params.action === 'nearest' && event.message?.latitude !== undefined) return replyNearest(event)
  return replyMenu(event)
}
