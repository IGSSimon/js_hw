// ===== 「輸入中…」載入動畫 =====
// 查 API 需要一點時間，先讓聊天室出現「…」動畫，使用者就知道機器人在處理，不會以為當機
// LINE 官方 API：https://developers.line.biz/en/docs/messaging-api/use-loading-indicator/
import axios from 'axios'

export const showLoading = (userId, seconds = 10) => {
  if (!userId) return // 群組聊天拿不到 userId，就不顯示
  axios
    .post(
      'https://api.line.me/v2/bot/chat/loading/start',
      { chatId: userId, loadingSeconds: seconds }, // 秒數只能是 5 的倍數，最多 60
      { headers: { Authorization: `Bearer ${process.env.CHANNEL_ACCESS_TOKEN}` } },
    )
    .catch((error) => console.error('[loading]', error.response?.status, error.message)) // 動畫失敗不影響主流程
  // 注意：這裡故意不 await —— 不用等動畫 API 回來，直接繼續去查資料
}
