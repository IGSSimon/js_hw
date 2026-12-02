// ===== 一次性腳本：建立「Postback 版」圖文選單 =====
// 用法：在 linebot 資料夾執行
//   npm run richmenu                 → 點選單後「保持展開」（預設）
//   npm run richmenu -- close        → 點選單後「自動收起」選單
//   （中間的 -- 是告訴 npm：「後面的字是要傳給腳本的，不是給 npm 的」）
//
// 為什麼預設「保持展開」？2026/12/2 實測：自動收起時，選單收合會讓聊天區高度突然變大，
// LINE App 有時誤判使用者「不在最底部」，新訊息就不會自動捲動，使用者要手動往下滑才看得到。
// 保持展開則完全不會發生，所以以「穩定」優先。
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

// process.argv：執行指令時帶的參數陣列，例如 ['node', 'scripts/richmenu.js', 'keep-open']
const KEEP_OPEN = !process.argv.includes('close') // 沒帶 close 就是保持展開
const IMAGE = new URL('../assets/richmenu.png', import.meta.url) // 圖片路徑（相對於這支腳本的位置）

// 選單尺寸必須和圖片「一模一樣」
// 手機上選單一律撐滿螢幕寬度，所以「佔多高」只看寬高比例：
// 原本 2500×843，改成 2500×674（高度 80%）→ 選單在手機上變扁、少佔 20% 的螢幕高度
const WIDTH = 2500
const HEIGHT = 674

// 建立一個「已經帶好金鑰」的 axios，後面每次呼叫都不用重寫 headers
const api = axios.create({
  baseURL: 'https://api.line.me/v2/bot',
  headers: { Authorization: `Bearer ${TOKEN}` },
  timeout: 15000,
})

// 一格按鈕區域：x = 左邊起點、width = 寬度（整張圖切成左中右三格）
const area = (x, width, label, params, displayText) => ({
  bounds: { x, y: 0, width, height: HEIGHT },
  action: {
    type: 'postback',
    label, // 無障礙用的按鈕名稱（視障者的報讀軟體會唸），上限 20 字
    data: buildData(params), // 送給伺服器的「便條紙」，和 Quick Reply 用同一套格式
    displayText, // 點下去後在聊天室顯示的文字（讓使用者知道有按到）
    // ★ 點完自動收起選單，結果卡片才不會被擋住；keep-open 模式就不加這個設定
    // 展開運算子：條件成立才把 { inputOption: ... } 這個屬性「攤開」放進物件
    ...(KEEP_OPEN ? {} : { inputOption: 'closeRichMenu' }),
  },
})

const richMenu = {
  size: { width: WIDTH, height: HEIGHT },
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
  console.log(`模式：${KEEP_OPEN ? '點完保持展開（預設）' : '點完自動收起（close）'}`)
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
