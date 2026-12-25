/**
 * "Plan your visit" on a place page: what is around it, so a visitor can tell at a glance whether the
 * trip is easy. Stay and Eat come from Wanda's own listings; Get there from the rail, BRT and ferry
 * data and the main airports; Essentials (hospital, pharmacy, cash, fuel, police) from OpenStreetMap,
 * fetched only when that tab opens. Ends with Plan a getaway here.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BedRegular, FoodRegular, VehicleBusRegular, HeartPulseRegular, ChevronRightRegular, CalendarRegular,
  StarFilled, VehicleSubwayRegular, VehicleShipRegular, AirplaneRegular, PillRegular, MoneyRegular, GasPumpRegular, ShieldRegular,
} from '@fluentui/react-icons'
import { haversineKm } from '../lib/places.js'
import { img } from '../lib/imageOptimizer.js'
import { RAIL_LINES } from '../lib/rail.js'
import { FERRY_TERMINALS } from '../data/ferries.js'
import { trackFeature } from '../lib/analytics.js'
import PlaceTile from './PlaceTile.jsx'
import './plan-visit.css'

// the main passenger airports (terminal coordinates)
const AIRPORTS = [
  ['Murtala Muhammed Airport, Lagos', 6.5774, 3.3212], ['Nnamdi Azikiwe Airport, Abuja', 9.0068, 7.2632],
  ['Port Harcourt Airport', 5.0155, 6.9496], ['Mallam Aminu Kano Airport', 12.0476, 8.5246],
  ['Akanu Ibiam Airport, Enugu', 6.4743, 7.5620], ['Margaret Ekpo Airport, Calabar', 4.9760, 8.3472],
  ['Ibadan Airport', 7.3624, 3.9783], ['Benin Airport', 6.3170, 5.5995], ['Sam Mbakwe Airport, Owerri', 5.4271, 7.2060],
  ['Victor Attah Airport, Uyo', 4.8722, 8.0931], ['Ilorin Airport', 8.4402, 4.4939], ['Kaduna Airport', 10.6960, 7.3201],
  ['Akure Airport', 7.2466, 5.3010], ['Yakubu Gowon Airport, Jos', 9.6398, 8.8691], ['Asaba Airport', 6.2045, 6.6652],
]

const km = (d) => (d < 1 ? `${Math.max(50, Math.round(d * 20) * 50)} m` : `${d < 10 ? d.toFixed(1) : Math.round(d)} km`)
const naira = (n) => `₦${Number(n).toLocaleString('en-NG')}`
const dirs = (lat, lng) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`

let transit = null // rail stations and BRT stops, loaded once
function loadTransit() {
  if (!transit) {
    transit = Promise.all([
      fetch('/data/rail_routes.geojson?v=2026-12-25b').then((r) => r.json()).catch(() => null),
      fetch('/data/brt_stops.geojson').then((r) => r.json()).catch(() => null),
    ]).then(([rail, brt]) => ({
      rail: (rail?.features || []).filter((f) => f.geometry?.type === 'Point').map((f) => ({ name: f.properties.name, line: f.properties.line, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] })),
      brt: (brt?.features || []).map((f) => ({ name: f.properties.Name, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] })),
    }))
  }
  return transit
}

const nearest = (list, lat, lng) => list.map((x) => ({ ...x, d: haversineKm(lat, lng, x.lat, x.lng) })).sort((a, b) => a.d - b.d)[0] || null

const ESSENTIALS = [
  ['health', 'Hospital', /^(hospital|clinic|doctors)$/, <HeartPulseRegular key="h" />],
  ['pharmacy', 'Pharmacy', /^pharmacy$/, <PillRegular key="p" />],
  ['cash', 'ATM or bank', /^(atm|bank)$/, <MoneyRegular key="m" />],
  ['fuel', 'Fuel', /^fuel$/, <GasPumpRegular key="f" />],
  ['police', 'Police', /^police$/, <ShieldRegular key="s" />],
]

const KINDS = { hotel: 'Hotel', guest_house: 'Guest house', motel: 'Motel', hostel: 'Hostel', apartment: 'Apartments', restaurant: 'Restaurant', fast_food: 'Fast food', cafe: 'Café' }

/** What OpenStreetMap knows around a place: essentials, and named stays and places to eat. Cached a week. */
async function loadAround(id, lat, lng) {
  const key = `wanda_around2_${id}`
  try {
    const hit = JSON.parse(localStorage.getItem(key) || 'null')
    if (hit && Date.now() - hit.t < 7 * 864e5) return hit.v
  } catch { /* fetch again */ }
  const q = `[out:json][timeout:20];(nwr(around:6000,${lat},${lng})[amenity~"^(hospital|clinic|doctors|pharmacy|atm|bank|fuel|police)$"];`
    + `nwr(around:8000,${lat},${lng})[tourism~"^(hotel|guest_house|motel|hostel|apartment)$"][name];`
    + `nwr(around:6000,${lat},${lng})[amenity~"^(restaurant|fast_food|cafe)$"][name];);out center 800;`
  // the main server, then a mirror if it's slow or busy
  let json = null
  for (const url of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), 12000)
    try {
      const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: q }), signal: ctl.signal })
      if (res.ok) { json = await res.json(); break }
    } catch { /* try the next */ } finally { clearTimeout(timer) }
  }
  if (!json) throw new Error('busy')
  const pts = (json.elements || []).map((e) => ({
    amenity: e.tags?.amenity || '', tourism: e.tags?.tourism || '', name: e.tags?.name || e.tags?.brand || e.tags?.operator || '',
    lat: e.lat ?? e.center?.lat, lng: e.lon ?? e.center?.lon,
  })).filter((p) => p.lat && p.lng).map((p) => ({ ...p, d: haversineKm(lat, lng, p.lat, p.lng) })).sort((x, y) => x.d - y.d)
  const ess = ESSENTIALS.map(([k, label, re]) => {
    const best = pts.find((p) => re.test(p.amenity) && (p.name || k === 'cash' || k === 'fuel'))
    return best ? { k, label, name: best.name, lat: best.lat, lng: best.lng, d: best.d } : null
  }).filter(Boolean)
  const pick = (test) => pts.filter(test).map((p) => ({ k: 'osm', name: p.name, sub: KINDS[p.tourism || p.amenity] || '', lat: p.lat, lng: p.lng, d: p.d }))
  const v = { ess, stay: pick((p) => p.tourism).slice(0, 30), eat: pick((p) => /^(restaurant|fast_food|cafe)$/.test(p.amenity)).slice(0, 60) }
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v })) } catch { /* fine */ }
  return v
}

export default function PlanVisit({ place, listings, canGetaway }) {
  const lat = +place.lat, lng = +place.lng
  const ref = useRef(null)
  const [tab, setTab] = useState('stay')
  const [moves, setMoves] = useState(null)
  const [osm, setOsm] = useState({ state: 'idle', ess: [], stay: [], eat: [] })
  const [try_, setTry] = useState(0)

  const around = useMemo(() => {
    const near = (cats, max) => listings
      .filter((l) => l.id !== place.id && cats.includes(String(l.category || '').toLowerCase()) && +l.lat && +l.lng)
      .map((l) => ({ ...l, d: haversineKm(lat, lng, +l.lat, +l.lng) }))
      .filter((l) => l.d <= max).sort((a, b) => a.d - b.d)
    return { stay: near(['hotel'], 30), eat: near(['restaurant'], 8) }
  }, [listings, place.id, lat, lng])

  useEffect(() => {
    let live = true
    loadTransit().then((t) => {
      if (!live) return
      const rows = []
      const rail = nearest(t.rail, lat, lng)
      if (rail && rail.d <= 15) rows.push({ ...rail, k: 'rail', icon: <VehicleSubwayRegular />, name: `${rail.name} station`, sub: RAIL_LINES[rail.line]?.name || 'Train' })
      const brt = nearest(t.brt, lat, lng)
      if (brt && brt.d <= 4) rows.push({ ...brt, k: 'brt', icon: <VehicleBusRegular />, name: `${brt.name} BRT`, sub: 'Bus rapid transit' })
      const ferry = nearest(Object.values(FERRY_TERMINALS), lat, lng)
      if (ferry && ferry.d <= 10) rows.push({ ...ferry, k: 'ferry', icon: <VehicleShipRegular />, name: `${ferry.name} jetty`, sub: 'Ferry' })
      const air = nearest(AIRPORTS.map(([name, la, ln]) => ({ name, lat: la, lng: ln })), lat, lng)
      if (air && air.d <= 250) rows.push({ ...air, k: 'air', icon: <AirplaneRegular />, sub: 'Nearest airport' })
      setMoves(rows.sort((a, b) => a.d - b.d))
    })
    return () => { live = false }
  }, [lat, lng])

  // the map data loads once the section comes into view
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    let live = true
    const io = new IntersectionObserver((seen) => {
      if (!seen.some((x) => x.isIntersecting)) return
      io.disconnect()
      setOsm((o) => ({ ...o, state: 'loading' }))
      loadAround(place.id, lat, lng).then((v) => live && setOsm({ state: 'done', ...v }), () => live && setOsm({ state: 'error', ess: [], stay: [], eat: [] }))
    }, { rootMargin: '200px' })
    io.observe(el)
    return () => { live = false; io.disconnect() }
  }, [place.id, lat, lng, try_])

  function open(k) {
    setTab(k)
    trackFeature('place.plan_tab', { id: place.id, tab: k })
  }

  // Wanda's listings first, then what the map knows that Wanda doesn't list yet
  const merge = (mine, map, max) => {
    const names = new Set(mine.map((l) => String(l.name).toLowerCase()))
    return [...mine.slice(0, max), ...map.filter((p) => !names.has(p.name.toLowerCase()))].slice(0, max)
  }
  const stayList = merge(around.stay, osm.stay, 5)
  const eatList = merge(around.eat, osm.eat, 5)
  const count = (mine, map, r) => mine.filter((l) => l.d <= r).length + map.filter((p) => p.d <= r && !mine.some((l) => String(l.name).toLowerCase() === p.name.toLowerCase())).length
  const loadingMap = osm.state === 'idle' || osm.state === 'loading'
  const tileVal = (list, n, r) => (n ? `${n} within ${r} km` : list[0] ? `Nearest ${km(list[0].d)}` : loadingMap ? 'Looking…' : 'None mapped yet')
  const health = osm.ess.find((r) => r.k === 'health')
  const hop = moves?.find((m) => m.k !== 'air') || moves?.[0]
  const tiles = [
    { k: 'stay', icon: <BedRegular />, label: 'Stay', val: tileVal(stayList, count(around.stay, osm.stay, 10), 10) },
    { k: 'eat', icon: <FoodRegular />, label: 'Eat', val: tileVal(eatList, count(around.eat, osm.eat, 5), 5) },
    { k: 'go', icon: <VehicleBusRegular />, label: 'Get there', val: hop ? `${hop.k === 'air' ? 'Airport' : hop.k === 'rail' ? 'Train' : hop.k === 'brt' ? 'BRT' : 'Ferry'} ${km(hop.d)}` : 'By road' },
    { k: 'ess', icon: <HeartPulseRegular />, label: 'Essentials', val: health ? `Hospital ${km(health.d)}` : loadingMap ? 'Looking…' : 'Health, cash, fuel' },
  ]

  const placeRow = (l) => (
    <li key={l.id}>
      <Link to={`/explore/${l.id}`} className="pv-row">
        <span className="pv-thumb"><PlaceTile category={l.category} size="sm" />{l.photos?.[0] && <img src={img(l.photos[0], 160)} alt="" loading="lazy" decoding="async" />}</span>
        <span className="pv-text">
          <b>{l.name}</b>
          <small>
            {km(l.d)}
            {l.rating > 0 && <> · <StarFilled className="pv-star" /> {Number(l.rating).toFixed(1)}</>}
            {l.price_min > 0 && <> · From {naira(l.price_min)}</>}
          </small>
        </span>
        <ChevronRightRegular className="pv-chev" />
      </Link>
    </li>
  )
  const pointRow = (r, icon, i = 0) => (
    <li key={`${r.k}-${i}`}>
      <a href={dirs(r.lat, r.lng)} target="_blank" rel="noopener noreferrer" className="pv-row">
        <span className="pv-thumb pv-thumb--ico">{icon}</span>
        <span className="pv-text"><b>{r.name || r.label}</b><small>{km(r.d)} · {r.sub || r.label}</small></span>
        <ChevronRightRegular className="pv-chev" />
      </a>
    </li>
  )

  return (
    <section className="pv" aria-label="Plan your visit" ref={ref}>
      <h3>Plan your visit</h3>
      <div className="pv-tiles" role="tablist">
        {tiles.map((t) => (
          <button key={t.k} type="button" role="tab" aria-selected={tab === t.k} className={`pv-tile ${tab === t.k ? 'on' : ''}`} onClick={() => open(t.k)}>
            <span className="pv-tile-ico">{t.icon}</span>
            <b>{t.label}</b>
            <small>{t.val}</small>
          </button>
        ))}
      </div>

      <ul className="pv-list" role="tabpanel">
        {tab === 'stay' && (stayList.length ? stayList.map((l, i) => (l.k === 'osm' ? pointRow(l, <BedRegular />, i) : placeRow(l)))
          : <li className="pv-empty">{loadingMap ? 'Finding stays nearby…' : 'No stays mapped nearby yet.'}</li>)}
        {tab === 'eat' && (eatList.length ? eatList.map((l, i) => (l.k === 'osm' ? pointRow(l, <FoodRegular />, i) : placeRow(l)))
          : <li className="pv-empty">{loadingMap ? 'Finding places to eat…' : 'No places to eat mapped nearby yet.'}</li>)}
        {tab === 'go' && (moves == null ? <li className="pv-empty">Loading…</li>
          : moves.length ? moves.map((r, i) => pointRow(r, r.icon, i)) : <li className="pv-empty">By road. Tap Directions for the way.</li>)}
        {tab === 'ess' && (loadingMap ? <li className="pv-empty">Finding what’s nearby…</li>
          : osm.state === 'error' ? <li className="pv-empty"><button type="button" className="pv-retry" onClick={() => setTry((n) => n + 1)}>Try again</button></li>
            : osm.ess.length ? osm.ess.map((r, i) => pointRow(r, ESSENTIALS.find((e) => e[0] === r.k)[3], i))
              : <li className="pv-empty">Nothing mapped within 6 km.</li>)}
      </ul>

      {canGetaway && (
        <Link to={`/getaways/plan?place=${place.id}`} className="pv-cta" onClick={() => trackFeature('trip.cta', { id: place.id })}>
          <span className="pv-cta-ico" aria-hidden="true"><CalendarRegular /></span>
          <span><b>Plan a getaway here</b><small>Stay, travel and costs, split with friends</small></span>
          <ChevronRightRegular />
        </Link>
      )}
    </section>
  )
}
