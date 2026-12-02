// ===== 模組二：最近捐血站（服務生）=====
import { parseArea } from '../utils/area.js'
import { showLoading } from '../utils/loading.js'
import { findNearest } from '../services/bloodStations.js'
import bloodBubble from '../templates/bloodBubble.js'

const BLOOD_SITE = 'https://www.blood.org.tw/xcevent' // 台灣血液基金會「捐血地點查詢」
const FAR_KM = 30 // 最近的固定點超過 30 公里，代表使用者附近可能只有「捐血活動」，沒有固定點

// 浮在輸入框上方的按鈕：重新定位、看全台捐血點
const quickItems = () => [
  { type: 'action', action: { type: 'location', label: '📍 重新定位' } }, // LINE 內建的「傳送位置」
  { type: 'action', action: { type: 'uri', label: '🌐 全台捐血地點', uri: BLOOD_SITE } },
]

// 說明＋請使用者傳位置
const replyMenu = (event) =>
  event.reply({
    type: 'text',
    text:
      '🩸 捐血前小提醒\n・前一晚睡飽、捐血前吃過正餐\n・記得帶身分證件\n・實際條件以捐血中心現場說明為準\n\n' +
      '按下方按鈕傳送你的位置，幫你找最近的捐血站 👇\n（資料來源：台灣血液基金會全台固定捐血點）',
    quickReply: { items: [{ type: 'action', action: { type: 'location', label: '📍 傳送目前位置' } }] },
  })

export default async (event, params) => {
  // ?. 保護：萬一不是從位置訊息進來（沒有座標），就改回說明選單
  if (params.action !== 'nearest' || event.message?.latitude === undefined) return replyMenu(event)

  const { latitude, longitude, address } = event.message
  // 第一次查詢要讀全部站點的詳細頁拿座標，約 5～10 秒 → 動畫開 20 秒
  showLoading(event.source?.userId, 20)

  let result
  try {
    result = await findNearest(latitude, longitude, parseArea(address))
  } catch (error) {
    console.error('[blood]', error.code || error.message)
    return event.reply({
      type: 'text',
      text: '😵 捐血站資料暫時連不上，請稍後再試，或直接查台灣血液基金會網站',
      quickReply: { items: quickItems() },
    })
  }

  const { list, total, source } = result
  if (list.length === 0) {
    return event.reply({ type: 'text', text: '😕 目前查不到捐血站資料', quickReply: { items: quickItems() } })
  }

  // 摘要文字：說明是「直線距離」，再依情況加提醒
  const nearest = list[0]
  let summary = `🩸 離你最近的 ${list.length} 個捐血站（直線距離，全台共 ${total} 個固定點）`
  if (source === 'taipei') {
    // 用的是備援資料 → 老實說只有臺北市
    summary = `🩸 離你最近的 ${list.length} 個捐血站（直線距離）\n\n⚠️ 台灣血液基金會網站暫時連不上，目前只能查臺北市的 ${total} 個捐血點。`
  } else if (nearest.km !== null && nearest.km > FAR_KM) {
    summary += `\n\n⚠️ 最近的固定捐血點也有 ${Math.round(nearest.km)} 公里。你附近可能有當天的捐血活動，或桃竹苗地區的捐血室（這份清單沒有收錄），建議點下方「全台捐血地點」查詢。`
  } else if (nearest.km === null) {
    summary += '\n\n⚠️ 地址定位服務暫時無法使用，以下依行政區排列，距離僅供參考。'
  }

  const reply = await event.reply([
    { type: 'text', text: summary },
    {
      type: 'flex',
      altText: `最近的捐血站：${list.map((s) => s.name).join('、')}`.slice(0, 400),
      contents: { type: 'carousel', contents: list.map((s, i) => bloodBubble(s, i + 1)) },
      quickReply: { items: quickItems() },
    },
  ])
  if (reply?.message) console.error('[Flex 格式錯誤]', JSON.stringify(reply))
}
