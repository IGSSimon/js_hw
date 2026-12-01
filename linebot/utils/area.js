// ===== 從地址抓出「縣市＋行政區」=====
// LINE 位置訊息的 address 長這樣：'243台灣新北市泰山區明志路...'
// 用正規表示式（Regular Expression，像「文字的篩子」）把縣市和區篩出來

export const parseArea = (address) => {
  // String(address ?? '')：null、undefined 都變成空字串（參數預設值擋不住 null）
  // 「台」「臺」兩種寫法統一成「臺」，之後比對才不會漏
  const s = String(address ?? '').replace(/台/g, '臺')
  // (\S{2}[縣市])       → 兩個字＋「縣」或「市」，例如「新北市」
  // (\S{1,3}?[區鄉鎮市]) → 1～3 個字＋「區/鄉/鎮/市」，例如「泰山區」；? 代表盡量少抓
  const m = s.match(/(\S{2}[縣市])(\S{1,3}?[區鄉鎮市])/)
  return m ? { city: m[1], dist: m[2] } : null // 抓不到就回傳 null
}
