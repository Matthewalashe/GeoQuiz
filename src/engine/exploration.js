// ============================================
// GeoQuiz Exploration Engine
// Phase 3, Milestone 3.1: Fog of War
// ============================================

const EXP_KEY = 'geoquiz_exploration'
const CHECKIN_KEY = 'geoquiz_checkins'

// ── Explored spots ──
export function getExplored() {
  try { return JSON.parse(localStorage.getItem(EXP_KEY) || '[]') }
  catch { return [] }
}

function saveExplored(spots) {
  // Cap at 300 spots to keep localStorage lean
  const trimmed = spots.slice(-300)
  localStorage.setItem(EXP_KEY, JSON.stringify(trimmed))
}

// Mark a location as explored (called after correct quiz answer)
export function markExplored(lat, lng, label = '') {
  const spots = getExplored()
  // Don't add duplicate within 200m
  const already = spots.some(s => haversine(s.lat, s.lng, lat, lng) < 0.2)
  if (already) return
  spots.push({ lat, lng, label, date: new Date().toISOString() })
  saveExplored(spots)
}

// ── Check-ins ──
export function getCheckIns() {
  try { return JSON.parse(localStorage.getItem(CHECKIN_KEY) || '[]') }
  catch { return [] }
}

function saveCheckIns(list) {
  localStorage.setItem(CHECKIN_KEY, JSON.stringify(list.slice(-100)))
}

export function saveCheckIn(poi) {
  const list = getCheckIns()
  list.push({
    id: poi.id,
    name: poi.name,
    area: poi.area,
    category: poi.category,
    lat: poi.lat,
    lng: poi.lng,
    date: new Date().toISOString()
  })
  saveCheckIns(list)
  // Also mark as explored
  markExplored(poi.lat, poi.lng, poi.name)
}

export function hasCheckedIn(poiId) {
  return getCheckIns().some(c => c.id === poiId)
}

// ── Haversine (internal) ──
function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function distanceTo(lat1, lng1, lat2, lng2) { return haversine(lat1, lng1, lat2, lng2) }
