/**
 * World coordinates: 1 unit = 1 metre. +X = east, +Z = south, +Y = up.
 * The origin must match scripts/bake-lagos-world.mjs.
 */
export const ORIGIN = { lat: 6.4575, lng: 3.45 }
const M_PER_DEG_LAT = 110574
const M_PER_DEG_LNG = 111320 * Math.cos(ORIGIN.lat * Math.PI / 180)

export function toWorld(lat, lng) {
  return { x: (lng - ORIGIN.lng) * M_PER_DEG_LNG, z: -(lat - ORIGIN.lat) * M_PER_DEG_LAT }
}

export function toLatLng(x, z) {
  return { lat: ORIGIN.lat - z / M_PER_DEG_LAT, lng: ORIGIN.lng + x / M_PER_DEG_LNG }
}

export function dist2d(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz)
}

const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
/** Compass direction from a to b (north = -Z). */
export function bearingLabel(ax, az, bx, bz) {
  const deg = (Math.atan2(bx - ax, -(bz - az)) * 180 / Math.PI + 360) % 360
  return DIRS[Math.round(deg / 45) % 8]
}

export function formatDistance(m) {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`
}
