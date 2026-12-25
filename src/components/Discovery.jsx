import { addressState } from '../lib/states.js'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, Marker, Tooltip, Popup } from 'react-leaflet'
import L from 'leaflet'
import {
  MyLocationRegular, NavigationRegular, CheckmarkCircleFilled, LocationRegular, StarFilled, MapRegular, GridRegular,
  FoodRegular, CameraRegular, MoviesAndTvRegular, DrinkMargaritaRegular, BedRegular, ShoppingBagRegular, AppsRegular,
  BuildingRegular, CalendarRegular, VehicleShipRegular, VehicleBusRegular, VehicleSubwayRegular,
} from '@fluentui/react-icons'
import { loadPlaces, haversineKm } from '../lib/places.js'
import { supabase } from '../lib/supabase.js'
import { eventStatus, isLearning } from '../lib/events.js'
import { FERRY_TERMINALS } from '../data/ferries.js'
import TransitLayers from './TransitLayers.jsx'
import { areaPoint, areaName } from '../lib/areas.js'
import { saveCheckIn, hasCheckedIn } from '../engine/exploration.js'
import { addXP } from '../engine/xp.js'
import { img } from '../lib/imageOptimizer.js'
import { trackFeature } from '../lib/analytics.js'
import { toast } from '../lib/share.js'
import { EmptyState } from './ui/index.jsx'
import PlaceTile from './PlaceTile.jsx'
import './discovery.css'

const CHECK_IN_M = 200 // you must be this close to check in
const NEAR_KM = 5
const KINDS = [
  { id: 'all', label: 'All', icon: <AppsRegular /> }, { id: 'food', label: 'Food & drink', icon: <FoodRegular /> },
  { id: 'see', label: 'Things to do', icon: <CameraRegular /> }, { id: 'fun', label: 'Fun & relax', icon: <MoviesAndTvRegular /> },
  { id: 'night', label: 'Nightlife', icon: <DrinkMargaritaRegular /> }, { id: 'stay', label: 'Stay', icon: <BedRegular /> },
  { id: 'shop', label: 'Shopping', icon: <ShoppingBagRegular /> },
]
// what the map can show, each on or off
const LAYERS = [
  { id: 'places', label: 'Places', icon: <BuildingRegular /> }, { id: 'events', label: 'Events', icon: <CalendarRegular /> },
  { id: 'ferries', label: 'Ferries', icon: <VehicleShipRegular /> }, { id: 'brt', label: 'BRT', icon: <VehicleBusRegular /> },
  { id: 'rail', label: 'Rail', icon: <VehicleSubwayRegular /> },
]
const dayLabel = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }) : '')
const fmt = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`)
const directions = (l) => (Number.isFinite(l.lat) && Number.isFinite(l.lng)
  ? `https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}`
  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([l.name, l.address || l.area, addressState(l)].filter(Boolean).join(', '))}`)

/** One place: photo, what and where, how far, directions, and check in when you're there. */
function Place({ l, onCheckIn, checked }) {
  const exact = Number.isFinite(l.lat) && Number.isFinite(l.lng)
  const canCheck = exact && l.dist != null && l.dist * 1000 <= CHECK_IN_M
  return (
    <article className="dsc-card">
      <Link to={l.path} className="dsc-img" aria-label={l.name}>
        <PlaceTile category={l.category} label={l.subcategory || l.category} />
        {l.photos?.[0] && <img src={img(l.photos[0], 560)} alt="" loading="lazy" decoding="async" />}
        {l.dist != null && <span className="dsc-dist">{l.rough ? (l.dist < 1.5 ? 'Nearby' : `~${Math.round(l.dist)} km`) : fmt(l.dist)}</span>}
      </Link>
      <div className="dsc-body">
        <Link to={l.path} className="dsc-name">{l.name}</Link>
        <p className="dsc-meta">
          <span>{[l.subcategory || l.category, l.area].filter(Boolean).join(' · ')}</span>
          {l.rating > 0 && <span className="dsc-rating"><StarFilled /> {l.rating.toFixed(1)}</span>}
        </p>
        <div className="dsc-actions">
          <a className="dsc-btn" href={directions(l)} target="_blank" rel="noopener noreferrer" onClick={() => trackFeature('discovery.directions')}><NavigationRegular /> Directions</a>
          {checked
            ? <span className="dsc-btn dsc-btn--done"><CheckmarkCircleFilled /> Checked in</span>
            : <button type="button" className={`dsc-btn ${canCheck ? 'dsc-btn--go' : ''}`} onClick={() => onCheckIn(l, canCheck)}>
                <LocationRegular /> {canCheck ? 'Check in · +50 XP' : 'Check in'}
              </button>}
        </div>
      </div>
    </article>
  )
}

// an event that's on now: a gold point with a ring that ripples out (flat colour, no blur)
const LIVE_PIN = L.divIcon({ className: 'dsc-live', html: '<span class="dsc-live-ring"></span><span class="dsc-live-dot"></span>', iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -10] })

/**
 * Discovery, the Map tab of Explore: what's around you, on a map with places, events, ferries,
 * BRT and rail, or as a list with directions and a check-in (+50 XP) when you visit.
 */
export default function Discovery({ embedded = false }) {
  const [places, setPlaces] = useState(null)
  const [error, setError] = useState(null)
  const [me, setMe] = useState(null)
  const [locating, setLocating] = useState(false)
  const [locMsg, setLocMsg] = useState('')
  const [kind, setKind] = useState('all')
  const [view, setView] = useState(embedded ? 'map' : 'list')
  const [layers, setLayers] = useState({ places: true, events: true, ferries: false, brt: false, rail: false })
  const [events, setEvents] = useState([])
  const [checked, setChecked] = useState(() => new Set())

  useEffect(() => {
    let live = true
    loadPlaces().then((l) => live && setPlaces(l)).catch((e) => { if (live) { setPlaces([]); setError(e.message || 'Couldn’t load places.') } })
    return () => { live = false }
  }, [])

  // upcoming events with a pin, for the Events layer
  useEffect(() => {
    if (!supabase) return undefined
    let live = true
    supabase.from('events').select('id,title,slug,venue_name,start_date,end_date,start_time,end_time,lat,lng')
      .eq('visibility', 'public').eq('status', 'published').not('lat', 'is', null).order('start_date').limit(100)
      .then(({ data }) => {
        if (!live) return
        const now = Date.now()
        setEvents((data || []).filter((e) => Number.isFinite(+e.lat) && Number.isFinite(+e.lng) && !isLearning(e) && !eventStatus(e, now).ended)
          .map((e) => { const st = eventStatus(e, now); return { ...e, on: st.live || st.ongoing } }))
      }, () => {})
    return () => { live = false }
  }, [])
  const toggleLayer = (id) => { setLayers((l) => ({ ...l, [id]: !l[id] })); trackFeature('map.layer', { layer: id }) }

  function locate() {
    if (!navigator.geolocation) { setLocMsg('This browser can’t share your location.'); return }
    setLocating(true); setLocMsg('')
    navigator.geolocation.getCurrentPosition(
      (p) => { setMe({ lat: p.coords.latitude, lng: p.coords.longitude }); setLocating(false); trackFeature('discovery.located') },
      (e) => { setLocating(false); setLocMsg(e.code === 1 ? 'Location is blocked. Allow it in your browser settings to see what’s around you.' : 'We couldn’t find you. Try again.') },
      { enableHighAccuracy: true, timeout: 12000 },
    )
  }
  // if location was already allowed, find them straight away
  useEffect(() => {
    let live = true
    navigator.permissions?.query({ name: 'geolocation' }).then((s) => { if (live && s.state === 'granted') locate() }, () => {})
    return () => { live = false }
  }, [])

  const { list, hood, wide } = useMemo(() => {
    const all = (places || []).filter((l) => !l.isBusiness || l.photos?.length) // places you can picture
    const byKind = kind === 'all' ? all : all.filter((l) => l.groups.includes(kind))
    if (!me) {
      // no location yet: the best-rated places with a photo
      return { list: [...byKind].filter((l) => l.photos?.length).sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 24), hood: null, wide: false }
    }
    const withDist = byKind.map((l) => {
      const exact = Number.isFinite(l.lat) && Number.isFinite(l.lng)
      const pt = exact ? [l.lat, l.lng] : areaPoint(l)
      return { ...l, rough: !exact, dist: pt ? haversineKm(me.lat, me.lng, pt[0], pt[1]) : null }
    }).filter((l) => l.dist != null).sort((a, b) => a.dist - b.dist)
    // places you can picture come first, each group nearest first
    const pictured = (arr) => [...arr.filter((l) => l.photos?.length), ...arr.filter((l) => !l.photos?.length)]
    const near = withDist.filter((l) => l.dist <= NEAR_KM)
    const counts = {}
    for (const l of withDist.slice(0, 8)) { const a = areaName(l.area); if (a) counts[a] = (counts[a] || 0) + 1 }
    return {
      list: pictured(near.length >= 6 ? near : withDist.slice(0, 40)).slice(0, 40),
      hood: withDist[0]?.dist <= 10 ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] : null,
      wide: near.length < 6,
    }
  }, [places, kind, me])

  function checkIn(l, ok) {
    if (!me) { locate(); toast('Turn on your location to check in.'); return }
    if (!ok) {
      toast(l.rough || !Number.isFinite(l.lat) ? 'Check-ins work at places with a map pin. Open the place to see more.' : `Get within ${CHECK_IN_M} m of ${l.name} to check in. You’re ${fmt(l.dist)} away.`)
      return
    }
    if (hasCheckedIn(l.id)) { setChecked((s) => new Set(s).add(l.id)); return }
    saveCheckIn({ id: l.id, name: l.name, area: l.area, category: l.category, lat: l.lat, lng: l.lng })
    addXP('CHECK_IN')
    setChecked((s) => new Set(s).add(l.id))
    trackFeature('discovery.check_in')
    toast(`Checked in at ${l.name}. +50 XP`)
  }
  const isChecked = (id) => checked.has(id) || hasCheckedIn(id)
  // the map shows every pinned place of the chosen kind, not just the list
  const pinned = useMemo(() => (places || []).filter((l) => Number.isFinite(l.lat) && Number.isFinite(l.lng) && (kind === 'all' || l.groups.includes(kind))), [places, kind])

  return (
    <section className={`dsc ${embedded ? 'dsc--embedded' : ''}`}>
      <header className="dsc-top">
        {!embedded && <div>
          <h1>Discovery</h1>
          <p>Places around you. Visit one and check in for +50 XP.</p>
        </div>}
        {/* on the map, finding you is one small button; the list has the full card */}
        {view === 'map' && (
          <button type="button" className={`dsc-near ${me ? 'on' : ''}`} onClick={locate} disabled={locating} aria-pressed={!!me}>
            <MyLocationRegular /><span>{locating ? 'Finding you…' : me ? (hood ? `Around ${hood}` : 'Near you') : 'Near me'}</span>
          </button>
        )}
        <div className="dsc-views" role="group" aria-label="View">
          <button type="button" aria-pressed={view === 'list'} className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}><GridRegular /> List</button>
          <button type="button" aria-pressed={view === 'map'} className={view === 'map' ? 'on' : ''} onClick={() => setView('map')}><MapRegular /> Map</button>
        </div>
      </header>

      {view === 'map' ? (locMsg && <p className="dsc-msg">{locMsg}</p>) : !me ? (
        <div className="dsc-locate">
          <span className="dsc-locate-ic" aria-hidden="true"><MyLocationRegular /></span>
          <span className="dsc-locate-text"><b>See what’s around you</b><small>{locMsg || 'Share your location to find places nearby and check in when you visit.'}</small></span>
          <button type="button" className="ui-btn ui-btn--primary" onClick={locate} disabled={locating}>{locating ? 'Finding you…' : 'Use my location'}</button>
        </div>
      ) : (
        <div className="dsc-here">
          <b>{hood ? `Around ${hood}` : 'Near you'}</b>
          <small>{wide ? 'Not much is pinned this close yet, so these are the nearest places we have.' : `Within ${NEAR_KM} km, nearest first`}</small>
        </div>
      )}

      {view === 'list' && <div className="dsc-chips" role="group" aria-label="What kind of place">
        {KINDS.map((k) => <button key={k.id} type="button" aria-pressed={kind === k.id} className={kind === k.id ? 'on' : ''} onClick={() => setKind(k.id)}>{k.icon}{k.label}</button>)}
      </div>}

      {view === 'map' && (
        <div className="dsc-layers" role="group" aria-label="Show on the map">
          {LAYERS.map((l) => <button key={l.id} type="button" aria-pressed={layers[l.id]} className={layers[l.id] ? 'on' : ''} onClick={() => toggleLayer(l.id)}>{l.icon}{l.label}</button>)}
        </div>
      )}

      {!me && view === 'list' && <h2 className="dsc-h">Top rated in Lagos</h2>}

      {error ? (
        <EmptyState mark title="Couldn’t load places" action={<button className="ui-btn" onClick={() => window.location.reload()}>Try again</button>}>{error}</EmptyState>
      ) : places === null ? (
        <div className="dsc-grid" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <div key={i} className="dsc-card dsc-skel"><div className="dsc-img" /><div className="dsc-body"><i /><i /></div></div>)}</div>
      ) : view === 'map' ? (
        <div className="dsc-map">
          <MapContainer center={me ? [me.lat, me.lng] : [6.52, 3.4]} zoom={me ? 13 : 11} style={{ width: '100%', height: '100%' }} attributionControl={false}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <TransitLayers showBRT={layers.brt} showRail={layers.rail} />
            {layers.ferries && FERRY_TERMINALS.map((f) => (
              <CircleMarker key={f.name} center={[f.lat, f.lng]} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: '#0078D4', fillOpacity: 1 }}>
                <Tooltip direction="top" offset={[0, -6]}><strong>{f.name}</strong><br />{f.desc}</Tooltip>
              </CircleMarker>
            ))}
            {layers.places && pinned.map((l) => (
              <CircleMarker key={`${l.isBusiness ? 'b' : 'p'}-${l.id}`} center={[l.lat, l.lng]} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: '#0F1419', fillOpacity: 1 }}>
                <Popup><Link to={l.path} className="dsc-pop"><b>{l.name}</b><small>{[l.subcategory || l.category, l.area].filter(Boolean).join(' · ')}</small></Link></Popup>
              </CircleMarker>
            ))}
            {layers.events && events.map((e) => {
              const pop = (on) => <Popup><Link to={`/pass/${e.slug}`} className="dsc-pop">{on && <em className="dsc-pop-live">Happening now</em>}<b>{e.title}</b><small>{[on ? null : dayLabel(e.start_date), e.venue_name].filter(Boolean).join(' · ')}</small></Link></Popup>
              // on right now (or part-way through a festival that runs for days): a pin that pulses, drawn above the rest
              return e.on
                ? <Marker key={`e-${e.id}`} position={[+e.lat, +e.lng]} icon={LIVE_PIN} zIndexOffset={1000}>{pop(true)}</Marker>
                : <CircleMarker key={`e-${e.id}`} center={[+e.lat, +e.lng]} radius={8} pathOptions={{ color: '#0F1419', weight: 2, fillColor: '#F5C518', fillOpacity: 1 }}>{pop(false)}</CircleMarker>
            })}
            {me && <CircleMarker center={[me.lat, me.lng]} radius={9} pathOptions={{ color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}><Tooltip direction="top">You are here</Tooltip></CircleMarker>}
          </MapContainer>
        </div>
      ) : list.length === 0 ? (
        <EmptyState icon={<LocationRegular />} title="Nothing here yet" action={<button className="ui-btn" onClick={() => setKind('all')}>Show everything</button>}>No places of this kind near you yet. Try another kind.</EmptyState>
      ) : (
        <div className="dsc-grid">
          {list.map((l) => <Place key={`${l.isBusiness ? 'b' : 'p'}-${l.id}`} l={l} onCheckIn={checkIn} checked={isChecked(l.id)} />)}
        </div>
      )}

      {!embedded && <p className="dsc-foot">Looking for something specific? <Link to="/explore">Search every place on Explore</Link></p>}
    </section>
  )
}
