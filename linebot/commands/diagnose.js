// ===== 隱藏指令「測試連線」：從 Render 檢查所有資料來源是否連得到 =====
// Phase 0 用來做決策；之後保留當「健康檢查」，哪天某功能壞掉可以先傳這個看是誰掛了
import axios from 'axios'
import { remember } from '../utils/cache.js'

// 一般瀏覽器的「自我介紹」，Yahoo 需要
const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
}

const TESTS = [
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
    check: (d) => d.result?.results?.length > 0,
  },
  {
    name: '台灣血液基金會（捐血點）',
    url: 'https://www.blood.org.tw/xcevent',
    headers: { 'User-Agent': 'igssimon-linebot/1.0 (+https://github.com/IGSSimon/js_hw)' },
    check: (d) => typeof d === 'string' && d.includes('__RequestVerificationToken'), // 網頁裡有查詢表單的 token → 讀得到
  },
  {
    name: '臺北捐血點（備援）',
    url: 'https://data.taipei/api/v1/dataset/ca736d37-2fd1-4e99-a1f4-221fd3b234a4',
    params: { scope: 'resourceAquire', limit: 1 },
    check: (d) => d.result?.results?.length > 0,
  },
  {
    name: '地址轉座標 Nominatim',
    url: 'https://nominatim.openstreetmap.org/search',
    params: { q: '臺北市北投區立德路', format: 'json', limit: 1 },
    headers: { 'User-Agent': 'igssimon-linebot/1.0 (+https://github.com/IGSSimon/js_hw)' }, // Nominatim 規定要自我介紹
    check: (d) => Array.isArray(d) && d.length > 0,
  },
]

// 測一個來源，回傳一行結果文字
const runTest = async (t) => {
  const start = Date.now()
  try {
    const { data } = await axios.get(t.url, { params: t.params, headers: t.headers, timeout: 8000 })
    const ms = Date.now() - start
    return t.check(data) ? `✅ ${t.name}（${ms}ms）` : `⚠️ ${t.name}：有回應但格式不對`
  } catch (error) {
    console.error(`[${t.name}]`, error.code, error.response?.status, error.message)
    return `❌ ${t.name}：${error.response?.status || error.code || error.message}`
  }
}

export default async (event) => {
  // 任何人都可以傳「測試連線」，每次會打 8 個來源（證交所那支一次約 300KB）
  // → 結果存 60 秒：一分鐘內有人重複傳，直接回上次的結果，不會一直狂打政府網站
  const results = await remember('diagnose', 60, async () => {
    const lines = await Promise.all(TESTS.map(runTest)) // 全部同時發出，全部回來再一起處理
    const time = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Taipei' })
    return `從 Render 測試資料來源（${time}）：\n${lines.join('\n')}`
  })
  await event.reply(results)
}
