// ===== 一次性腳本：建立「Postback 版」圖文選單 =====
// 用法：在 linebot 資料夾執行  npm run richmenu
//
// 為什麼要寫程式？LINE 官方帳號後台的圖形介面只能設「文字、連結」動作，
// Postback 和「點完自動收起選單（inputOption）」只能透過 Messaging API 建立。
//
// 注意：這支腳本只在「設定」時執行一次，不是機器人執行時的資料來源，
// 所以用 fs 讀本機的選單圖片，不違反老師「資料來源禁止讀本機檔案」的規定。

import 'dotenv/config' // 從 .env 讀 CHANNEL_ACCESS_TOKEN
import axios from 'axios'
import fs from 'node:fs'
import { buildData } from '../utils/postback.js'

const TOKEN = process.env.CHANNEL_ACCESS_TOKEN
if (!TOKEN) {
  console.error('❌ 找不到 CHANNEL_ACCESS_TOKEN，請先在 linebot 資料夾建立 .env 並填入金鑰')
  process.exit(1) // 結束程式，1 代表「失敗」
}

const MENU_NAME = 'main-postback' // 用名稱辨認「這支腳本建立的選單」，重新執行時才知道要刪哪些舊的
const IMAGE = new URL('../assets/richmenu.png', import.meta.url) // 圖片路徑（相對於這支腳本的位置）

// 建立一個「已經帶好金鑰」的 axios，後面每次呼叫都不用重寫 headers
const api = axios.create({
  baseURL: 'https://api.line.me/v2/bot',
  headers: { Authorization: `Bearer ${TOKEN}` },
  timeout: 15000,
})

// 一格按鈕區域：x = 左邊起點、width = 寬度（圖片寬 2500、高 843，切成三格）
const area = (x, width, label, params, displayText) => ({
  bounds: { x, y: 0, width, height: 843 },
  action: {
    type: 'postback',
    label, // 無障礙用的按鈕名稱（視障者的報讀軟體會唸），上限 20 字
    data: buildData(params), // 送給伺服器的「便條紙」，和 Quick Reply 用同一套格式
    displayText, // 點下去後在聊天室顯示的文字（讓使用者知道有按到）
    inputOption: 'closeRichMenu', // ★ 重點：點完自動收起選單，結果卡片才不會被擋住
  },
})

const richMenu = {
  size: { width: 2500, height: 843 }, // 必須和圖片尺寸一模一樣
  selected: true, // 打開聊天室時，選單預設是「展開」的
  name: MENU_NAME,
  chatBarText: '選單', // 聊天室最下方那條「選單 ▼」的文字
  areas: [
    area(0, 833, '查台股股價', { module: 'stock', action: 'menu' }, '📈 查台股股價'),
    area(833, 834, '最近捐血站', { module: 'blood', action: 'menu' }, '🩸 找最近的捐血站'),
    area(1667, 833, '查實價登錄', { module: 'house', action: 'menu' }, '🏠 查實價登錄'),
  ],
}

const main = async () => {
  console.log('① 檢查選單格式…')
  await api.post('/richmenu/validate', richMenu) // 格式錯誤會直接丟出錯誤，不會建立半成品

  console.log('② 建立選單…')
  const { data } = await api.post('/richmenu', richMenu)
  const { richMenuId } = data
  console.log(`   選單 ID：${richMenuId}`)

  console.log('③ 上傳選單圖片…')
  // 圖片要傳到另一個網域 api-data.line.me（LINE 把「大型檔案」和「一般 API」分開）
  await axios.post(`https://api-data.line.me/v2/bot/richmenu/${richMenuId}/content`, fs.readFileSync(IMAGE), {
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'image/png' },
    timeout: 30000,
  })

  console.log('④ 設為所有使用者的預設選單…')
  await api.post(`/user/all/richmenu/${richMenuId}`)

  console.log('⑤ 刪除這支腳本以前建立的舊選單…')
  const { data: list } = await api.get('/richmenu/list')
  const old = list.richmenus.filter((m) => m.name === MENU_NAME && m.richMenuId !== richMenuId)
  for (const m of old) await api.delete(`/richmenu/${m.richMenuId}`)
  console.log(`   刪除了 ${old.length} 個舊選單`)

  console.log('✅ 完成！手機請「離開聊天室再進來」，最久約 1 分鐘會看到新選單')
}

main().catch((error) => {
  // LINE 回傳的錯誤說明（例如哪個欄位格式不對）放在 error.response.data 裡
  console.error('❌ 失敗：', error.response?.status || error.code, JSON.stringify(error.response?.data ?? error.message))
  process.exit(1)
})
