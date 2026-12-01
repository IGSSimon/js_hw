// ===== Phase 0：部署驗證版（v2：加入「測試連線」）=====
// 目的：① 確認 Render 部署成功  ② 確認 Render（新加坡機房）連得到哪些台灣資料來源
// Phase 1 開始會把這支檔案改成「路由」，功能拆到 commands/ services/ templates/

import 'dotenv/config' // 讀取 .env 裡的金鑰（Render 上則讀 Environment 設定）
import linebot from 'linebot' // 老師上課用的 LINE 套件
import axios from 'axios' // 發 HTTP 請求（老師規定資料來源要用 axios）

const bot = linebot({
  channelId: process.env.CHANNEL_ID,
  channelSecret: process.env.CHANNEL_SECRET,
  channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
})

// 假裝成一般瀏覽器的「自我介紹」，測試證交所是不是只擋 axios 預設的 User-Agent
const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
  Referer: 'https://mis.twse.com.tw/stock/index.jsp', // 表示「我是從證交所網頁過來的」
}

const MIS_URL = 'https://mis.twse.com.tw/stock/api/getStockInfo.jsp'

// 要測試的資料來源清單：name 顯示用、check 檢查內容是不是我們要的格式
const TESTS = [
  {
    name: '證交所 MIS（預設）',
    url: MIS_URL,
    params: { ex_ch: 'tse_2330.tw', json: 1, delay: 0 },
    check: (d) => Array.isArray(d.msgArray),
  },
  {
    name: '證交所 MIS（瀏覽器標頭）',
    url: MIS_URL,
    params: { ex_ch: 'tse_2330.tw', json: 1, delay: 0 },
    headers: BROWSER_HEADERS,
    check: (d) => Array.isArray(d.msgArray),
  },
  {
    name: 'Yahoo 上市（2330.TW）',
    url: 'https://query1.finance.yahoo.com/v8/finance/chart/2330.TW',
    params: { interval: '1d', range: '1d' },
    headers: BROWSER_HEADERS,
    check: (d) => d.chart?.result?.[0]?.meta?.regularMarketPrice > 0,
  },
  {
    name: 'Yahoo 上櫃（6547.TWO）',
    url: 'https://query1.finance.yahoo.com/v8/finance/chart/6547.TWO',
    params: { interval: '1d', range: '1d' },
    headers: BROWSER_HEADERS,
    check: (d) => d.chart?.result?.[0]?.meta?.regularMarketPrice > 0,
  },
  {
    name: '證交所 OpenAPI',
    url: 'https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL',
    check: (d) => Array.isArray(d) && d.length > 0,
  },
  {
    name: '新北實價（泰山區）',
    url: 'https://data.ntpc.gov.tw/api/datasets/08ebfab9-b472-4f9e-ab45-58019047070e/json',
    params: { page: 0, size: 1 },
    check: (d) => Array.isArray(d) && d.length > 0,
  },
  {
    name: '臺北實價周報',
    url: 'https://data.taipei/api/v1/dataset/2979c431-7a32-4067-9af2-e716cd825c4b',
    params: { scope: 'resourceAquire', limit: 1 },
    check: (d) => d.result?.results?.length > 0, // ?. 是「可選串連」：中間沒有就回 undefined，不會報錯
  },
  {
    name: '臺北捐血點',
    url: 'https://data.taipei/api/v1/dataset/ca736d37-2fd1-4e99-a1f4-221fd3b234a4',
    params: { scope: 'resourceAquire', limit: 1 },
    check: (d) => d.result?.results?.length > 0,
  },
  {
    name: '地址轉座標 Nominatim',
    url: 'https://nominatim.openstreetmap.org/search',
    params: { q: '臺北市北投區立德路', format: 'json', limit: 1 },
    headers: { 'User-Agent': 'igssimon-linebot/0.1 (school project)' }, // Nominatim 規定要自我介紹
    check: (d) => Array.isArray(d) && d.length > 0,
  },
]

// 測一個來源：回傳一行結果文字
const runTest = async (t) => {
  const start = Date.now() // 記錄開始時間，算花了幾毫秒
  try {
    const { data } = await axios.get(t.url, { params: t.params, headers: t.headers, timeout: 8000 })
    const ms = Date.now() - start
    return t.check(data) ? `✅ ${t.name}（${ms}ms）` : `⚠️ ${t.name}：有回應但格式不對`
  } catch (error) {
    console.error(`[${t.name}]`, error.code, error.response?.status, error.message) // 詳細原因寫進 Render Logs
    return `❌ ${t.name}：${error.response?.status || error.code || error.message}`
  }
}

bot.on('message', async (event) => {
  try {
    // 位置訊息：印出 LINE 給了哪些欄位（驗證清單第 8 項：有沒有 address）
    if (event.message.type === 'location') {
      console.log('收到位置：', event.message)
      await event.reply(`收到你的位置：${event.message.address || '（沒有地址欄位）'}`)
      return
    }

    if (event.message.type !== 'text') return

    // 一次測完所有資料來源
    if (event.message.text === '測試連線') {
      // Promise.all：7 個請求「同時」發出去，全部回來再一起處理（比一個一個等快很多）
      const results = await Promise.all(TESTS.map(runTest))
      await event.reply(`從 Render 測試資料來源：\n${results.join('\n')}`)
      return
    }

    // 股價測試：改用 Yahoo（MIS 從 Render 連不到）
    if (event.message.text === '測試股價') {
      const { data } = await axios.get('https://query1.finance.yahoo.com/v8/finance/chart/2330.TW', {
        params: { interval: '1d', range: '1d' }, // range=1d 時 chartPreviousClose 才是「昨收」
        headers: BROWSER_HEADERS,
        timeout: 8000,
      })
      const m = data.chart.result[0].meta // meta 裡放著最新報價摘要
      // regularMarketTime 是「秒」，JavaScript 的 Date 要「毫秒」，所以 × 1000
      const time = new Date(m.regularMarketTime * 1000).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' })
      await event.reply(`2330 成交 ${m.regularMarketPrice}（昨收 ${m.chartPreviousClose}）資料時間 ${time}`)
      return
    }

    await event.reply(`🚧 機器人建置中，收到：「${event.message.text}」\n可輸入「測試連線」「測試股價」，或傳送位置`)
  } catch (error) {
    console.error(error)
    await event.reply('發生錯誤，請稍後再試').catch(() => {})
  }
})

bot.listen('/', process.env.PORT || 3000, () => {
  console.log('機器人啟動')
})
