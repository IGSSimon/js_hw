// ===== 兩個經緯度之間的直線距離（Haversine 公式）=====
// 地球是圓的，不能用「畢氏定理」直接算平面距離；Haversine 是計算「球面上兩點最短距離」的標準公式
// 回傳單位：公里

const EARTH_RADIUS_KM = 6371 // 地球平均半徑
const toRad = (deg) => (deg * Math.PI) / 180 // 角度 → 弧度（三角函數吃的是弧度）

export const haversine = (lat1, lng1, lat2, lng2) => {
  const dLat = toRad(lat2 - lat1) // 緯度差
  const dLng = toRad(lng2 - lng1) // 經度差
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a))
}
