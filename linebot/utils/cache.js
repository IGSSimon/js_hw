// ===== 記憶體快取（Map + 過期時間）=====
// 比喻：便利商店的「熱食保溫櫃」。客人點餐時先看櫃子裡有沒有、有沒有過期；
// 有就直接拿（快），沒有才現做（打 API，慢）。做好的放進櫃子，下一位客人就快了。
// 注意：Render 免費方案休眠或重新部署後，櫃子會被清空（存在記憶體裡）。

const store = new Map() // key → { value, expire }

// 拿：沒有或過期就回傳 null
export const getCache = (key) => {
  const hit = store.get(key)
  if (!hit || hit.expire < Date.now()) return null
  return hit.value
}

// 放：seconds 秒後過期
export const setCache = (key, value, seconds) => {
  store.set(key, { value, expire: Date.now() + seconds * 1000 })
}

// 「有就拿，沒有就做」的懶人包：
// fn 是「現做」的函式；做出來是 null / undefined（例如查無資料）就不放進櫃子
export const remember = async (key, seconds, fn) => {
  const hit = getCache(key)
  if (hit !== null) return hit
  const value = await fn()
  if (value !== null && value !== undefined) setCache(key, value, seconds)
  return value
}
