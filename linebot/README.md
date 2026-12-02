# 智慧生活資訊助理 LINE Bot

泰山職訓前端班 期中作業｜作者：IGSSimon

## 加入好友
- 好友 ID：`@（部署後填入）`
- QR Code：（部署後放圖片）

## 功能與使用說明
> 全程點按鈕即可操作，不需要打字。

| 功能 | 操作方式 | 說明 |
|---|---|---|
| 📈 查台股股價 | 點圖文選單「查台股股價」→ 選分類 | 顯示即時／收盤報價，紅漲綠跌 |
| 🩸 最近捐血站 | 點「最近捐血站」→ 傳送目前位置 | 依直線距離列出最近 5 個全台固定捐血點，含作業時間、現場等候人數，可一鍵導航、撥號 |
| 🏠 查實價登錄 | 點「查實價登錄」→ 選縣市 → 選行政區 | 顯示最新成交案例（總價、每坪單價、格局、樓層） |

（每個功能完成後補上截圖）

## 串接的公開資料
| 資料 | 提供單位 | 網址 |
|---|---|---|
| 個股報價（約延遲 20 分鐘） | Yahoo Finance | https://finance.yahoo.com/ |
| 上市個股日成交資訊（中文名稱、備援收盤價） | 臺灣證券交易所 OpenAPI | https://openapi.twse.com.tw/ |
| 上櫃股票每日收盤行情（中文名稱） | 證券櫃檯買賣中心 OpenAPI | https://www.tpex.org.tw/openapi/ |
| 全台固定捐血點、座標、等候人數（讀取網頁內容） | 台灣血液基金會 | https://www.blood.org.tw/xcevent |
| 臺北市捐血中心固定捐血點（基金會網站連不上時的備援） | 臺北市政府衛生局 | https://data.taipei/dataset/detail?id=4711dff9-d9c0-4a8b-970a-99d9c4b6132b |
| 不動產實價登錄資訊-買賣案件（各行政區） | 新北市政府地政局 | https://data.ntpc.gov.tw/ |
| 臺北市實價周報 | 臺北市政府地政局 | https://data.taipei/dataset/detail?id=a9a97996-3a55-46c8-9076-e5ebdefad6dc |
| 地址轉座標（少數沒有座標的捐血點） | OpenStreetMap Nominatim | https://nominatim.openstreetmap.org/ |

## 技術
Node.js（ESM）、linebot、axios、cheerio（解析網頁）、dotenv｜部署：Render
