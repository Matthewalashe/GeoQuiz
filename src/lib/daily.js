/** Today in Lagos as YYYY-MM-DD, so everyone sees the same picks all day. */
export const lagosDay = (d = new Date()) => new Date(d.getTime() + 3600e3).toISOString().slice(0, 10)

function seeded(seed) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h += 0x6d2b79f5
    let t = h
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A shuffle that changes once a day (pass a salt so different rails don't match). */
export function dailyShuffle(list, salt = '') {
  const rand = seeded(lagosDay() + salt)
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
