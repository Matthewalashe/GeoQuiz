// What's on in Nigeria every year, so the calendar is useful before anyone posts an event.
// Holidays with fixed dates are exact. Easter-based ones are calculated. Islamic holidays
// follow the moon, so their dates are the expected ones and the government confirms them.
// Festivals and seasons are listed for when they usually happen; the organisers set the
// exact dates each year.

/** Easter Sunday (Gregorian), anonymous algorithm. */
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(y, month - 1, day)
}
const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
/** The nth weekday (0 = Sunday) of a month; n = -1 for the last one. */
function nth(y, m, weekday, n) {
  if (n > 0) { const first = new Date(y, m, 1); return new Date(y, m, 1 + ((weekday - first.getDay() + 7) % 7) + (n - 1) * 7) }
  const last = new Date(y, m + 1, 0)
  return new Date(y, m, last.getDate() - ((last.getDay() - weekday + 7) % 7))
}

// Expected dates (they move about 11 days earlier each year)
const ISLAMIC = {
  2026: { fitr: [2, 20], adha: [4, 27], mawlid: [7, 26] },
  2027: { fitr: [2, 10], adha: [4, 17], mawlid: [7, 15] },
  2028: { fitr: [1, 27], adha: [4, 5], mawlid: [7, 3] },
}

/**
 * Everything seeded for a year: { id, date, end?, title, kind, note, place? }.
 * kind: 'holiday' (public holiday), 'festival' (yearly event or season), 'day' (observance)
 */
export function seedsForYear(y) {
  const list = []
  const push = (date, title, kind, note, extra = {}) => list.push({ id: `seed-${y}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, date, title, kind, note, ...extra })
  const holiday = (m, d, title, note = 'Public holiday') => push(new Date(y, m, d), title, 'holiday', note)

  holiday(0, 1, 'New Year’s Day')
  holiday(4, 1, 'Workers’ Day')
  holiday(5, 12, 'Democracy Day')
  holiday(9, 1, 'Independence Day')
  holiday(11, 25, 'Christmas Day')
  holiday(11, 26, 'Boxing Day')
  const e = easter(y)
  push(add(e, -2), 'Good Friday', 'holiday', 'Public holiday')
  push(add(e, 1), 'Easter Monday', 'holiday', 'Public holiday')
  push(e, 'Easter Sunday', 'day', 'Church services across the country')
  const isl = ISLAMIC[y]
  if (isl) {
    const fitr = new Date(y, ...isl.fitr), adha = new Date(y, ...isl.adha)
    push(fitr, 'Eid al-Fitr (Sallah)', 'holiday', 'Public holiday, usually with the next day too. Date confirmed after the moon is sighted.', { end: add(fitr, 1) })
    push(adha, 'Eid al-Adha (Sallah)', 'holiday', 'Public holiday, usually with the next day too. Date confirmed after the moon is sighted.', { end: add(adha, 1) })
    push(new Date(y, ...isl.mawlid), 'Eid al-Mawlid', 'holiday', 'Public holiday. Date confirmed after the moon is sighted.')
    push(add(adha, 2), 'Ojude Oba Festival', 'festival', 'Colourful horse parades and age groups honouring the Awujale, usually on the third day after Eid al-Adha.', { place: 'Ijebu-Ode, Ogun' })
  }

  push(new Date(y, 1, 14), 'Valentine’s Day', 'day', 'Dinner reservations go fast in Lagos. Book early.')
  push(new Date(y, 2, 8), 'International Women’s Day', 'day', 'Talks, brunches and markets celebrating women.')
  push(add(e, -21), 'Mothering Sunday', 'day', 'Mother’s Day in Nigeria, three weeks before Easter.')
  push(new Date(y, 4, 27), 'Children’s Day', 'day', 'Schools close and kids’ events run across the country.')
  push(nth(y, 5, 0, 3), 'Father’s Day', 'day', 'Third Sunday of June.')
  push(add(nth(y, 10, 4, 4), 1), 'Black Friday', 'day', 'Big sales online and in the malls.')
  push(new Date(y, 11, 24), 'Christmas Eve', 'day', 'Carol services, last-minute shopping and family dinners.')
  push(new Date(y, 11, 31), 'New Year’s Eve', 'day', 'Crossover services, parties and fireworks.')

  push(nth(y, 1, 6, 2), 'Lagos City Marathon', 'festival', 'Thousands run from the National Stadium to Eko Atlantic. Usually in February.', { place: 'Surulere to Eko Atlantic' })
  push(new Date(y, 7, 15), 'Osun-Osogbo Festival', 'festival', 'UNESCO-listed festival at the sacred grove. Usually in August.', { place: 'Osogbo, Osun' })
  push(new Date(y, 9, 15), 'Felabration', 'festival', 'A week of music and talks for Fela’s birthday, usually around 15 October.', { place: 'New Afrika Shrine, Ikeja' })
  push(nth(y, 9, 3, -1), 'Lagos Fashion Week', 'festival', 'Runway shows and pop-ups. Usually late October.', { place: 'Lagos' })
  push(nth(y, 10, 5, 1), 'ART X Lagos', 'festival', 'West Africa’s leading art fair. Usually early November.', { place: 'Victoria Island' })
  push(new Date(y, 11, 15), 'Detty December', 'festival', 'Concerts, beach parties and homecomings through the end of the year.', { end: new Date(y, 11, 31), place: 'Lagos' })
  push(new Date(y, 11, 27), 'Calabar Carnival', 'festival', 'Africa’s biggest street party. Parades usually run around 26 to 28 December.', { place: 'Calabar, Cross River' })

  return list.sort((a, b) => a.date - b.date)
}

const cache = new Map()
/** Seeds that touch a given day (multi-day seasons included). */
export function seedsOn(date) {
  const y = date.getFullYear()
  if (!cache.has(y)) cache.set(y, seedsForYear(y))
  const t = new Date(date).setHours(0, 0, 0, 0)
  return cache.get(y).filter((s) => {
    const a = new Date(s.date).setHours(0, 0, 0, 0)
    const b = s.end ? new Date(s.end).setHours(0, 0, 0, 0) : a
    return t >= a && t <= b
  })
}

/** Upcoming seeds from a date, for lists. */
export function upcomingSeeds(from = new Date(), count = 6) {
  const y = from.getFullYear()
  const t = new Date(from).setHours(0, 0, 0, 0)
  return [...seedsForYear(y), ...seedsForYear(y + 1)].filter((s) => new Date(s.end || s.date).setHours(0, 0, 0, 0) >= t).slice(0, count)
}
