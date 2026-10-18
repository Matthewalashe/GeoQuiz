// "Open now" from the free-text hours shops type ("Mon-Sat 9AM-6PM", "Daily 10:00-22:00",
// "24/7") and OpenStreetMap's opening_hours ("Mo-Fr 09:00-17:00; Sa 10:00-14:00").
// Unknown formats give null, and the page just shows the text.

const DAYS = { su: 0, sun: 0, sunday: 0, mo: 1, mon: 1, monday: 1, tu: 2, tue: 2, tues: 2, tuesday: 2, we: 3, wed: 3, wednesday: 3, th: 4, thu: 4, thur: 4, thurs: 4, thursday: 4, fr: 5, fri: 5, friday: 5, sa: 6, sat: 6, saturday: 6 }
const ALL = [0, 1, 2, 3, 4, 5, 6]

function toMinutes(t) {
  const m = String(t).trim().toLowerCase().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a|p)?$/)
  if (!m) return null
  let h = +m[1]
  const min = +(m[2] || 0)
  const ap = m[3]?.[0]
  if (ap === 'p' && h < 12) h += 12
  if (ap === 'a' && h === 12) h = 0
  if (h > 24 || min > 59) return null
  return h * 60 + min
}

function parseDays(s) {
  const txt = s.trim().toLowerCase()
  if (!txt || /^(daily|every ?day|all ?week|mon(day)?\s*-\s*sun(day)?|mo-su)$/.test(txt)) return ALL
  if (/weekdays/.test(txt)) return [1, 2, 3, 4, 5]
  if (/weekends?/.test(txt)) return [0, 6]
  const out = new Set()
  for (const part of txt.split(/\s*,\s*/)) {
    const [a, b] = part.split(/\s*(?:-|–|to)\s*/)
    const da = DAYS[a?.replace(/\.$/, '')], db = b !== undefined ? DAYS[b.replace(/\.$/, '')] : da
    if (da === undefined || db === undefined) return null
    for (let d = da; ; d = (d + 1) % 7) { out.add(d); if (d === db) break }
  }
  return [...out]
}

/** [{ days: [0..6], from: minutes, to: minutes }] or null when the text can't be read. */
export function parseHours(text) {
  const s = String(text || '').trim()
  if (!s) return null
  if (/^(24\/7|24 ?hours|open 24 hours)$/i.test(s)) return [{ days: ALL, from: 0, to: 1440 }]
  const rules = []
  for (const chunk of s.split(/\s*[;|\n]\s*/)) {
    if (!chunk) continue
    // "<days> <time>-<time>[, <time>-<time>]" or just "<time>-<time>" (every day)
    const m = chunk.match(/^(.*?)\s*(\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm|a|p)?)\s*(?:-|–|to)\s*(\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm|a|p)?)(.*)$/i)
    if (!m) { if (/\boff\b|closed/i.test(chunk)) continue; return null }
    const days = parseDays(m[1].replace(/[:,]\s*$/, ''))
    const from = toMinutes(m[2]), to = toMinutes(m[3])
    if (!days || from === null || to === null) return null
    rules.push({ days, from, to: to <= from ? to + 1440 : to })
  }
  return rules.length ? rules : null
}

const fmt = (min) => {
  const m = ((min % 1440) + 1440) % 1440
  const h = Math.floor(m / 60), mm = m % 60
  const ap = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 || 12
  return `${h12}${mm ? `:${String(mm).padStart(2, '0')}` : ''} ${ap}`
}

/** { open, label } for now in Lagos, e.g. { open: true, label: 'Open · Closes 10 PM' }; null if unknown. */
export function openStatus(text, now = new Date()) {
  const rules = parseHours(text)
  if (!rules) return null
  // Lagos time (UTC+1, no daylight saving)
  const t = new Date(now.getTime() + (60 + now.getTimezoneOffset()) * 60000)
  const day = t.getDay(), mins = t.getHours() * 60 + t.getMinutes()
  if (rules.some((r) => r.from === 0 && r.to === 1440 && r.days.length === 7)) return { open: true, label: 'Open 24 hours' }
  for (const r of rules) {
    if (r.days.includes(day) && mins >= r.from && mins < r.to) return { open: true, label: `Open · Closes ${fmt(r.to)}`, soon: r.to - mins <= 60 }
    // still open from last night
    if (r.to > 1440 && r.days.includes((day + 6) % 7) && mins < r.to - 1440) return { open: true, label: `Open · Closes ${fmt(r.to)}`, soon: r.to - 1440 - mins <= 60 }
  }
  for (let k = 0; k < 7; k++) {
    const d = (day + k) % 7
    const next = rules.filter((r) => r.days.includes(d) && (k > 0 || r.from > mins)).sort((a, b) => a.from - b.from)[0]
    if (next) return { open: false, label: `Closed · Opens ${fmt(next.from)}${k === 0 ? '' : k === 1 ? ' tomorrow' : ` ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]}`}` }
  }
  return { open: false, label: 'Closed' }
}
