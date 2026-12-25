// LagFerry scheduled routes for the map's Ferries layer (December 2026).
// Times are minutes after midnight, Lagos time; days 0 Sunday … 6 Saturday. Boats often leave when full,
// so times are a guide. Route lines live in /data/ferry_routes.geojson (keyed by route id).
// Data: Lagos Ferry Map route and terminal pages (LASWA-supported), read 25 Dec 2026.

import { fmt } from '../lib/rail'

const t = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m }
const every = (from, to, gap) => { const out = []; for (let m = t(from); m <= t(to); m += gap) out.push(m); return out }
const at = (...s) => s.map(t)
const MON_FRI = [1, 2, 3, 4, 5]
const MON_SAT = [1, 2, 3, 4, 5, 6]

export const FERRY_TERMINALS = {
  ikorodu: { name: 'Ikorodu (Ipakodo)', lat: 6.601832, lng: 3.4862304 },
  ibeshe: { name: 'Ibeshe', lat: 6.5523891, lng: 3.4728735 },
  ijede: { name: 'Ijede', lat: 6.5632172, lng: 3.5890471 },
  badore: { name: 'Badore', lat: 6.5121945, lng: 3.6152349 },
  addax: { name: 'Addax, Victoria Island', lat: 6.4367026, lng: 3.4419826 },
  falomo: { name: 'Five Cowries, Falomo', lat: 6.4420952, lng: 3.4271800 },
  marina: { name: 'Marina (CMS)', lat: 6.4492081, lng: 3.3897131 },
  ebuteero: { name: 'Ebute Ero', lat: 6.462741, lng: 3.3824812 },
  flourmills: { name: 'Flour Mills, Apapa', lat: 6.4477052, lng: 3.3749219 },
  liverpool: { name: 'Liverpool, Apapa', lat: 6.4390793, lng: 3.3592365 },
  ojo: { name: 'Ebute Ojo', lat: 6.453045, lng: 3.2055781 },
}

// stops: in order from the first end. runs: departures from an end, heading to the other.
export const FERRY_ROUTES = [
  { id: 'ikorodu-falomo', stops: ['ikorodu', 'addax', 'falomo'], mins: 30, fare: 2200,
    runs: [{ from: 'ikorodu', days: MON_FRI, times: every('06:30', '10:00', 30) }, { from: 'falomo', days: MON_FRI, times: every('16:30', '18:30', 20) }] },
  { id: 'ikorodu-liverpool', stops: ['ikorodu', 'liverpool'], mins: 40, fare: 2500,
    runs: [{ from: 'ikorodu', days: MON_FRI, times: at('07:00') }, { from: 'liverpool', days: MON_FRI, times: at('17:30') }] },
  { id: 'ikorodu-flourmills', stops: ['ikorodu', 'ebuteero', 'marina', 'flourmills'], mins: 45, fare: 4000, oneWay: true,
    runs: [{ from: 'ikorodu', days: MON_FRI, times: every('06:30', '10:00', 30) }] },
  { id: 'badore-liverpool', stops: ['badore', 'addax', 'falomo', 'marina', 'liverpool'], mins: 57, fare: 3000,
    runs: [{ from: 'badore', days: MON_SAT, times: at('07:00') }, { from: 'liverpool', days: MON_SAT, times: at('17:00') }] },
  { id: 'ibeshe-falomo', stops: ['ibeshe', 'addax', 'falomo'], mins: 30, fare: 2200,
    runs: [{ from: 'ibeshe', days: MON_SAT, times: every('06:30', '07:30', 30) }, { from: 'falomo', days: MON_SAT, times: every('17:00', '18:00', 30) }] },
  { id: 'ijede-falomo', stops: ['ijede', 'addax', 'falomo'], mins: 30, fare: 3000,
    runs: [{ from: 'ijede', days: MON_SAT, times: at('07:00') }, { from: 'falomo', days: MON_SAT, times: at('17:30') }] },
  { id: 'ojo-marina', stops: ['ojo', 'liverpool', 'marina'], mins: 50, fare: 1500, fareBack: 1200,
    runs: [
      { from: 'ojo', days: MON_FRI, times: at('07:30') }, { from: 'marina', days: MON_FRI, times: at('17:00') },
      { from: 'ojo', days: [6], times: every('06:30', '20:00', 120) }, { from: 'marina', days: [6], times: every('06:30', '20:00', 120) },
    ] },
]

export const FERRY_COLOR = '#0078D4'
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const naira = (n) => `₦${n.toLocaleString('en-NG')}`

function lagosClock(now) {
  const d = new Date(now + 60 * 60 * 1000)
  return { day: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() }
}

const dayTimes = (route, from, day) => route.runs.filter((r) => r.from === from && r.days.includes(day)).flatMap((r) => r.times).sort((a, b) => a - b)

function nextBoats(route, from, now) {
  const { day, min } = lagosClock(now)
  const left = dayTimes(route, from, day).filter((m) => m >= min).slice(0, 2)
  if (left.length) return left.map(fmt).join(' · ')
  for (let k = 1; k <= 7; k++) {
    const d = (day + k) % 7
    const first = dayTimes(route, from, d)[0]
    if (first !== undefined) return `${k === 1 ? 'Tomorrow' : DAYS[d]} ${fmt(first)}`
  }
  return ''
}

const end = (route, key) => FERRY_TERMINALS[key].name.split(',')[0].split(' (')[0]

// Popup rows for a terminal: one per route that stops there.
export function terminalRows(key, now) {
  return FERRY_ROUTES.filter((r) => r.stops.includes(key)).flatMap((r) => {
    const first = r.stops[0]
    const last = r.stops.at(-1)
    const ends = r.oneWay ? [first] : [first, last]
    if (ends.includes(key)) {
      const to = key === first ? last : first
      const fare = key === last && r.fareBack ? r.fareBack : r.fare
      return [{ id: `${r.id}-${key}`, label: `To ${end(r, to)}`, times: nextBoats(r, key, now), fare: naira(fare) }]
    }
    // a stop along the way: show when boats leave each end
    return ends.map((from) => ({ id: `${r.id}-${from}`, label: `${end(r, from)} → ${end(r, from === first ? last : first)}`, times: nextBoats(r, from, now), fare: naira(r.fare) }))
  })
}

export const routeLabel = (id) => {
  const r = FERRY_ROUTES.find((x) => x.id === id)
  if (!r) return 'Ferry'
  return `${end(r, r.stops[0])} – ${end(r, r.stops.at(-1))} · ${r.mins} min · ${naira(r.fare)}`
}
