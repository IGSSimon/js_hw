// ===== Phase 0：部署驗證版 =====
// 目的只有兩個：① 確認 Render 部署成功、LINE 收得到回覆  ② 確認 Render（國外機房）打得到證交所 MIS
// Phase 1 開始會把這支檔案改成「路由」，功能拆到 commands/ services/ templates/

import 'dotenv/config' // 讀取 .env 裡的金鑰（Render 上則讀 Environment 設定）
import linebot from 'linebot' // 老師上課用的 LINE 套件
import axios from 'axios' // 發 HTTP 請求（老師規定資料來源要用 axios）

// 建立機器人：三把鑰匙都從環境變數拿，絕不寫死在程式碼裡
const bot = linebot({
  channelId: process.env.CHANNEL_ID,
  channelSecret: process.env.CHANNEL_SECRET,
  channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
})

bot.on('message', async (event) => {
  try {
    // 位置訊息：印出來看 LINE 給了哪些欄位（驗證清單第 8 項：有沒有 address）
    if (event.message.type === 'location') {
      console.log('收到位置：', event.message) // 到 Render 的 Logs 頁面看
      await event.reply(`收到你的位置：${event.message.address || '（沒有地址欄位）'}`)
      return
    }

    // 不是文字就先不處理
    if (event.message.type !== 'text') return

    // 驗證清單第 2 項：從 Render 打證交所 MIS，看會不會被擋
    if (event.message.text === '測試股價') {
      const { data } = await axios.get('https://mis.twse.com.tw/stock/api/getStockInfo.jsp', {
        params: { ex_ch: 'tse_2330.tw', json: 1, delay: 0 }, // params 會自動組成 ?ex_ch=...&json=1
        timeout: 8000, // 8 秒沒回應就放棄，避免卡住
      })
      const s = data.msgArray[0] // 第一檔股票
      await event.reply(`${s.n} 成交 ${Number(s.z)}（昨收 ${Number(s.y)}）資料時間 ${s.d} ${s.t}`)
      return
    }

    // 其他文字：回覆施工中，順便確認機器人活著
    await event.reply(`🚧 機器人建置中，收到：「${event.message.text}」\n輸入「測試股價」或傳送位置試試看`)
  } catch (error) {
    console.error(error) // 錯誤印到 log
    await event.reply('發生錯誤，請稍後再試').catch(() => {}) // 回覆本身失敗就算了
  }
})

// Render 會給 PORT 環境變數；本機沒有就用 3000
bot.listen('/', process.env.PORT || 3000, () => {
  console.log('機器人啟動')
})
