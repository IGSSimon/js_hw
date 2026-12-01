// ===== 進入點：只負責「分流」，不處理任何功能細節 =====
// 比喻：index.js 是餐廳的「帶位員」，看客人要什麼（文字、按鈕、位置），
// 帶到對應的服務生（commands/ 裡的各個模組）那裡，自己不點菜也不上菜。

import 'dotenv/config' // 讀取 .env（Render 上則讀 Environment 設定）
import linebot from 'linebot' // 老師上課用的 LINE 套件
import { parseData } from './utils/postback.js'
import commandMenu from './commands/menu.js'
import commandStock from './commands/stock.js'
import commandBlood from './commands/blood.js'
import commandHouse from './commands/house.js'
import commandDiagnose from './commands/diagnose.js'

const bot = linebot({
  channelId: process.env.CHANNEL_ID,
  channelSecret: process.env.CHANNEL_SECRET,
  channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
})

// 模組名稱 → 處理函式 的對照表（比一長串 if/else 好維護，新增模組只要加一行）
const routes = {
  stock: commandStock,
  blood: commandBlood,
  house: commandHouse,
}

// 圖文選單（Rich Menu）的「文字」動作會送出這些字 → 轉成和 Postback 一樣的參數
const TEXT_COMMANDS = {
  查股價: { module: 'stock', action: 'menu' },
  找捐血站: { module: 'blood', action: 'menu' },
  查實價: { module: 'house', action: 'menu' },
}

// 統一的派送函式：找到對應模組執行；任何模組出錯都在這裡接住，使用者一定會收到回覆
const dispatch = async (event, params) => {
  const handler = routes[params.module] || commandMenu // 找不到模組就回主選單
  try {
    await handler(event, params)
  } catch (error) {
    console.error('[dispatch]', params, error) // 把參數一起印出來，除錯時才知道是哪條路線壞的
    await event.reply('⚠️ 發生錯誤，請稍後再試').catch(() => {})
  }
}

// ① 按鈕（Postback）：把便條紙解析成參數後派送
bot.on('postback', (event) => {
  dispatch(event, parseData(event.postback.data))
})

// ② 訊息：依訊息類型分流
bot.on('message', (event) => {
  const { type } = event.message

  // 位置訊息 → 只有捐血模組會用到
  if (type === 'location') {
    dispatch(event, { module: 'blood', action: 'nearest' })
    return
  }

  // 不是文字（貼圖、圖片…）→ 回主選單
  if (type !== 'text') {
    commandMenu(event).catch(console.error)
    return
  }

  const text = event.message.text.trim() // trim：去掉頭尾空白，避免「 查股價 」對不上

  // 隱藏指令：檢查資料來源
  if (text === '測試連線') {
    commandDiagnose(event).catch(console.error)
    return
  }

  // 圖文選單的文字指令
  if (TEXT_COMMANDS[text]) {
    dispatch(event, TEXT_COMMANDS[text])
    return
  }

  // 直接輸入股票代號：4～6 位數字，後面可以接一個英文字母（例如 00631L）
  if (/^\d{4,6}[A-Z]?$/i.test(text)) {
    dispatch(event, { module: 'stock', action: 'quote', codes: text.toUpperCase() })
    return
  }

  // 其他看不懂的字 → 回主選單
  commandMenu(event).catch(console.error)
})

// ③ 加好友（或解除封鎖）時打招呼
bot.on('follow', (event) => {
  commandMenu(event).catch(console.error)
})

bot.listen('/', process.env.PORT || 3000, () => {
  console.log('機器人啟動')
})
