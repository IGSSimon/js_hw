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
import { warmUp } from './services/bloodStations.js'

// 啟動時先檢查三把鑰匙，少一把就在 Log 大聲提醒（不然只會看到機器人沒反應，很難查）
for (const key of ['CHANNEL_ID', 'CHANNEL_SECRET', 'CHANNEL_ACCESS_TOKEN']) {
  if (!process.env[key]) console.error(`⚠️ 缺少環境變數 ${key}，請檢查 .env 或 Render 的 Environment 設定`)
}

const bot = linebot({
  channelId: process.env.CHANNEL_ID,
  channelSecret: process.env.CHANNEL_SECRET,
  channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
})

// 模組名稱 → 處理函式 的對照表（比一長串 if/else 好維護，新增模組只要加一行）
const routes = {
  menu: commandMenu,
  stock: commandStock,
  blood: commandBlood,
  house: commandHouse,
  diagnose: commandDiagnose,
}

// 圖文選單（Rich Menu）的「文字」動作會送出這些字 → 轉成和 Postback 一樣的參數
const TEXT_COMMANDS = {
  查股價: { module: 'stock', action: 'menu' },
  找捐血站: { module: 'blood', action: 'menu' },
  查實價: { module: 'house', action: 'menu' },
  測試連線: { module: 'diagnose' }, // 隱藏指令：檢查資料來源
}

// 股票代號：4～6 位數字，後面可接一個英文字母（例如 00631L）；
// 可以一次輸入多檔，用空白、逗號、頓號隔開（例如「2330 0050」「2330,2317」）
const STOCK_CODES = /^\d{4,6}[A-Z]?([\s,，、]+\d{4,6}[A-Z]?)*$/i

// 統一的派送函式：所有事件都從這裡進模組；任何模組出錯都在這裡接住，使用者一定會收到回覆
const dispatch = async (event, params) => {
  const handler = routes[params.module] || commandMenu // 找不到模組就回主選單
  try {
    await handler(event, params)
  } catch (error) {
    // 只印「重點」：路線參數 + 錯誤代碼 + 錯誤訊息 + 出錯位置（前 3 行）
    // 不直接 console.error(error)：axios 的錯誤物件會把整個請求設定（含 headers）倒出來，
    // 一來 Log 很亂，二來萬一 headers 裡有金鑰（例如 Authorization）就外洩到 Log 裡了
    const where = (error.stack || '').split('\n').slice(0, 3).join(' | ')
    console.error('[dispatch]', JSON.stringify(params), error.code || '', error.response?.status || '', where)
    await event.reply('⚠️ 發生錯誤，請稍後再試').catch(() => {})
  }
}

// ① 按鈕（Postback）：把便條紙解析成參數後派送
bot.on('postback', (event) => {
  dispatch(event, parseData(event.postback?.data || ''))
})

// ② 訊息：依訊息類型分流
bot.on('message', (event) => {
  const { type } = event.message

  // 位置訊息 → 只有捐血模組會用到
  if (type === 'location') return dispatch(event, { module: 'blood', action: 'nearest' })

  // 不是文字（貼圖、圖片…）→ 回主選單
  if (type !== 'text') return dispatch(event, { module: 'menu' })

  const text = event.message.text.trim() // trim：去掉頭尾空白，避免「 查股價 」對不上

  // 圖文選單的文字指令、隱藏指令
  if (TEXT_COMMANDS[text]) return dispatch(event, TEXT_COMMANDS[text])

  // 直接輸入股票代號（一檔或多檔）→ 統一轉成「2330,0050」的格式
  if (STOCK_CODES.test(text)) {
    return dispatch(event, { module: 'stock', action: 'quote', codes: text.split(/[\s,，、]+/).join(',') })
  }

  // 其他看不懂的字 → 回主選單
  return dispatch(event, { module: 'menu' })
})

// ③ 加好友（或解除封鎖）時打招呼
bot.on('follow', (event) => {
  dispatch(event, { module: 'menu' })
})

bot.listen('/', process.env.PORT || 3000, () => {
  console.log('機器人啟動')
  // 開機就先在背景準備捐血站座標（第一次約 5～10 秒），使用者傳位置時通常已經好了
  warmUp()
})
