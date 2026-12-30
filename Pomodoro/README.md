# 🌲 森息番茄鐘（Forest Pomodoro）

以 Vue 3 + Vite 8 + Vuetify 4 + Pinia 3 打造的**森林系清新舒適風格**番茄鐘專注計時器。設計以晨間霧林與溫潤紙質為靈感（鼠尾草霧白底色 `#F3F6F0`、松針深綠專注主色 `#2F6F4E`、暖日光茶褐休息色調 `#B87A3D`），結合植物成長計時圓盤、今日專注小森林、離線林間環境白噪音、待辦手札與桌面通知，提供療癒且高效率的個人專注空間。

> 泰山職訓前端班 JavaScript／Vue 作業｜作者：IGSSimon｜[← 回作業總覽](../)

![專注林間主畫面：植物成長圓盤、今日森林小記、林間環境聲景與待辦排程](assets/focus.jpg)

| 日光小憩（休息模式） | 手機版 RWD |
|---|---|
| ![日光小憩模式：暖日光茶褐配色與草本茶杯插畫](assets/break.jpg) | <img src="assets/mobile.jpg" alt="手機直向畫面" width="260"> |

| 待辦手札（`/list`） | 森林設定（`/settings`） |
|---|---|
| ![待辦手札：排程清單與已完成收穫](assets/list.jpg) | ![森林設定：專注節奏、環境聲景與提示鈴聲](assets/settings.jpg) |

---

## 目錄

1. [功能特色](#功能特色)
2. [操作方式](#操作方式)
3. [安裝與啟動](#安裝與啟動)
4. [環境變數與預設節奏](#環境變數與預設節奏)
5. [技術棧](#技術棧)
6. [專案結構](#專案結構)
7. [素材與版權](#素材與版權)
8. [已知限制](#已知限制)

---

## 功能特色

### 🌿 森林系視覺與沉浸體驗
- **植物成長專注圓盤（`ForestDial` + `ForestPlant`）**：以 60 格細緻刻度與圓弧進度環搭配 SVG 植物插畫，專注倒數期間會隨進度從「種子萌芽 → 嫩芽初綻 → 枝葉舒展 → 翠綠成林」自然生長；切換至休息模式時，整體色調與中央插畫會柔和轉換為暖日光草本茶杯。
- **今日森林小記（`ForestGrove`）**：每完成一輪專注便會於今日小森林中種下一棵專注樹，並累計今日專注總時長（依日期紀錄，跨日自動歸零）。
- **離線林間環境白噪音（Web Audio API）**：內建純程式即時合成的「林間微風」、「森林細雨」、「林間溪流」三種環境聲景，完全不依賴外部音訊連線，並支援獨立音量調整與「僅在倒數計時進行中播放」模式。

### ⏱️ 核心番茄鐘與跨頁體驗
- **防漂移倒數計時**：以 `endTime` 結束時間戳計算剩餘秒數，避免 `setInterval` 長時間誤差。
- **跨頁不中斷與即時狀態同步**：以 `<keep-alive include="IndexPage">` 確保切換至「事項」或「設定」頁面時倒數不中斷；頂部導覽列會顯示迷你計時膠囊，瀏覽器分頁標題也會即時同步剩餘時間與目前事項。
- **完整工作與休息循環**：支援開始、暫停、重置本輪、跳過階段操作；階段完成時自動播放提示鈴聲與發送瀏覽器桌面通知（Web Notification），並自動接續休息或下一項待辦。

### 📝 待辦手札與個人化設定
- **雙欄專注工作台**：首頁右側可直接快速新增待辦、預覽接下來 3 項排程，並可一鍵將任務調至最前。
- **待辦手札（`/list`）**：支援表單驗證（必填且至少 3 個字）、行內編輯、移至最前、刪除，以及「已完成收穫」清單的還原與一鍵清空。
- **多元節奏與設定持久化（`/settings`）**：內建 4 種節奏預設與自訂分鐘數（專注 1–90 分、休息 1–30 分）、鈴聲選擇（鬧鐘 / Yay）、音量調整與靜音切換、鈴聲試聽與一鍵測試桌面通知；所有清單、統計與偏好設定皆透過 `pinia-plugin-persistedstate` 保存在本地 `localStorage`。
- **PWA 離線支援**：整合 `vite-plugin-pwa`，可安裝為獨立桌面／行動端 Web App。

---

## 操作方式

| 操作 | 說明 |
|---|---|
| `Space` 鍵盤快捷鍵 | 在首頁（專注圓盤）快速開始或暫停計時（輸入框內不會誤觸） |
| 開始 / 暫停 / 重置 / 跳過 | 控制目前專注或休息輪次 |
| 首頁「林間環境聲景」 | 即時切換靜音、林間微風、森林細雨、林間溪流與調整音量 |
| 首頁「接下來待辦」 | 快速新增事項（至少 3 字），或點選 `↑` 將事項設為下一個執行 |
| 頂部導覽列「事項」`/list` | 完整管理待辦排程與已完成收穫 |
| 頂部導覽列「設定」`/settings` | 調整專注／休息節奏、環境白噪音與提示鈴聲／通知 |

---

## 安裝與啟動

> 環境需求：Node.js 20+（建議使用 Node.js 22 LTS）與 npm

```bash
# 1. 進入專案資料夾
cd Pomodoro

# 2. 安裝相依套件
npm install

# 3. 啟動開發伺服器（預設 http://localhost:3000）
npm run dev

# 4. 正式建置（輸出至 dist/）
npm run build

# 5. 預覽正式建置結果
npm run preview

# 6. 程式碼風格檢查與自動修正
npm run lint
npm run lint:fix
```

---

## 環境變數與預設節奏

專案使用 Vite 模式環境檔設定初始專注與休息秒數（**僅包含公開的預設時間常數，不含任何機密資訊**）：

| 檔案 | 適用指令 | `VITE_TIME`（專注） | `VITE_TIME_BREAK`（休息） | 用途 |
|---|---|---|---|---|
| `.env.development` | `npm run dev` | `5`（5 秒） | `3`（3 秒） | 開發與快速驗收倒數循環 |
| `.env.production` | `npm run build` | `1500`（25 分鐘） | `300`（5 分鐘） | 正式環境標準番茄鐘節奏 |

此外，在「森林設定」頁面中也可一鍵切換以下節奏：
- **漫步經典**：25 分鐘專注 / 5 分鐘休息
- **深林沉浸**：50 分鐘專注 / 10 分鐘休息
- **晨間微光**：15 分鐘專注 / 3 分鐘休息
- **快速驗收**：5 秒專注 / 3 秒休息

> 若要覆寫本機設定，請自行建立 `.env.local`（已列入 `.gitignore`，不會被上傳）。

---

## 技術棧

| 類別 | 技術與套件 |
|---|---|
| 核心框架 | Vue 3（`<script setup>` Composition API）+ Vite 8 |
| UI 元件庫 | Vuetify 4（自訂淺色主題 `forestSanctuary`、繁體中文語系 `zhHant`）+ `@mdi/font` |
| 路由 | Vue Router 5（`vue-router/vite` File Router + Hash History） |
| 狀態管理 | Pinia 3 + `pinia-plugin-persistedstate` |
| 瀏覽器能力 | `@vueuse/core`（Web Notification）、Web Audio API（環境白噪音合成） |
| PWA 與字型 | `vite-plugin-pwa`、`unplugin-fonts`（Roboto / IBM Plex Mono）、Google Fonts（Noto Sans TC / Noto Serif TC） |
| 程式碼品質 | ESLint 9 + `eslint-config-vuetify` |

---

## 專案結構

```
Pomodoro/
├── index.html                  # HTML 入口、PWA / 字型與頁面中繼設定
├── vite.config.mjs             # Vite、Vuetify、File Router、PWA、Fonts 設定（base: './'）
├── eslint.config.js            # ESLint 9 + Vuetify 程式碼風格規則
├── jsconfig.json               # 路徑別名 (@ -> src/) 設定
├── package.json                # 套件相依與 npm scripts
├── .env.development            # 開發模式預設倒數秒數（5s / 3s）
├── .env.production             # 正式模式預設倒數秒數（1500s / 300s）
├── assets/                     # README 使用的畫面截圖
├── public/                     # Favicon、PWA manifest 與圖示、layers.css
└── src/
    ├── main.js                 # Vue 應用程式啟動入口
    ├── App.vue                 # 全域導覽列、森林背景、keep-alive 與白噪音同步
    ├── assets/                 # 提示鈴聲 (alarm.mp3 / yay.mp3) 與通知圖示
    ├── components/
    │   ├── ForestDial.vue      # 60 格刻度與圓弧進度計時圓盤
    │   ├── ForestPlant.vue     # 隨專注進度成長的植物 / 休息茶杯 SVG 插畫
    │   ├── ForestGrove.vue     # 今日專注小森林與累計專注時間卡片
    │   └── ListItem.vue        # 待辦手札單筆事項（支援行內編輯與置頂）
    ├── constants/
    │   └── alarms.js           # 內建提示鈴聲清單
    ├── pages/
    │   ├── index.vue           # 首頁：專注森林主工作台（IndexPage）
    │   ├── list.vue            # 待辦手札：排程清單與已完成收穫
    │   └── settings.vue        # 森林設定：節奏、環境聲景、鈴聲與通知
    ├── plugins/
    │   ├── index.js            # 註冊 Vuetify、Pinia、Router
    │   └── vuetify.js          # 自訂森林主題 forestSanctuary
    ├── router/
    │   └── index.js            # Hash History 路由設定
    ├── stores/
    │   ├── index.js            # Pinia 與 persistedstate 插件初始化
    │   ├── list.js             # 待辦清單、已完成紀錄與今日專注統計
    │   ├── settings.js         # 鈴聲、音量、節奏與白噪音偏好設定
    │   └── time.js             # 剩餘時間、進度與計時器狀態管理
    ├── styles/
    │   ├── main.scss           # 森林色票變數與卡片樣式
    │   └── settings.scss       # Vuetify SASS 變數設定
    └── utils/
        └── forestAmbience.js   # Web Audio API 離線林間白噪音合成引擎
```

---

## 素材與版權

- **植物圓盤與森林剪影插畫**：皆為自製內嵌 SVG。
- **林間環境白噪音**：透過瀏覽器原生 Web Audio API 即時合成，無使用外部音訊檔案。
- **桌面通知圖示**：[Notification icon by Magnific - Flaticon](https://www.flaticon.com/free-icons/pomodoro-technique)。
- **字型**：Roboto、IBM Plex Mono（Fontsource）、Noto Sans TC、Noto Serif TC（Google Fonts）。

---

## 已知限制

- **音效與自動播放政策**：受瀏覽器自動播放限制影響，環境白噪音與完成鈴聲需於使用者與頁面互動（例如點擊按鈕）後才能正常發聲。
- **桌面通知權限**：瀏覽器桌面通知需允許網站的通知權限，建議先於「設定」頁點擊「測試通知」確認授權狀態。
- **本地儲存範圍**：所有待辦事項與專注統計保存在瀏覽器 `localStorage`，更換裝置或清除瀏覽器資料後不會跨裝置同步。
