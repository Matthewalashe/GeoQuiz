// Lagos rail timetables (LAMATA, December 2026) and next-train lookups for the map.
// Times are minutes after midnight, Lagos time. No trains on Sunday.

const t = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m }
const list = (s) => s.trim().split(/\s+/).map(t)

// Red Line: Oyingbo ↔ Agbado. Offsets are minutes after the first station's departure.
const RED_NORTH = ['Oyingbo', 'Yaba', 'Mushin', 'Oshodi', 'Ikeja', 'Agege', 'Iju', 'Agbado']
const RED_SOUTH = [...RED_NORTH].reverse()
const N_STD = [0, 9, 14, 21, 29, 36, 45, 50]
const N_EXPRESS = [0, 7, 10, 15, 21, 28, 35, 40]
const S_STD = [0, 7, 16, 23, 32, 38, 44, 50]

const runs = (starts, offsets) => starts.map((s) => offsets.map((o) => s + o))

const RED = {
  name: 'Red Line',
  ends: ['Oyingbo', 'Agbado'],
  weekday: {
    Agbado: { stops: RED_NORTH, trains: [...runs([t('05:20')], N_EXPRESS), ...runs(list('06:00 08:10 09:45 15:20 17:20 18:40'), N_STD)] },
    Oyingbo: { stops: RED_SOUTH, trains: runs(list('06:15 07:10 09:10 10:50 16:40 18:50 19:50'), S_STD) },
  },
  saturday: {
    Agbado: { stops: RED_NORTH, trains: runs(list('09:30 11:00 16:30 18:00'), N_STD) },
    Oyingbo: { stops: RED_SOUTH, trains: runs(list('09:30 11:00 16:30 18:00'), S_STD) },
  },
}

// Blue Line: Marina ↔ Mile 2, same timetable Monday to Saturday. Departures from each end.
const BLUE_FROM_MARINA = list(`06:00 06:23 06:34 06:57 07:09 07:32 07:44 08:07 08:19 08:42 08:54 09:17 09:30
  09:58 10:26 10:54 11:22 11:50 12:18 12:46 13:14 13:42 14:10 14:38 15:06 15:30 15:41 16:04 16:16 16:39 16:51
  17:14 17:26 17:49 18:01 18:24 18:36 18:59 19:11 19:34 19:45 20:08 20:20 20:43 20:56 21:19 21:31 21:50`)
const BLUE_FROM_MILE2 = list(`06:00 06:23 06:34 06:57 07:09 07:32 07:44 08:07 08:19 08:42 08:54 09:17 09:30
  09:58 10:26 10:54 11:22 11:50 12:18 12:46 13:14 13:42 14:10 14:38 15:06 15:30 15:41 16:04 16:16 16:39 16:51
  17:14 17:26 17:49 18:01 18:24 18:36 18:59 19:11 19:34 19:45 20:08 20:20 20:43 20:56 21:19 21:31 21:42`)
const BLUE_STOPS = ['Marina', 'National Theatre', 'Iganmu', 'Alaba', 'Mile 2']

export const RAIL_LINES = {
  red: { name: 'Red Line', color: '#BA1A1A', route: 'Oyingbo – Agbado' },
  blue: { name: 'Blue Line', color: '#0061A4', route: 'Marina – Mile 2' },
}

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

// Departure times from one station towards one end, for a day of the week.
function departures(line, day, station, towards) {
  if (day === 0) return []
  if (line === 'blue') {
    if (station === 'Marina' && towards === 'Mile 2') return BLUE_FROM_MARINA
    if (station === 'Mile 2' && towards === 'Marina') return BLUE_FROM_MILE2
    return null // intermediate Blue Line stops: no published per-stop times
  }
  const dir = (day === 6 ? RED.saturday : RED.weekday)[towards]
  const i = dir.stops.indexOf(station)
  if (i < 0 || i === dir.stops.length - 1) return []
  return dir.trains.map((times) => times[i])
}

// Next trains from a station towards an end: { times: ['3:34 PM', …] } or { later: 'Mon 5:27 AM' }.
function nextFrom(line, now, station, towards) {
  const { day, min } = lagosClock(now)
  const today = departures(line, day, station, towards)
  if (today === null) return null
  const left = today.filter((m) => m >= min).slice(0, 2)
  if (left.length) return { times: left.map(fmt) }
  for (let k = 1; k <= 7; k++) {
    const d = (day + k) % 7
    const list = departures(line, d, station, towards)
    if (list && list.length) return { later: `${k === 1 ? 'Tomorrow' : DAYS[d]} ${fmt(list[0])}` }
  }
  return null
}

// Rows for a station's popup.
export function stationTimes(line, station, now) {
  if (line === 'red') {
    return RED.ends
      .filter((end) => end !== station)
      .map((end) => ({ label: `To ${end}`, ...nextFrom('red', now, station, end) }))
  }
  if (station === 'Marina' || station === 'Mile 2') {
    const end = station === 'Marina' ? 'Mile 2' : 'Marina'
    return [{ label: `To ${end}`, ...nextFrom('blue', now, station, end) }]
  }
  // Middle stops: how often trains come, from the Marina timetable.
  const { day, min } = lagosClock(now)
  const open = day !== 0 && min >= BLUE_FROM_MARINA[0] && min <= BLUE_FROM_MARINA.at(-1) + 18
  if (!open) {
    const early = day !== 0 && min < BLUE_FROM_MARINA[0]
    const later = early ? 'From 6:00 AM' : day === 6 || day === 0 ? 'Mon 6:00 AM' : 'Tomorrow 6:00 AM'
    return [{ label: 'Trains', later }]
  }
  const next = BLUE_FROM_MARINA.filter((m) => m >= min).slice(0, 2)
  const gap = next.length === 2 ? next[1] - next[0] : 12
  return [{ label: 'Trains', times: [`Every ${gap} min`, 'Till 9:50 PM'] }]
}

export const RAIL_STOPS = { red: RED_NORTH, blue: BLUE_STOPS }
