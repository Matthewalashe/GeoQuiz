import { useState, useMemo, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, Tooltip } from 'react-leaflet'
import {
  SearchRegular, MapRegular, GridRegular, StarFilled, VehicleBusRegular, VehicleSubwayRegular, MyLocationRegular,
  FoodRegular, BedRegular, CameraRegular, DrinkMargaritaRegular, ShoppingBagRegular, BriefcaseRegular, WrenchRegular,
  AppsRegular, CheckmarkCircleFilled, DismissRegular, StoreMicrosoftRegular, SparkleRegular, HeartPulseRegular, CheckmarkStarburstFilled, TagRegular, MoviesAndTvRegular,
} from '@fluentui/react-icons'
import { areaPoint, areaName } from '../lib/areas.js'
import { supabase } from '../lib/supabase.js'
import { parseStringArray } from '../lib/cms.js'
import { img } from '../lib/imageOptimizer.js'
import { trackFeature } from '../lib/analytics.js'
import { isLive, isVerified, isBoosted, dealActive } from '../lib/plans.js'
import { dailyShuffle } from '../lib/daily.js'
import TransitLayers from './TransitLayers.jsx'
import { GROUPS as CATEGORY_GROUPS, groupsOf, groupOfCategory, searchText, matches } from '../lib/categories.js'
import { EmptyState } from './ui/index.jsx'
import PlaceTile from './PlaceTile.jsx'
import './explore.css'

const LAGOS_CENTER = [6.52, 3.4]

// what people look for (see lib/categories.js: a listing can be in several)
const ICONS = {
  food: <FoodRegular />, stay: <BedRegular />, see: <CameraRegular />, night: <DrinkMargaritaRegular />, fun: <MoviesAndTvRegular />, shop: <ShoppingBagRegular />,
  beauty: <SparkleRegular />, health: <HeartPulseRegular />, services: <BriefcaseRegular />, artisans: <WrenchRegular />, brands: <CheckmarkStarburstFilled />,
}
// All, then Brands and the Marketplace up front, then Deals and the rest
const asChip = (g) => ({ id: g.id, label: g.label, icon: ICONS[g.id] })
const GROUPS = [{ id: 'all', label: 'All', icon: <AppsRegular /> }, asChip(CATEGORY_GROUPS.find((g) => g.id === 'brands')), { id: 'deals', label: 'Deals', icon: <TagRegular /> }, ...CATEGORY_GROUPS.filter((g) => g.id !== 'brands').map(asChip)]
// old links used raw categories (?category=attraction)
const initialGroup = (param) => (!param || param === 'all' ? 'all' : GROUPS.some((g) => g.id === param) ? param : groupOfCategory(param))

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
// a place we only know by its area gets a rough distance ("Nearby", "~3 km"), never a false "0 m"
const formatDist = (km, rough) => (rough ? (km < 1.5 ? 'Nearby' : `~${Math.round(km)} km`) : km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`)
// "near me" shows the neighbourhood first, and widens only when there's too little close by
const RADII = [2, 5, 10, 25]
const ENOUGH = 6
const PAGE = 40
const naira = (n) => `₦${Number(n).toLocaleString('en-NG')}`

async function loadPlaces() {
  if (!supabase) throw new Error('Wanda is not connected right now.')
  const [cms, biz] = await Promise.all([
    supabase.from('cms_listings').select('*').eq('status', 'published')
      .order('is_featured', { ascending: false, nullsFirst: false }).order('sort_order', { ascending: true, nullsFirst: false }).order('name'),
    supabase.from('business_listings').select('*').eq('status', 'approved').order('name'), // shops and artisans
  ])
  if (cms.error) throw cms.error
  const places = (cms.data || []).map((d) => ({
    ...d,
    path: `/explore/${d.id}`,
    price_min: d.price_min != null ? parseInt(d.price_min, 10) : null,
    lat: d.lat ? parseFloat(d.lat) : null,
    lng: d.lng ? parseFloat(d.lng) : null,
    rating: d.rating ? parseFloat(d.rating) : null,
    photos: parseStringArray(d.photos),
    tags: parseStringArray(d.tags),
  }))
  const businesses = (biz.data || []).filter(isLive).map((b) => {
    const photos = parseStringArray(b.photos)
    return {
      ...b,
      path: b.verified_brand && b.brand_slug ? `/brand/${b.brand_slug}` : `/business/${b.id}`,
      // artisans show their trade ("Wig maker"), not "handyman"
      subcategory: b.subcategory || (b.trade ? b.trade.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) : b.category),
      price_min: null,
      lat: b.lat ? parseFloat(b.lat) : null,
      lng: b.lng ? parseFloat(b.lng) : null,
      rating: b.rating ? parseFloat(b.rating) : null, // only real ratings are shown
      photos: b.logo_url ? [b.logo_url, ...photos] : photos,
      tags: [],
      isBusiness: true,
    }
  })
  const all = [...places, ...businesses].map((l) => {
    const groups = groupsOf(l)
    return { ...l, groups, search: searchText(l), boosted: isBoosted(l), verified: isVerified(l), deal: dealActive(l) ? l.deal : null }
  })
  // boosted shops first (a fresh order each day, so each gets the top spot), then verified ones,
  // then places with a photo (most imported places have none yet); otherwise the order stays as loaded
  const rank = (l) => (l.boosted ? 0 : l.verified ? 1 : l.photos.length ? 2 : 3)
  const rest = all.filter((l) => !l.boosted).sort((a, b) => rank(a) - rank(b))
  return [...dailyShuffle(all.filter((l) => l.boosted), 'boosts'), ...rest]
}

export default function Explore() {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState(() => initialGroup(params.get('category')))
  const [view, setView] = useState('list')
  const [showBRT, setShowBRT] = useState(true)
  const [showRail, setShowRail] = useState(true)
  const [listings, setListings] = useState(null)
  const [error, setError] = useState(null)
  const [retry, setRetry] = useState(0)
  const [userLoc, setUserLoc] = useState(null)
  const [nearMe, setNearMe] = useState(false)
  const [locating, setLocating] = useState(false)
  const [locError, setLocError] = useState(null)
  const [radius, setRadius] = useState(null) // km chosen by the person; null = the neighbourhood (5 km, wider if needed)
  const [shown, setShown] = useState(PAGE)

  useEffect(() => {
    let live = true
    loadPlaces()
      .then((l) => { if (live) { setListings(l); setError(null) } })
      .catch((e) => { if (live) { setListings([]); setError(e.message || 'Failed to load places.') } })
    return () => { live = false }
  }, [retry])

  function pickGroup(id) {
    setGroup(id); setShown(PAGE)
    trackFeature('explore.filter', { group: id })
    setParams((p) => { const n = new URLSearchParams(p); if (id === 'all') n.delete('category'); else n.set('category', id); return n }, { replace: true })
  }

  function toggleNearMe() {
    setShown(PAGE); setRadius(null)
    if (nearMe) { setNearMe(false); return }
    if (userLoc) { setNearMe(true); return }
    if (!navigator.geolocation) { setLocError('Your browser does not share location.'); return }
    setLocating(true); setLocError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => { setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setNearMe(true); setLocating(false); trackFeature('explore.near_me') },
      (err) => { setLocError(err.code === 1 ? 'Location is blocked. Allow it in your browser settings to sort by distance.' : 'Could not find your location. Try again.'); setLocating(false) },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const { filtered, near } = useMemo(() => {
    let results = listings || []
    if (group === 'deals') results = results.filter((l) => l.deal)
    else if (group !== 'all') results = results.filter((l) => l.groups.includes(group))
    if (search.trim()) results = results.filter((l) => matches(l.search, search, l.groups))
    if (!(nearMe && userLoc)) return { filtered: results, near: null }
    // distance from the exact pin, or the rough centre of the area a shop gave
    const withDist = results.map((l) => {
      const exact = Number.isFinite(l.lat) && Number.isFinite(l.lng)
      const pt = exact ? [l.lat, l.lng] : areaPoint(l)
      return { ...l, dist: pt ? haversineKm(userLoc.lat, userLoc.lng, pt[0], pt[1]) : null, rough: !exact }
    }).filter((l) => l.dist != null).sort((a, b) => a.dist - b.dist)
    const auto = radius == null
    const km = auto ? (RADII.slice(1).find((r) => withDist.filter((l) => l.dist <= r).length >= ENOUGH) ?? RADII[RADII.length - 1]) : radius
    const inside = withDist.filter((l) => l.dist <= km)
    // the neighbourhood is the area most of the closest places are in
    const counts = {}
    for (const l of withDist.slice(0, 8)) { const a = areaName(l.area); if (a) counts[a] = (counts[a] || 0) + 1 }
    const hood = withDist[0]?.dist <= 10 ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] : null
    return { filtered: inside, near: { km, auto, widened: auto && km > 5, hood, total: withDist.length, closest: withDist[0]?.dist ?? null } }
  }, [listings, search, group, nearMe, userLoc, radius])
  const page = view === 'list' ? filtered.slice(0, shown) : filtered

  return (
    <section className="xp">
      <div className="xp-bar">
        <label className="xp-search">
          <SearchRegular />
          <input type="search" placeholder="Search places, food, shops…" value={search} onChange={(e) => { setSearch(e.target.value); setShown(PAGE) }} aria-label="Search places" />
          {search && <button className="xp-clear" onClick={() => setSearch('')} aria-label="Clear search"><DismissRegular /></button>}
        </label>
        <button className={`xp-icon ${nearMe ? 'on' : ''}`} onClick={toggleNearMe} disabled={locating} aria-pressed={nearMe} title={nearMe ? 'Show all of Lagos' : 'Show places near me'} aria-label={nearMe ? 'Show all of Lagos' : 'Show places near me'}>
          <MyLocationRegular />
        </button>
        <button className="xp-icon" onClick={() => setView((v) => (v === 'list' ? 'map' : 'list'))} title={view === 'list' ? 'Map view' : 'Grid view'} aria-label={view === 'list' ? 'Show map' : 'Show grid'}>
          {view === 'list' ? <MapRegular /> : <GridRegular />}
        </button>
      </div>

      <div className="xp-chips" role="group" aria-label="Categories">
        {GROUPS.map((g, i) => [
          <button key={g.id} type="button" aria-pressed={group === g.id} className={group === g.id ? 'on' : ''} onClick={() => pickGroup(g.id)}>
            {g.icon}{g.label}
          </button>,
          i === 1 && <Link key="market" to="/market" className="xp-chip-link"><StoreMicrosoftRegular />Marketplace</Link>,
        ])}
      </div>

      {locError && <p className="xp-note">{locError}</p>}

      {error ? (
        <EmptyState mark title="Couldn't load places" action={<button className="ui-btn ui-btn--primary" onClick={() => { setListings(null); setRetry((n) => n + 1) }}>Try again</button>}>
          {error}
        </EmptyState>
      ) : !listings ? (
        <div className="xp-grid" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="xp-card xp-skel"><div className="xp-card-img" /><div className="xp-card-body"><i /><i /></div></div>)}
        </div>
      ) : (
        <>
          {group === 'deals' && <p className="xp-intro"><b>Deals</b> Offers from shops on Wanda. Open one and tap “Get this deal” for your code.</p>}
          {group === 'artisans' && <p className="xp-intro"><b>Artisans</b> Skilled tradespeople across Lagos. Message them on Wanda and compare. <Link to="/handymen">Browse by trade</Link></p>}
          {near ? (
            <div className="xp-near" role="group" aria-label="How far from you">
              <p className="xp-near-title">
                <b>{near.hood ? `Around ${near.hood}` : 'Near you'}</b>
                <span>{filtered.length} {filtered.length === 1 ? 'place' : 'places'} within {near.km} km{near.widened ? ', the closest we have' : ''}</span>
              </p>
              <div className="xp-radii">
                {RADII.map((r) => (
                  <button key={r} type="button" className={near.km === r ? 'on' : ''} aria-pressed={near.km === r} onClick={() => { setRadius(r); setShown(PAGE) }}>{r} km</button>
                ))}
              </div>
            </div>
          ) : (
            <div className="xp-meta">{filtered.length} {filtered.length === 1 ? 'place' : 'places'}</div>
          )}

          {view === 'map' && (
            <div className="xp-map">
              <div className="xp-map-toggles">
                <button className={showBRT ? 'on' : ''} onClick={() => setShowBRT((v) => !v)}><VehicleBusRegular /> BRT</button>
                <button className={showRail ? 'on' : ''} onClick={() => setShowRail((v) => !v)}><VehicleSubwayRegular /> Rail</button>
              </div>
              <MapContainer center={LAGOS_CENTER} zoom={11} style={{ width: '100%', height: '100%' }} attributionControl={false}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />
                <TransitLayers showBRT={showBRT} showRail={showRail} />
                {page.filter((l) => Number.isFinite(l.lat) && Number.isFinite(l.lng)).map((l) => (
                  <CircleMarker key={l.id} center={[l.lat, l.lng]} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: l.isBusiness ? '#D9A900' : '#0F1419', fillOpacity: 1 }}>
                    <Tooltip direction="top" offset={[0, -6]}><strong>{l.name}</strong><br />{l.subcategory}{l.rating ? ` · ★ ${l.rating}` : ''}</Tooltip>
                  </CircleMarker>
                ))}
              </MapContainer>
            </div>
          )}

          {view === 'list' && (
            filtered.length ? (
              <>
              <div className="xp-grid">
                {page.map((l) => (
                  <Link key={`${l.isBusiness ? 'b' : 'p'}-${l.id}`} to={l.path} className="xp-card">
                    <div className="xp-card-img">
                      <PlaceTile category={l.category} label={l.subcategory || l.category} />
                      {l.photos?.[0] && <img src={img(l.photos[0], 320)} alt="" loading="lazy" decoding="async" />}
                      {l.boosted && <span className="xp-badge xp-badge--top">Sponsored</span>}
                      <span className="xp-badges">
                        {l.deal && <span className="xp-badge xp-badge--deal"><TagRegular /> {l.deal.title}</span>}
                        {l.is_wanda_pick && <span className="xp-badge xp-badge--gold">Wanda pick</span>}
                        {l.accepts_payments && <span className="xp-badge"><CheckmarkCircleFilled /> Pays on Wanda</span>}
                      </span>
                    </div>
                    <div className="xp-card-body">
                      <h3>{l.name}{l.verified && <CheckmarkStarburstFilled className="xp-verified" aria-label="Verified" />}</h3>
                      <p>{[l.subcategory, l.area].filter(Boolean).join(' · ')}</p>
                      <div className="xp-card-foot">
                        {l.rating ? <span className="xp-rating"><StarFilled /> {l.rating.toFixed(1)}</span> : null}
                        {l.price_min > 0 && <span>From {naira(l.price_min)}</span>}
                        {l.dist != null && <span className="xp-dist" title={l.rough ? 'Distance to the area it’s in' : undefined}>{formatDist(l.dist, l.rough)}</span>}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
              {filtered.length > shown && (
                <div className="xp-more">
                  <button type="button" className="ui-btn" onClick={() => setShown((n) => n + PAGE)}>Show more</button>
                  <small>Showing {shown} of {filtered.length}</small>
                </div>
              )}
              </>
            ) : near ? (
              <EmptyState icon={<MyLocationRegular />} title="Nothing on Wanda this close yet"
                action={<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                  {near.km < 25 && <button className="ui-btn ui-btn--primary" onClick={() => setRadius(25)}>Look within 25 km</button>}
                  <button className="ui-btn" onClick={toggleNearMe}>Show all of Lagos</button>
                </div>}>
                {near.closest != null ? `The closest place is ${formatDist(near.closest)} away.` : 'We couldn’t place any listings near you.'} More places join every week.
              </EmptyState>
            ) : (
              <EmptyState icon={<SearchRegular />} title="Nothing matches yet" action={<button className="ui-btn" onClick={() => { setSearch(''); pickGroup('all') }}>Show everything</button>}>
                Try another word or category. Know a great spot that's missing? Tell its owner to list it on Wanda.
              </EmptyState>
            )
          )}
        </>
      )}
    </section>
  )
}
