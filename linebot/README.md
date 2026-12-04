# 生活大小事 LINE Bot

一個 LINE 機器人，把台股報價、捐血站、實價登錄三種生活資訊整合在同一個聊天室，全程點按鈕就能查詢。

> 泰山職訓前端班 JavaScript 作業｜作者：IGSSimon｜[← 回作業總覽](../)


## 加入好友

| 好友 ID | QR Code |
|---|---|
| **`@234lxkzg`**<br><br>[👉 手機點這裡直接加好友](https://line.me/R/ti/p/@234lxkzg) | <img src="assets/qrcode.png" alt="LINE 加好友 QR Code" width="180"> |

> ⏳ 機器人部署在 Render 免費方案，閒置 15 分鐘後會休眠。**第一則訊息可能要等約 1 分鐘才回覆**，之後就會很快。

## 功能與使用說明

加入好友後，點聊天室下方的**圖文選單**就能開始使用，不需要打字。

| 功能 | 操作方式 | 說明 |
|---|---|---|
| 📈 查台股股價 | 點「查台股股價」→ 選分類（權值股、市值型 ETF、高股息 ETF、債券 ETF、金融股、AI 伺服器、半導體、航運） | 顯示即時報價（約延遲 20 分鐘），紅漲綠跌；也可以直接輸入股票代號，例如 `2330` 或 `2330 0050` |
| 🩸 最近捐血站 | 點「最近捐血站」→ 傳送目前位置 | 依直線距離列出最近 5 個全台固定捐血點，含作業時間、現場等候人數，可一鍵導航、撥號 |
| 🎪 今日捐血活動 | 查完捐血站後，點下方「今日附近捐血活動」 | 列出今天所在縣市與鄰近縣市、還沒結束的捐血活動（公司、社團舉辦），顯示進行中／幾點開始，並附活動詳情連結 |
| 🏠 查實價登錄 | 點「查實價登錄」→ 選縣市 → 選行政區 | 顯示臺北市、新北市最新成交案例（總價、每坪單價、格局、樓層），可翻頁 |

## 畫面截圖

| 查台股股價 | 最近捐血站 | 查實價登錄 |
|---|---|---|
| <img src="assets/stock.jpg" alt="權值股報價卡片" width="240"> | <img src="assets/blood.jpg" alt="最近捐血站卡片" width="240"> | <img src="assets/house.jpg" alt="實價登錄成交卡片" width="240"> |

> 卡片可以左右滑動查看更多；畫面下方是三格圖文選單。

## 串接的公開資料

| 資料 | 提供單位 | 網址 |
|---|---|---|
| 個股報價（約延遲 20 分鐘） | Yahoo Finance | https://finance.yahoo.com/ |
| 上市個股日成交資訊（中文名稱、備援收盤價） | 臺灣證券交易所 OpenAPI | https://openapi.twse.com.tw/ |
| 上櫃股票每日收盤行情（中文名稱） | 證券櫃檯買賣中心 OpenAPI | https://www.tpex.org.tw/openapi/ |
| 全台固定捐血點、今日捐血活動、座標、等候人數（讀取網頁內容） | 台灣血液基金會 | https://www.blood.org.tw/xcevent |
| 臺北市捐血中心固定捐血點（基金會網站連不上時的備援） | 臺北市政府衛生局 | https://data.taipei/dataset/detail?id=4711dff9-d9c0-4a8b-970a-99d9c4b6132b |
| 不動產實價登錄資訊-買賣案件（各行政區） | 新北市政府地政局 | https://data.ntpc.gov.tw/ |
| 臺北市實價周報 | 臺北市政府地政局 | https://data.taipei/dataset/detail?id=a9a97996-3a55-46c8-9076-e5ebdefad6dc |
| 地址轉座標（少數沒有座標的捐血點） | OpenStreetMap Nominatim | https://nominatim.openstreetmap.org/ |

所有資料都在使用者查詢時用 axios 即時向來源取得，並暫存在記憶體中（股價 1 分鐘、捐血點 10 分鐘、捐血活動 15 分鐘、實價 1 天），減少對資料來源的請求次數。

## 技術

Node.js（ESM）、linebot、axios、cheerio（解析網頁）、dotenv｜部署：Render

```
linebot/
├── index.js        路由：判斷使用者點了什麼，交給對應的指令
├── commands/       各功能的流程（回覆什麼訊息）
├── services/       向資料來源取得、整理資料
├── templates/      Flex Message 卡片外觀
├── config/         設定檔（股票分類、縣市行政區）
├── utils/          共用小工具（快取、距離計算、單位換算…）
├── scripts/        圖文選單建立腳本（npm run richmenu）
└── assets/         圖文選單圖片、QR Code、README 用的截圖
```
