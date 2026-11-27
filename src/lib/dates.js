// Date helpers shared by the calendar (calendarSeeds.js) and getaways (getaways.js).

/** Easter Sunday (Gregorian), anonymous algorithm. */
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(y, month - 1, day)
}

export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

/** The nth weekday (0 = Sunday) of a month (0 = January); n = -1 for the last one. */
export function nth(y, m, weekday, n) {
  if (n > 0) { const first = new Date(y, m, 1); return new Date(y, m, 1 + ((weekday - first.getDay() + 7) % 7) + (n - 1) * 7) }
  const last = new Date(y, m + 1, 0)
  return new Date(y, m, last.getDate() - ((last.getDay() - weekday + 7) % 7))
}

// Expected Islamic holidays ([month, day], month from 0); they move about 11 days earlier each year
export const ISLAMIC = {
  2026: { fitr: [2, 20], adha: [4, 27], mawlid: [7, 26] },
  2027: { fitr: [2, 10], adha: [4, 17], mawlid: [7, 15] },
  2028: { fitr: [1, 27], adha: [4, 5], mawlid: [7, 3] },
}

export const dayStart = (d) => new Date(d).setHours(0, 0, 0, 0)
