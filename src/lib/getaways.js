/**
 * Getaways: the festivals, countdowns, seasons and weekly shows that make a place worth a trip at a
 * certain time. Each knows how to work out its own dates every year (so nothing goes stale), and the
 * places it happens at. Known dates for a year (announced by the organisers) override the usual rule.
 * Researched from organisers, state bodies and the press; see the sources on each place.
 *
 * kind: 'festival' and 'countdown' have dates; 'season' is the best months to go; 'weekly' repeats on
 * set weekdays; 'occasional' has no fixed date.
 */
import { addDays, nth, ISLAMIC, dayStart } from './dates.js'

const D = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }

export const GETAWAYS = [
  {
    id: 'osun-osogbo', title: 'Osun-Osogbo Festival', kind: 'festival', places: ['osn-osun-grove'], where: 'Osogbo, Osun',
    photo: '/images/places/osn-osun-grove.jpg',
    note: 'Twelve days of rites in the sacred grove, ending with the Arugba’s procession to the Osun River on the final Friday. The Ataoja and the priests set the dates each year.',
    rule: (y) => { const fin = nth(y, 7, 5, 1); return { date: addDays(fin, -11), end: fin } },
    known: { 2026: ['2026-07-27', '2026-08-07'] },
  },
  {
    id: 'world-sango', title: 'World Sango Festival', kind: 'festival', places: ['oyo-alaafin-palace'], where: 'Oyo',
    photo: '/images/places/oyo-alaafin-palace.jpg',
    note: 'About ten days in mid-August at the Alaafin’s palace, in honour of Sango, the god of thunder, with drummers, dancers and devotees from Nigeria and abroad.',
    rule: (y) => ({ date: new Date(y, 7, 8), end: new Date(y, 7, 17) }),
  },
  {
    id: 'lisabi', title: 'Lisabi Festival', kind: 'festival', places: ['ogn-ake-palace', 'ogn-olumo-rock'], where: 'Abeokuta, Ogun',
    photo: '/images/places/ogn-ake-palace.jpg',
    note: 'A week of Egba culture in honour of Lisabi, the warrior who freed the Egba, ending with a grand finale at the Ake palace.',
    rule: (y) => { const end = nth(y, 2, 0, -1); return { date: addDays(end, -6), end } },
    known: { 2026: ['2026-03-23', '2026-03-29'] },
  },
  {
    id: 'okebadan', title: 'Oke’Badan Festival', kind: 'festival', places: [], where: 'Ibadan, Oyo',
    photo: '/images/places/oyo-mapo-hall.jpg',
    note: 'Ibadan’s festival for Oke’Badan, the hill that sheltered the city’s founders: songs, banter and processions through the old town, usually on a Thursday in March.',
    rule: (y) => ({ date: nth(y, 2, 4, 3) }),
  },
  {
    id: 'ojude-oba', title: 'Ojude Oba Festival', kind: 'festival', places: ['ogn-ojude-oba'], where: 'Ijebu-Ode, Ogun',
    photo: '/images/places/ogn-ojude-oba.jpg',
    note: 'Horse parades and families in matching aso-oke honouring the Awujale, on the third day after Eid al-Adha.',
    rule: (y) => (ISLAMIC[y] ? { date: addDays(new Date(y, ...ISLAMIC[y].adha), 2) } : null),
  },
  {
    id: 'nwonyo', title: 'Nwonyo Fishing Festival', kind: 'festival', places: ['tar-nwonyo'], where: 'Ibi, Taraba',
    photo: '/images/places/tar-nwonyo.jpg',
    note: 'Hundreds of fishermen race on Nwonyo Lake to land the biggest catch, with music and dancing on the shore. Usually two days in April.',
    rule: (y) => { const d = nth(y, 3, 5, 3); return { date: d, end: addDays(d, 1) } },
    known: { 2026: ['2026-04-17', '2026-04-18'] },
  },
  {
    id: 'felabration', title: 'Felabration', kind: 'festival', places: ['new-afrika-shrine', 'kalakuta-museum'], where: 'New Afrika Shrine, Ikeja',
    photo: '/images/places/getaway-felabration-p1.jpg',
    note: 'A week of concerts, debates and art for Fela’s birthday on 15 October, ending in an all-night show at the Shrine.',
    rule: (y) => ({ date: new Date(y, 9, 12), end: new Date(y, 9, 18) }),
  },
  {
    id: 'calabar-carnival', title: 'Calabar Carnival', kind: 'festival', places: [], where: 'Calabar, Cross River',
    photo: '/images/places/getaway-calabar-carnival-p1.jpg',
    note: 'Africa’s biggest street party: concerts, costume bands and the Parade of the Bands, usually on 28 December.',
    rule: (y) => ({ date: new Date(y, 11, 26), end: new Date(y, 11, 30) }),
  },
  {
    id: 'lagos-countdown', title: 'Lagos New Year Countdown', kind: 'countdown', places: ['lag-tbs'], where: 'Lagos',
    photo: '/images/places/lag-tbs-p5.jpg',
    note: 'Lagos State’s free New Year’s Eve concert and fireworks. It was held at Tafawa Balewa Square in 2024; the venue is set each year.',
    rule: (y) => ({ date: new Date(y, 11, 31) }),
  },
  {
    id: 'new-yam-tiv', title: 'New Yam season in Benue', kind: 'season', places: ['ben-zaki-biam', 'ben-river-benue'], where: 'Benue',
    photo: '/images/places/ben-river-benue.jpg',
    note: 'The Tiv celebrate the new yam harvest between August and October, with dances, feasts and markets full of fresh yams.',
    rule: (y) => ({ date: new Date(y, 7, 1), end: new Date(y, 9, 31) }),
  },
  {
    id: 'kainji-season', title: 'Wildlife season at Kainji', kind: 'season', places: ['ngr-kainji-park'], where: 'Kainji Lake National Park, Niger',
    photo: '/images/places/ngr-kainji-park.jpg',
    note: 'From December to April the small water holes dry up and the animals gather along the Oli River: the best time to see them.',
    rule: (y) => ({ date: new Date(y, 11, 1), end: new Date(y + 1, 3, 30) }),
  },
  {
    id: 'gashaka-season', title: 'Best time for Gashaka-Gumti', kind: 'season', places: ['tar-gashaka-gumti', 'tar-chappal-waddi'], where: 'Taraba',
    photo: '/images/places/tar-gashaka-gumti.jpg',
    note: 'The National Park Service recommends December to June, when roads are passable and walking is easier.',
    rule: (y) => ({ date: new Date(y, 11, 1), end: new Date(y + 1, 5, 30) }),
  },
  {
    id: 'argungu', title: 'Argungu Fishing Festival', kind: 'festival', places: ['keb-argungu'], where: 'Argungu, Kebbi',
    photo: '/images/places/keb-argungu.jpg',
    note: 'Four days of fishing, durbars and camel parades, ending with thousands of fishermen racing into the river for the biggest catch. Kebbi State sets the dates each year.',
    rule: (y) => { const d = nth(y, 1, 3, 2); return { date: d, end: addDays(d, 3) } },
    known: { 2026: ['2026-02-11', '2026-02-14'] },
  },
  {
    id: 'igue', title: 'Igue Festival', kind: 'festival', places: ['edo-oba-palace'], where: 'Benin City, Edo',
    photo: '/images/places/edo-oba-palace.jpg',
    note: 'The Oba of Benin’s festival of thanksgiving and blessing for his people and the land, with royal dances and court rites. Usually held in the second half of December.',
    rule: (y) => ({ date: new Date(y, 11, 15), end: new Date(y, 11, 31) }),
  },
  {
    id: 'shrine-live', title: 'Femi Kuti live at the Shrine', kind: 'weekly', places: ['new-afrika-shrine'], where: 'New Afrika Shrine, Ikeja',
    days: [4, 0], time: 'Thursdays and Sundays, late',
    note: 'Femi Kuti and The Positive Force play most Thursdays and Sundays when they are not touring. Most nights have no entrance fee.',
  },
  {
    id: 'eyo', title: 'Eyo Festival', kind: 'occasional', places: ['lag-tbs'], where: 'Lagos Island',
    photo: '/images/sites/ext_tbs_image_1.jpg',
    note: 'The white-robed Eyo masquerades fill Lagos Island for special occasions rather than every year. The last one was on 27 December 2025, at Tafawa Balewa Square.',
  },
]

/** A getaway's dates in a year: { date, end? } or null. */
export function inYear(g, y) {
  if (g.known?.[y]) { const [a, b] = g.known[y]; return { date: D(a), end: b ? D(b) : undefined } }
  return g.rule ? g.rule(y) : null
}

/** The next time it happens, from a date: { date, end?, on: true if it is on now } or null. */
export function nextOf(g, from = new Date()) {
  const t = dayStart(from)
  if (g.kind === 'weekly') {
    for (let i = 0; i < 7; i++) { const d = addDays(from, i); if (g.days.includes(d.getDay())) return { date: new Date(dayStart(d)), on: i === 0 } }
    return null
  }
  const y = new Date(from).getFullYear()
  for (const yr of [y - 1, y, y + 1, y + 2]) {
    const o = inYear(g, yr)
    if (!o) continue
    const end = dayStart(o.end || o.date)
    if (end >= t) return { ...o, on: dayStart(o.date) <= t }
  }
  return null
}

/** Whole days from today until a date (0 = today). */
export const daysUntil = (d, from = new Date()) => Math.round((dayStart(d) - dayStart(from)) / 864e5)

/** "Today", "Tomorrow", "In 5 days", "In 3 weeks", "In 4 months". */
export function untilLabel(o, from = new Date()) {
  if (!o) return ''
  if (o.on) return o.end ? 'On now' : 'Today'
  const n = daysUntil(o.date, from)
  if (n === 1) return 'Tomorrow'
  if (n < 14) return `In ${n} days`
  if (n < 60) return `In ${Math.round(n / 7)} weeks`
  return `In ${Math.round(n / 30.4)} months`
}

const kept = {} // date writers are slow to make, so each kind is made once
const fmt = (d, o) => (kept[JSON.stringify(o)] ||= new Intl.DateTimeFormat('en-NG', o)).format(new Date(d))
/** "27 Jul to 7 Aug 2026", "31 Dec 2026", "Dec to Apr". */
export function rangeLabel(g, o) {
  if (!o) return ''
  if (g.kind === 'weekly') return g.time || ''
  if (g.kind === 'season') return `${fmt(o.date, { month: 'long' })} to ${fmt(o.end, { month: 'long' })}`
  if (!o.end) return fmt(o.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const sameMonth = o.date.getMonth() === o.end.getMonth()
  return `${fmt(o.date, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} to ${fmt(o.end, { day: 'numeric', month: 'short', year: 'numeric' })}`
}

/** Getaways at a place, soonest first, each with its next dates. */
export function getawaysFor(placeId, from = new Date()) {
  return GETAWAYS.filter((g) => g.places.includes(placeId))
    .map((g) => ({ ...g, next: nextOf(g, from) }))
    .sort((a, b) => (a.next?.date || Infinity) - (b.next?.date || Infinity))
}

/** Every getaway with its next dates, for the Getaways page. */
export function allGetaways(from = new Date()) {
  return GETAWAYS.map((g) => ({ ...g, next: nextOf(g, from) }))
}

/** The dated getaways in a year, for the calendar: { id, date, end, title, kind: 'festival', note, place }. */
export function getawaysInYear(y) {
  return GETAWAYS.filter((g) => g.kind === 'festival' || g.kind === 'countdown')
    .map((g) => { const o = inYear(g, y); return o && { id: `getaway-${y}-${g.id}`, date: o.date, end: o.end, title: g.title, kind: 'festival', note: g.note, place: g.where, getaway: g.id } })
    .filter(Boolean)
}
