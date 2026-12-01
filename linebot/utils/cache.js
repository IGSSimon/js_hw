// ===== 記憶體快取（Map + 過期時間）=====
// 比喻：便利商店的「熱食保溫櫃」。客人點餐時先看櫃子裡有沒有、有沒有過期；
// 有就直接拿（快），沒有才現做（打 API，慢）。做好的放進櫃子，下一位客人就快了。
// 注意：Render 免費方案休眠或重新部署後，櫃子會被清空（存在記憶體裡）。

const store = new Map() // key → { value, expire }
const pending = new Map() // key → 正在「現做」中的 Promise（避免同時重複做）

// 拿：沒有或過期就回傳 null
export const getCache = (key) => {
  const hit = store.get(key)
  if (!hit || hit.expire < Date.now()) return null
  return hit.value
}

// 放：seconds 秒後過期
export const setCache = (key, value, seconds) => {
  // 櫃子太滿（超過 500 樣）就先清掉過期的，避免記憶體越用越多
  if (store.size > 500) {
    for (const [k, v] of store) if (v.expire < Date.now()) store.delete(k)
  }
  store.set(key, { value, expire: Date.now() + seconds * 1000 })
}

// 「有就拿，沒有就做」的懶人包
// fn：「現做」的函式；做出來是 null / undefined 就不放進櫃子；fn 出錯也不放（下次重做）
// seconds：可以是數字，也可以是函式 (value) => 秒數，依結果決定保存多久（例如查無資料只存 10 分鐘）
export const remember = async (key, seconds, fn) => {
  const hit = getCache(key)
  if (hit !== null) return hit

  // 防「同時點餐」：3 個人同時查，只現做 1 份，其他人等同一份
  // （例如一次查 3 檔股票，證交所名稱表只會下載 1 次，不是 3 次）
  if (pending.has(key)) return pending.get(key)

  const job = (async () => {
    try {
      const value = await fn()
      if (value !== null && value !== undefined) {
        setCache(key, value, typeof seconds === 'function' ? seconds(value) : seconds)
      }
      return value
    } finally {
      pending.delete(key) // 不管成功失敗，做完就把「製作中」的牌子拿掉
    }
  })()
  pending.set(key, job)
  return job
}
