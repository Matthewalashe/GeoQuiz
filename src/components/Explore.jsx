import { useState, useMemo, useEffect, lazy, Suspense } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  SearchRegular, ChevronDownRegular, StarFilled, MyLocationRegular,
  FoodRegular, BedRegular, CameraRegular, DrinkMargaritaRegular, ShoppingBagRegular, BriefcaseRegular,
  AppsRegular, CheckmarkCircleFilled, DismissRegular, SparkleRegular, HeartPulseRegular, CheckmarkStarburstFilled, MoviesAndTvRegular,
} from '@fluentui/react-icons'
import { areaPoint, areaName } from '../lib/areas.js'
import { loadPlaces, haversineKm } from '../lib/places.js'
import { dailyShuffle } from '../lib/daily.js'
import { STATES, stateInfo } from '../lib/states.js'
import { allGetaways, untilLabel } from '../lib/getaways.js'
import { img } from '../lib/imageOptimizer.js'
import { trackFeature } from '../lib/analytics.js'
import { categorySeo } from '../lib/exploreSeo.js'
import { GROUPS as CATEGORY_GROUPS, groupOfCategory, matches } from '../lib/categories.js'
import { EmptyState, Segmented } from './ui/index.jsx'
import ThingsToDo from './ThingsToDo.jsx'
// the map (Leaflet) loads only when the Map tab opens
const Discovery = lazy(() => import('./Discovery.jsx'))
import PlaceTile from './PlaceTile.jsx'
import SEO from './SEO.jsx'
import './explore.css'

// the state picked last time, so Abuja people land on Abuja
const STATE_KEY = 'wanda.explore.state'
const savedState = () => { try { return localStorage.getItem(STATE_KEY) || '' } catch { return '' } }

// what people look for (see lib/categories.js: a listing can be in several)
const ICONS = {
  food: <FoodRegular />, stay: <BedRegular />, see: <CameraRegular />, night: <DrinkMargaritaRegular />, fun: <MoviesAndTvRegular />, shop: <ShoppingBagRegular />,
  beauty: <SparkleRegular />, health: <HeartPulseRegular />, services: <BriefcaseRegular />, brands: <CheckmarkStarburstFilled />,
}
// All, then Brands up front, then the rest
const asChip = (g) => ({ id: g.id, label: g.label, icon: ICONS[g.id] })
const GROUPS = [{ id: 'all', label: 'All', icon: <AppsRegular /> }, asChip(CATEGORY_GROUPS.find((g) => g.id === 'brands')), ...CATEGORY_GROUPS.filter((g) => g.id !== 'brands').map(asChip)]
// old links used raw categories (?category=attraction)
const initialGroup = (param) => (!param || param === 'all' ? 'all' : GROUPS.some((g) => g.id === param) ? param : groupOfCategory(param))

// a place we only know by its area gets a rough distance ("Nearby", "~3 km"), never a false "0 m"
const formatDist = (km, rough) => (rough ? (km < 1.5 ? 'Nearby' : `~${Math.round(km)} km`) : km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`)
// "near me" shows the neighbourhood first, and widens only when there's too little close by
const RADII = [2, 5, 10, 25]
const ENOUGH = 6
const PAGE = 40
const naira = (n) => `₦${Number(n).toLocaleString('en-NG')}`

// the opening rows, like a city guide: each built from what we really know about a place
const tagged = (...words) => (l) => l.tags?.some((t) => words.includes(String(t).toLowerCase()))
const ROWS = [
  { id: 'top', title: 'Top rated', test: (l) => l.rating >= 4.3, order: (a, b) => b.rating - a.rating },
  { id: 'history', title: 'History and heritage', test: (l) => tagged('history', 'heritage', 'museum', 'palace', 'landmark')(l) || ['heritage', 'culture'].includes(l.category) },
  { id: 'nature', title: 'Into nature', test: (l) => tagged('nature', 'waterfall', 'hiking', 'wildlife', 'views', 'beach')(l) || ['park', 'beach'].includes(l.category) },
  { id: 'food', title: 'Where to eat', group: 'food' },
  { id: 'family', title: 'Family days out', test: tagged('family', 'fun', 'picnic') },
  { id: 'stay', title: 'Where to stay', group: 'stay' },
  { id: 'gems', title: 'Hidden gems', test: tagged('hidden gem') },
  { id: 'new', title: 'New on Wanda', test: (l) => Date.now() - new Date(l.created_at) < 21 * 864e5, order: (a, b) => new Date(b.created_at) - new Date(a.created_at) },
]
const ROW_MIN = 4
const ROW_MAX = 12
const LOGO = /logo|\/images\/places\/(genesis-cinemas|ebonylife-cinemas|filmhouse-cinemas|21st-century|cchub|silverbird-cinemas)\.jpg/i
// a real photo of the place, never a shop's logo
const coverOf = (l) => (l.photos || []).find((p, i) => !LOGO.test(p) && !(l.isBusiness && i === 0 && p === l.logo_url))
// one honest fact for a card: its rating, its price, or nothing
const factOf = (l) => (l.rating ? `★ ${l.rating.toFixed(1)}` : l.price_min === 0 ? 'Free' : l.price_min > 0 ? `From ${naira(l.price_min)}` : null)

export default function Explore() {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState(() => initialGroup(params.get('category')))
  const [listings, setListings] = useState(null)
  const [error, setError] = useState(null)
  const [retry, setRetry] = useState(0)
  const [userLoc, setUserLoc] = useState(null)
  const [nearMe, setNearMe] = useState(false)
  const [locating, setLocating] = useState(false)
  const [locError, setLocError] = useState(null)
  const [radius, setRadius] = useState(null) // km chosen by the person; null = the neighbourhood (5 km, wider if needed)
  const [shown, setShown] = useState(PAGE)
  // '' is all of Nigeria; otherwise a state id from lib/states.js (?state=fct works too)
  const [state, setState] = useState(() => stateInfo(params.get('state'))?.id || stateInfo(savedState())?.id || '')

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

  // Things to do holds the guides, experiences and getaways; their old links land on their part of it
  const rawTab = params.get('tab')
  const part = ['experiences', 'getaways', 'guides'].includes(rawTab) ? rawTab : null
  const tab = part ? 'todo' : ['map', 'todo'].includes(rawTab) ? rawTab : 'places'
  function pickTab(id) {
    trackFeature(`explore.tab.${id}`)
    setParams((p) => { const n = new URLSearchParams(p); if (id === 'places') n.delete('tab'); else n.set('tab', id); return n }, { replace: true })
    window.scrollTo({ top: 0 })
  }
  function pickState(id) {
    setState(id); setShown(PAGE)
    try { if (id) localStorage.setItem(STATE_KEY, id); else localStorage.removeItem(STATE_KEY) } catch { /* private mode */ }
    trackFeature('explore.state', { state: id || 'all' })
    setParams((p) => { const n = new URLSearchParams(p); if (id) n.set('state', id.toLowerCase()); else n.delete('state'); return n }, { replace: true })
  }

  // bring the chosen category into view (a link like ?category=services may pick one off to the right)
  useEffect(() => {
    if (tab !== 'places') return
    document.querySelector('.xp-chips .on')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [group, tab])

  // how many places each state has; a state shows in the picker once it has any
  const stateCounts = useMemo(() => {
    const c = {}
    for (const l of listings || []) c[l.state] = (c[l.state] || 0) + 1
    return c
  }, [listings])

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

  // from Home's planner: /explore?near=1 opens sorted by distance
  useEffect(() => {
    if (params.get('near') !== '1' || !navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => { setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setNearMe(true); trackFeature('explore.near_me') },
      (err) => setLocError(err.code === 1 ? 'Location is blocked. Allow it in your browser settings to sort by distance.' : 'Could not find your location. Try again.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // the guide rows for the chosen state: a place shows in one row only, and a row needs a few places to show
  const rows = useMemo(() => {
    const here = (listings || []).filter((l) => (!state || l.state === state) && coverOf(l))
    const used = new Set()
    const out = []
    for (const r of ROWS) {
      let list = here.filter((l) => !used.has(l.id) && (r.group ? l.groups?.includes(r.group) : r.test(l)))
      list = r.order ? [...list].sort(r.order) : dailyShuffle(list, `xp-${r.id}`)
      list = list.slice(0, ROW_MAX)
      if (list.length < ROW_MIN) continue
      list.forEach((l) => used.add(l.id))
      out.push({ ...r, list })
    }
    return out
  }, [listings, state])

  // the next dated getaway (in the chosen state when there is one)
  const nextGetaways = useMemo(() => allGetaways()
    .filter((g) => (g.kind === 'festival' || g.kind === 'countdown') && g.next)
    .filter((g) => !state || !g.places.length || g.places.some((id) => (listings || []).find((l) => l.id === id)?.state === state))
    .sort((a, b) => a.next.date - b.next.date).slice(0, 3), [state, listings])

  const { filtered, near } = useMemo(() => {
    let results = listings || []
    // near me looks around you wherever you are, so it ignores the state picker
    if (state && !(nearMe && userLoc)) results = results.filter((l) => l.state === state)
    if (group !== 'all') results = results.filter((l) => l.groups.includes(group))
    if (search.trim()) results = results.filter((l) => matches(l.search, search, l.groups))
    // places with a photo first (a stable sort keeps each half in its order), so the grid opens on pictures
    if (!search.trim()) results = [...results].sort((x, y) => (y.photos?.length ? 1 : 0) - (x.photos?.length ? 1 : 0))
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
  }, [listings, search, group, nearMe, userLoc, radius, state])
  const page = filtered.slice(0, shown)
  const catSeo = categorySeo(group, state ? stateInfo(state).label : 'Nigeria')

  return (
    <section className="xp">
      {/* each state and category is a page of its own for search ("things to do in Oyo", "food in Abuja") */}
      <SEO
        title={catSeo ? catSeo.title : `${group !== 'all' && GROUPS.find((g) => g.id === group) ? `${GROUPS.find((g) => g.id === group).label} in ` : 'Things to do in '}${state ? stateInfo(state).label : 'Nigeria'}${state ? `: ${stateInfo(state).slogan}` : ''}`}
        description={catSeo ? catSeo.description : state
          ? `${stateInfo(state).intro} Places to visit in ${stateInfo(state).label}, with photos, prices, opening hours, stories and how to get there, on Wanda.`
          : 'Places to visit across Nigeria: sights, museums, waterfalls, parks, beaches, hotels, food and nightlife, from Lagos and Abuja to Calabar and Kano, with photos, prices and stories.'}
        image={state ? stateInfo(state).photo || undefined : undefined}
        jsonLd={!search && filtered.length ? { '@context': 'https://schema.org', '@type': 'ItemList', name: catSeo?.title || `Places to visit in ${state ? stateInfo(state).label : 'Nigeria'}`, numberOfItems: filtered.length, itemListElement: filtered.slice(0, 30).map((l, i) => ({ '@type': 'ListItem', position: i + 1, name: l.name, url: `https://visitnaija.online${l.path}` })) } : undefined}
      />
      <h1 className="sr-only">{catSeo ? catSeo.title : state ? `Things to do in ${stateInfo(state).label}` : 'Things to do in Nigeria'}</h1>
      {/* Explore holds the places, the map, and things to do: guides, experiences to book and getaways to plan */}
      <div className="xp-tabs">
        <Segmented value={tab} onChange={pickTab} label="Places, map or things to do" options={[['places', 'Places'], ['map', 'Map'], ['todo', 'Things to do']]} />
      </div>
      {tab === 'map' ? <Suspense fallback={<div className="xp-map-wait" aria-busy="true" />}><Discovery embedded /></Suspense>
        : tab === 'todo' ? <ThingsToDo part={part} /> : (<>
      <div className="xp-bar">
        <label className="xp-search">
          <SearchRegular />
          <input type="search" placeholder="Search" value={search} onChange={(e) => { setSearch(e.target.value); setShown(PAGE) }} aria-label="Search places" />
          {search && <button className="xp-clear" onClick={() => setSearch('')} aria-label="Clear search"><DismissRegular /></button>}
        </label>
        <button className={`xp-icon ${nearMe ? 'on' : ''}`} onClick={toggleNearMe} disabled={locating} aria-pressed={nearMe} title={nearMe ? 'Show every place' : 'Show places near me'} aria-label={nearMe ? 'Show every place' : 'Show places near me'}>
          <MyLocationRegular />
        </button>
        {/* one plain picker for the state, instead of a row of photo cards */}
        {!nearMe && (
          <label className="xp-where">
            <span className="sr-only">State</span>
            <select value={state} onChange={(e) => pickState(e.target.value)}>
              <option value="">All Nigeria</option>
              {STATES.filter((st) => stateCounts[st.id] || state === st.id).map((st) => (
                <option key={st.id} value={st.id}>{st.label}</option>
              ))}
            </select>
            <ChevronDownRegular aria-hidden="true" />
          </label>
        )}
      </div>

      <div className="xp-chips" role="group" aria-label="Categories">
        {GROUPS.map((g) => (
          <button key={g.id} type="button" aria-pressed={group === g.id} className={group === g.id ? 'on' : ''} onClick={() => pickGroup(g.id)}>
            {g.icon}{g.label}
          </button>
        ))}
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
          {/* getaways are things to do too: the next festival or countdown, leading to all of them */}
          {(group === 'all' || group === 'see') && !search.trim() && !near && nextGetaways.length > 0 && (
            <section className="xp-row" aria-label="Getaways">
              <div className="xp-row-head">
                <h2>Getaways</h2>
                <button type="button" onClick={() => pickTab('getaways')}>See all</button>
              </div>
              {/* one on a phone, a full row on a computer */}
              <div className="xp-getaways">
                {nextGetaways.map((g) => (
                  <button key={g.id || g.slug || g.title} type="button" onClick={() => pickTab('getaways')} className="xp-rcard xp-rcard--wide">
                    <span className="xp-rcard-img">{g.photo && <img src={img(g.photo, 720)} alt="" loading="lazy" decoding="async" />}</span>
                    <b>{g.title}</b>
                    <small>{[untilLabel(g.next), g.where].filter(Boolean).join(' · ')}</small>
                  </button>
                ))}
              </div>
            </section>
          )}
          {group === 'all' && !search.trim() && !near && rows.map((r) => (
            <section key={r.id} className="xp-row" aria-label={r.title}>
              <div className="xp-row-head">
                <h2>{r.title}</h2>
                {r.group && <button type="button" onClick={() => pickGroup(r.group)}>See all</button>}
              </div>
              <div className="xp-row-track">
                {r.list.map((l) => (
                  <Link key={`${l.isBusiness ? 'b' : 'p'}-${l.id}`} to={l.path} className="xp-rcard">
                    <span className="xp-rcard-img"><img src={img(coverOf(l), 360)} alt="" loading="lazy" decoding="async" /></span>
                    <b>{l.name}</b>
                    <small>{[l.area || stateInfo(l.state)?.label, factOf(l)].filter(Boolean).join(' · ')}</small>
                  </Link>
                ))}
              </div>
            </section>
          ))}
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
            group === 'all' && !search.trim() && rows.length > 0
              ? <h2 className="xp-all">All places <small>{filtered.length}</small></h2>
              : <div className="xp-meta">{filtered.length} {filtered.length === 1 ? 'place' : 'places'}</div>
          )}

          {(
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
                  <button className="ui-btn" onClick={toggleNearMe}>Show every place</button>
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
      </>)}
    </section>
  )
}
