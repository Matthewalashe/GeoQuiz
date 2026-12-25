// Nigerian passenger rail timetables (LAMATA and NRC, December 2026) and next-train lookups for the map.
// Times are minutes after midnight, Lagos time. Days: 0 Sunday … 6 Saturday.

const t = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m }
const list = (s) => s.trim().split(/\s+/).map(t)
const MON_FRI = [1, 2, 3, 4, 5]
const MON_SAT = [1, 2, 3, 4, 5, 6]

// A service: one train, its days, the end it runs towards, and its departure from each stop.
const svc = (days, towards, stops, times) => ({ days, towards, at: Object.fromEntries(stops.map((s, i) => [s, times[i]])) })
const runs = (days, towards, stops, starts, offsets) => starts.map((s) => svc(days, towards, stops, offsets.map((o) => s + o)))

// Red Line (LAMATA): Oyingbo ↔ Agbado
const RED_N = ['Oyingbo', 'Yaba', 'Mushin', 'Oshodi', 'Ikeja', 'Agege', 'Iju', 'Agbado']
const RED_S = [...RED_N].reverse()
const N_STD = [0, 9, 14, 21, 29, 36, 45, 50]
const S_STD = [0, 7, 16, 23, 32, 38, 44, 50]
const RED = [
  ...runs(MON_FRI, 'Agbado', RED_N, [t('05:20')], [0, 7, 10, 15, 21, 28, 35, 40]),
  ...runs(MON_FRI, 'Agbado', RED_N, list('06:00 08:10 09:45 15:20 17:20 18:40'), N_STD),
  ...runs(MON_FRI, 'Oyingbo', RED_S, list('06:15 07:10 09:10 10:50 16:40 18:50 19:50'), S_STD),
  ...runs([6], 'Agbado', RED_N, list('09:30 11:00 16:30 18:00'), N_STD),
  ...runs([6], 'Oyingbo', RED_S, list('09:30 11:00 16:30 18:00'), S_STD),
]

// Blue Line (LAMATA): Marina ↔ Mile 2. Middle stops have no published times.
const BLUE_MARINA = list(`06:00 06:23 06:34 06:57 07:09 07:32 07:44 08:07 08:19 08:42 08:54 09:17 09:30
  09:58 10:26 10:54 11:22 11:50 12:18 12:46 13:14 13:42 14:10 14:38 15:06 15:30 15:41 16:04 16:16 16:39 16:51
  17:14 17:26 17:49 18:01 18:24 18:36 18:59 19:11 19:34 19:45 20:08 20:20 20:43 20:56 21:19 21:31 21:50`)
const BLUE_MILE2 = [...BLUE_MARINA.slice(0, -1), t('21:42')]
const BLUE = [
  ...BLUE_MARINA.map((m) => svc(MON_SAT, 'Mile 2', ['Marina'], [m])),
  ...BLUE_MILE2.map((m) => svc(MON_SAT, 'Marina', ['Mile 2'], [m])),
]

// Lagos – Ibadan (NRC): Ebute Metta ↔ Moniya
const LI_ALL = ['Ebute Metta', 'Agege', 'Agbado', 'Kajola', 'Papalanto', 'Abeokuta', 'Olodo', 'Omi-Adio', 'Moniya']
const IL_ALL = [...LI_ALL].reverse()
const LI_FAST = ['Ebute Metta', 'Agege', 'Abeokuta', 'Omi-Adio', 'Moniya']
const IL_FAST = [...LI_FAST].reverse()
const SUN_THU = [0, 1, 2, 3, 4]
const FRI_SAT = [5, 6]
const LAGOS_IBADAN = [
  svc(SUN_THU, 'Moniya', LI_ALL, list('08:00 08:24 08:39 09:00 09:10 09:36 09:58 10:15 10:33')),
  svc(SUN_THU, 'Ebute Metta', IL_ALL, list('08:00 08:20 08:38 09:02 09:25 09:36 09:57 10:12 10:33')),
  svc(SUN_THU, 'Moniya', LI_ALL, list('16:00 16:24 16:39 17:00 17:10 17:36 17:58 18:15 18:33')),
  svc(SUN_THU, 'Ebute Metta', IL_ALL, list('16:00 16:20 16:38 17:02 17:25 17:36 17:57 18:12 18:33')),
  svc(FRI_SAT, 'Moniya', LI_ALL, list('07:45 08:09 08:24 08:45 08:55 09:21 09:43 10:00 10:18')),
  svc(FRI_SAT, 'Ebute Metta', IL_ALL, list('08:00 08:20 08:38 09:02 09:25 09:36 09:57 10:12 10:33')),
  svc(FRI_SAT, 'Ebute Metta', IL_FAST, list('10:50 11:10 11:49 12:50 13:11')),
  svc(FRI_SAT, 'Moniya', LI_FAST, list('13:40 14:04 15:07 15:43 16:01')),
  svc(FRI_SAT, 'Moniya', LI_ALL, list('16:00 16:24 16:39 17:00 17:10 17:36 17:58 18:15 18:33')),
  svc(FRI_SAT, 'Ebute Metta', IL_ALL, list('16:30 16:50 17:08 17:32 17:55 18:06 18:27 18:42 19:03')),
]

// Abuja – Kaduna (NRC): Idu ↔ Rigasa, stopping at Kubwa. No trains on Wednesday.
const AKTS = [
  svc([2, 4], 'Rigasa', ['Idu'], [t('08:45')]),
  svc([2, 4], 'Idu', ['Rigasa'], [t('14:30')]),
  ...[t('07:45'), t('15:15')].map((m) => svc([5, 0], 'Rigasa', ['Idu'], [m])),
  svc([5, 0], 'Idu', ['Rigasa'], [t('11:30')]),
  ...[t('07:15'), t('15:00')].map((m) => svc([6, 1], 'Idu', ['Rigasa'], [m])),
  svc([6, 1], 'Rigasa', ['Idu'], [t('11:00')]),
]

const LINES = {
  red: { name: 'Red Line', color: '#BA1A1A', route: 'Oyingbo – Agbado', ends: ['Oyingbo', 'Agbado'], services: RED },
  blue: { name: 'Blue Line', color: '#0061A4', route: 'Marina – Mile 2', ends: ['Marina', 'Mile 2'], services: BLUE },
  'lagos-ibadan': { name: 'Lagos – Ibadan', color: '#1E7B4F', route: 'Ebute Metta – Moniya', ends: ['Ebute Metta', 'Moniya'], services: LAGOS_IBADAN,
    stops: LI_ALL, book: 'https://nrc.gsds.ng/' },
  'abuja-kaduna': { name: 'Abuja – Kaduna', color: '#9A6300', route: 'Idu – Kubwa – Rigasa', ends: ['Idu', 'Rigasa'], services: AKTS,
    stops: ['Idu', 'Kubwa', 'Rigasa'], book: 'https://nrc.tps.ng/' },
  // Suspended by NRC on 12 Dec 2026 after a derailment near Ekehen; times return when service does.
  'warri-itakpe': { name: 'Warri – Itakpe', color: '#5B3E96', route: 'Ujevwu – Itakpe', ends: ['Ujevwu', 'Itakpe'], services: [], paused: true },
}

export const RAIL_LINES = LINES

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// Lagos is UTC+1 all year.
function lagosClock(now) {
  const d = new Date(now + 60 * 60 * 1000)
  return { day: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() }
}

export function fmt(min) {
  const h = Math.floor(min / 60) % 24
  const m = String(min % 60).padStart(2, '0')
  return `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`
}

const times = (line, day, station, towards) => line.services
  .filter((s) => s.towards === towards && s.days.includes(day) && station in s.at)
  .map((s) => s.at[station])
  .sort((a, b) => a - b)

// Next two departures, or the first one on the next day with service.
function next(line, now, station, towards) {
  const { day, min } = lagosClock(now)
  const left = times(line, day, station, towards).filter((m) => m >= min).slice(0, 2)
  if (left.length) return { times: left.map(fmt) }
  for (let k = 1; k <= 7; k++) {
    const d = (day + k) % 7
    const first = times(line, d, station, towards)[0]
    if (first !== undefined) return { later: `${k === 1 ? 'Tomorrow' : DAYS[d]} ${fmt(first)}` }
  }
  return null
}

const served = (line, station) => line.services.some((s) => station in s.at)

// Rows for a station's popup: [{ label, times } | { label, later }]
export function stationTimes(key, station, now) {
  const line = LINES[key]
  if (!line) return []
  if (line.paused) return [{ label: 'Trains', later: 'Paused' }]
  if (key === 'blue' && !served(line, station)) return blueMiddle(now)
  // Stops without their own published times (Kubwa): show departures from each end.
  if (!served(line, station)) {
    return line.ends.map((end) => {
      const other = line.ends.find((e) => e !== end)
      return { label: `From ${end}`, ...next(line, now, end, other) }
    })
  }
  return line.ends
    .filter((end) => end !== station)
    .map((end) => ({ label: `To ${end}`, ...next(line, now, station, end) }))
    .filter((row) => row.times || row.later)
}

// Blue Line middle stops: how often trains come.
function blueMiddle(now) {
  const { day, min } = lagosClock(now)
  const open = day !== 0 && min >= BLUE_MARINA[0] && min <= BLUE_MARINA.at(-1) + 18
  if (!open) {
    const early = day !== 0 && min < BLUE_MARINA[0]
    return [{ label: 'Trains', later: early ? 'From 6:00 AM' : day === 6 || day === 0 ? 'Mon 6:00 AM' : 'Tomorrow 6:00 AM' }]
  }
  const upcoming = BLUE_MARINA.filter((m) => m >= min).slice(0, 2)
  const gap = upcoming.length === 2 ? upcoming[1] - upcoming[0] : 12
  return [{ label: 'Trains', times: [`Every ${gap} min`, 'Till 9:50 PM'] }]
}

// ---- Booking (NRC). Fares from nrc.gov.ng/fares, December 2026: [adult, minor]; no minor fare published → adult.
// Lagos – Ibadan is priced by segment (Lagos, Abeokuta, Ibadan); stops between are charged by the segment they sit in.
export const CLASSES = [['regular', 'Standard'], ['business', 'Business'], ['first', 'First']]
const LI_ZONE = { 'Ebute Metta': 'L', Agege: 'L', Agbado: 'L', Kajola: 'L', Papalanto: 'L', Abeokuta: 'A', Olodo: 'I', 'Omi-Adio': 'I', Moniya: 'I' }
const LI_FARES = {
  LA: { first: [9000], business: [4500], regular: [3000, 2000] },
  AI: { first: [6000], business: [3000], regular: [2000, 1000] },
  LI: { first: [13000], business: [6500], regular: [3600, 3000] },
}
const AK_FARES = { first: [9000], business: [6500], regular: [3600, 3000] }

// Yuletide: half price on Standard class, 17 Dec 2026 – 18 Jan 2027 (NRC).
const OFFER = { from: '2026-12-17', to: '2027-01-18', cls: 'regular', off: 0.5 }
export const offerOn = (date, cls) => cls === OFFER.cls && date >= OFFER.from && date <= OFFER.to

// Price per adult and per child, or null when no fare is published for this pair.
export function fare(key, from, to, cls, date) {
  let row
  if (key === 'abuja-kaduna') row = AK_FARES[cls]
  else if (key === 'lagos-ibadan') {
    const pair = [LI_ZONE[from], LI_ZONE[to]].sort((a, b) => 'LAI'.indexOf(a) - 'LAI'.indexOf(b)).join('')
    row = LI_FARES[pair]?.[cls]
  }
  if (!row) return null
  const k = offerOn(date, cls) ? 1 - OFFER.off : 1
  return { adult: row[0] * k, child: (row[1] ?? row[0]) * k }
}

// Stations you can travel to from here (a published fare must exist).
export function destinations(key, from) {
  const line = LINES[key]
  return line.stops.filter((s) => s !== from && fare(key, from, s, 'regular', '') !== null)
}

// Trains on a date (YYYY-MM-DD) from one station to another: [{ dep, arr, note }].
export function trainsOn(key, from, to, date) {
  const line = LINES[key]
  const day = new Date(`${date}T12:00:00Z`).getUTCDay()
  const forward = line.stops.indexOf(to) > line.stops.indexOf(from)
  const towards = forward ? line.ends[1] : line.ends[0]
  const origin = forward ? line.ends[0] : line.ends[1]
  return line.services
    .filter((s) => s.towards === towards && s.days.includes(day))
    .map((s) => {
      if (from in s.at) return (to in s.at || !served(line, to)) ? { dep: s.at[from], arr: s.at[to] } : null
      // stop without its own times (Kubwa): the train's time from the end it starts at
      if (!served(line, from) && origin in s.at) return { dep: s.at[origin], note: `Leaves ${origin}` }
      return null
    })
    .filter(Boolean)
    .sort((a, b) => a.dep - b.dep)
}
