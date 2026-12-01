// ===== 模組二：最近捐血站（Phase 1 只有選單與定位，找站點在 Phase 4 實作）=====
import { parseArea } from '../utils/area.js'

// 說明＋請使用者傳位置
const replyMenu = (event) =>
  event.reply({
    type: 'text',
    text: '🩸 捐血前小提醒\n・前一晚睡飽、捐血前吃過正餐\n・記得帶身分證件\n・實際條件以捐血中心現場說明為準\n\n按下方按鈕傳送你的位置，幫你找最近的捐血站 👇',
    quickReply: {
      items: [
        // type: 'location'：LINE 內建的「傳送位置」按鈕，按了會打開地圖讓使用者選位置
        { type: 'action', action: { type: 'location', label: '📍 傳送目前位置' } },
      ],
    },
  })

export default async (event, params) => {
  // 收到位置訊息（路由在 index.js 把 location 訊息導到這裡）
  // ?. 保護：萬一不是從位置訊息進來（沒有座標），就改回說明選單
  if (params.action === 'nearest' && event.message?.latitude !== undefined) {
    // 解構賦值：一次從 event.message 取出三個欄位
    const { latitude, longitude, address } = event.message
    const area = parseArea(address)
    await event.reply(
      `🚧 找站點功能施工中（Phase 4）\n座標：${latitude}, ${longitude}\n判斷區域：${area ? area.city + area.dist : '無法判斷'}`,
    )
    return
  }

  // 其他情況（包含 action=menu）：顯示說明＋傳位置按鈕
  await replyMenu(event)
}
