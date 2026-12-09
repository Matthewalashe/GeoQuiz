import { useState, useEffect, useMemo } from 'react'
import { isLive } from '../lib/plans.js'
import { Link } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import { supabase } from '../lib/supabase.js'
import { eventStatus, isLearning } from '../lib/events.js'
import {
  FilterRegular, DismissRegular, StoreMicrosoftRegular,
  VehicleBusRegular, VehicleSubwayRegular, BoardRegular
} from '@fluentui/react-icons'

// ── Lagos area coordinates lookup ──
const AREA_COORDS = {
  'victoria island': [6.4281, 3.4219], 'vi': [6.4281, 3.4219],
  'ikoyi': [6.4510, 3.4350], 'lekki': [6.4470, 3.4740], 'lekki phase 1': [6.4430, 3.4710],
  'lekki phase 2': [6.4350, 3.5100], 'ajah': [6.4640, 3.5760], 'sangotedo': [6.4660, 3.5430],
  'ikeja': [6.6018, 3.3515], 'ikeja gra': [6.5830, 3.3450], 'maryland': [6.5720, 3.3640],
  'ogba': [6.6280, 3.3380], 'agege': [6.6430, 3.3250], 'oshodi': [6.5570, 3.3420],
  'isolo': [6.5350, 3.3250], 'surulere': [6.5000, 3.3580], 'yaba': [6.5100, 3.3760],
  'ebute metta': [6.4900, 3.3800], 'lagos island': [6.4550, 3.3960], 'marina': [6.4488, 3.4088],
  'apapa': [6.4490, 3.3590], 'amuwo odofin': [6.4680, 3.3110], 'festac': [6.4680, 3.2830],
  'mile 2': [6.4550, 3.3140], 'orile': [6.4770, 3.3530], 'mushin': [6.5380, 3.3580],
  'bariga': [6.5350, 3.3920], 'somolu': [6.5410, 3.3850], 'gbagada': [6.5520, 3.3850],
  'anthony': [6.5630, 3.3720], 'ogudu': [6.5720, 3.3900], 'ojota': [6.5820, 3.3850],
  'ketu': [6.5940, 3.3920], 'mile 12': [6.5860, 3.3960], 'ikorodu': [6.6150, 3.5050],
  'badagry': [6.4170, 2.8810], 'epe': [6.5840, 3.9830], 'ibeju lekki': [6.4790, 3.6280],
  'ojo': [6.4670, 3.2110], 'alimosho': [6.6110, 3.2580], 'igando': [6.5750, 3.2380],
  'egbeda': [6.5960, 3.2740], 'ikotun': [6.5580, 3.2660], 'idimu': [6.5550, 3.2470],
  'ejigbo': [6.5350, 3.3080], 'iyana ipaja': [6.5990, 3.2680], 'abule egba': [6.6440, 3.2930],
  'agbara': [6.5070, 3.1070], 'sango ota': [6.7000, 3.2500],
  'magodo': [6.6100, 3.3900], 'omole': [6.6220, 3.3700], 'berger': [6.6180, 3.3600],
  'ojodu': [6.6300, 3.3550], 'iju': [6.6500, 3.3100], 'agbado': [6.6660, 3.3080],
  'dopemu': [6.6100, 3.3200], 'alagbado': [6.6550, 3.2800],
  'oregun': [6.5900, 3.3630], 'opebi': [6.5830, 3.3560], 'allen': [6.5970, 3.3530],
  'alausa': [6.6120, 3.3560], 'mangoro': [6.5980, 3.3460],
  'ilupeju': [6.5530, 3.3590], 'palm grove': [6.5250, 3.3740], 'onipanu': [6.5340, 3.3650],
  'fadeyi': [6.5170, 3.3710], 'jibowu': [6.5100, 3.3700],
  'costain': [6.4850, 3.3700], 'oyingbo': [6.4770, 3.3870],
  'idumota': [6.4590, 3.3920], 'balogun': [6.4560, 3.3930],
  'kosofe': [6.5870, 3.4060], 'iyana oworo': [6.5510, 3.3960],
  'eti osa': [6.4350, 3.4350], 'banana island': [6.4630, 3.4300],
  'oniru': [6.4330, 3.4470], 'chevron': [6.4410, 3.5200],
  'agungi': [6.4340, 3.4960], 'osapa': [6.4310, 3.5050],
  'ikate': [6.4310, 3.4620], 'elegushi': [6.4230, 3.4600],
  'obalende': [6.4410, 3.4160], 'onikan': [6.4460, 3.4110],
  'dolphin': [6.4550, 3.4050], 'adeola odeku': [6.4310, 3.4240],
  'broad street': [6.4520, 3.3960], 'tinubu': [6.4550, 3.3910],
  'cms': [6.4490, 3.4000], 'tbs': [6.4440, 3.4050],
  'mile 1': [6.4600, 3.3600], 'otto': [6.4650, 3.3850],
  'abuja': [9.0580, 7.4910], 'port harcourt': [4.8156, 7.0498],
  'ibadan': [7.3776, 3.9470], 'calabar': [4.9517, 8.3220],
  'benin': [6.3350, 5.6270], 'abeokuta': [7.1607, 3.3489],
  'enugu': [6.4584, 7.5464], 'kano': [12.0022, 8.5920],
  'kaduna': [10.5222, 7.4383], 'jos': [9.8965, 8.8583],
}

function areaToCoords(areaStr) {
  if (!areaStr) return null
  const lower = areaStr.toLowerCase().trim()
  // Try exact match first
  if (AREA_COORDS[lower]) return AREA_COORDS[lower]
  // Try partial match
  for (const [key, coords] of Object.entries(AREA_COORDS)) {
    if (lower.includes(key) || key.includes(lower)) return coords
  }
  // Default to Lagos center with slight random offset so markers don't stack
  return [6.52 + (Math.random() - 0.5) * 0.02, 3.38 + (Math.random() - 0.5) * 0.02]
}

// ── Marker icons ──
const bizIcon = (color) => L.divIcon({
  className: '', iconSize: [28, 28], iconAnchor: [14, 28], popupAnchor: [0, -28],
  html: `<div style="width:28px;height:28px;background:${color};border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)"><div style="transform:rotate(45deg);text-align:center;line-height:24px;font-size:12px;font-weight:700;color:#fff">${color === '#0F1419' ? 'W' : 'H'}</div></div>`
})
const ferryIcon = L.divIcon({
  className: '', iconSize: [24, 24], iconAnchor: [12, 24], popupAnchor: [0, -24],
  html: `<div style="width:24px;height:24px;background:#0078D4;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)"><div style="transform:rotate(45deg);text-align:center;line-height:20px;font-size:10px;color:#fff">F</div></div>`
})

// ── Lagos Ferry Terminals ──
const FERRY_TERMINALS = [
  { name: 'CMS/Marina Jetty', lat: 6.4488, lng: 3.4088, desc: 'Main terminal for cross-lagoon routes' },
  { name: 'Falomo Jetty (Ikoyi)', lat: 6.4440, lng: 3.4260, desc: 'Ikoyi terminal near Falomo bridge' },
  { name: 'Ikoyi Jetty', lat: 6.4565, lng: 3.4380, desc: 'Service to Victoria Island and Lekki' },
  { name: 'Five Cowrie Terminal (VI)', lat: 6.4310, lng: 3.4370, desc: 'Victoria Island waterfront terminal' },
  { name: 'Mile 2 Jetty', lat: 6.4550, lng: 3.3140, desc: 'Major terminal on Badagry expressway' },
  { name: 'Ebute Ero Jetty', lat: 6.4570, lng: 3.3915, desc: 'Lagos Island waterside terminal' },
  { name: 'Badore Jetty (Ajah)', lat: 6.4590, lng: 3.5780, desc: 'Lekki-Ajah ferry point' },
  { name: 'Bayeku Jetty (Ikorodu)', lat: 6.5960, lng: 3.5120, desc: 'Ikorodu ferry terminal' },
  { name: 'Ikorodu Jetty', lat: 6.6020, lng: 3.5060, desc: 'Major terminal in Ikorodu area' },
  { name: 'Ipakodo Jetty (Ikorodu)', lat: 6.5830, lng: 3.4980, desc: 'Secondary Ikorodu terminal' },
  { name: 'Apapa Jetty', lat: 6.4480, lng: 3.3590, desc: 'Near Apapa port' },
  { name: 'Liverpool Jetty', lat: 6.4500, lng: 3.3880, desc: 'Apapa-Ijora waterside' },
  { name: 'Coconut Jetty (Badagry)', lat: 6.4180, lng: 2.8930, desc: 'Historic Badagry waterfront' },
  { name: 'Lekki Phase 1 Jetty', lat: 6.4390, lng: 3.4720, desc: 'Lekki waterfront terminal' },
]

// ── BRT Routes (key stops as polylines) ──
const BRT_ROUTES = [
  { name: 'BRT: Ikorodu – CMS', color: '#E53935', stops: [
    [6.6150, 3.5050], [6.5860, 3.4630], [6.5680, 3.3960], [6.5510, 3.3780],
    [6.5350, 3.3700], [6.5210, 3.3750], [6.5020, 3.3700], [6.4880, 3.3760],
    [6.4710, 3.3820], [6.4550, 3.3950], [6.4490, 3.4080]
  ]},
  { name: 'BRT: Oshodi – Abule Egba', color: '#43A047', stops: [
    [6.5570, 3.3420], [6.5680, 3.3270], [6.5860, 3.3120], [6.6010, 3.3070],
    [6.6150, 3.3020], [6.6300, 3.3000], [6.6440, 3.2930]
  ]},
  { name: 'BRT: Oshodi – Mile 2', color: '#1E88E5', stops: [
    [6.5570, 3.3420], [6.5390, 3.3350], [6.5170, 3.3250], [6.4950, 3.3180],
    [6.4740, 3.3140], [6.4550, 3.3140]
  ]},
]

// ── Rail Lines ──
const RAIL_LINES = [
  { name: 'Blue Line: Mile 2 – Marina', color: '#0078D4', style: 'solid', stops: [
    [6.4550, 3.3140], [6.4530, 3.3300], [6.4510, 3.3500], [6.4500, 3.3680],
    [6.4490, 3.3850], [6.4488, 3.4050], [6.4488, 3.4088]
  ]},
  { name: 'Red Line: Agbado – Oyingbo', color: '#D32F2F', style: 'solid', stops: [
    [6.6660, 3.3080], [6.6420, 3.3180], [6.6150, 3.3250], [6.5900, 3.3350],
    [6.5680, 3.3380], [6.5570, 3.3420], [6.5300, 3.3530], [6.5080, 3.3700],
    [6.4850, 3.3830], [6.4680, 3.3870]
  ]},
]

// ── Fit map to markers ──
function FitBounds({ points }) {
  const map = useMap()
  useEffect(() => {
    if (points.length > 0) {
      const bounds = L.latLngBounds(points.map(p => [p.lat, p.lng]))
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 14 })
    }
  }, [points.length]) // eslint-disable-line react-hooks/exhaustive-deps -- refit only when pins are added or removed, not on every re-render
  return null
}

export default function WandaMap() {
  const [businesses, setBusinesses] = useState([])
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [layers, setLayers] = useState({
    businesses: true, handymen: true, events: true, ferries: true, brt: false, rail: false
  })
  const [panelOpen, setPanelOpen] = useState(false)

  useEffect(() => {
    async function load() {
      try {
        const { data } = await supabase
          .from('business_listings')
          // '*' keeps working before and after the lat/lng columns exist (see supabase/wanda-world.sql)
          .select('*')
          .eq('status', 'approved')
        // Geocode businesses that don't have coordinates using area lookup
        const geocoded = (data || []).filter(isLive).map(b => {
          if (b.lat && b.lng) return b
          const coords = areaToCoords(b.area || b.address || '')
          if (coords) return { ...b, lat: coords[0], lng: coords[1] }
          return null
        }).filter(Boolean)
        setBusinesses(geocoded)

        // Fetch events with coordinates
        const { data: evData } = await supabase
          .from('events')
          .select('id,title,slug,venue_name,start_date,end_date,start_time,end_time,lat,lng,is_free,price,category')
          .eq('visibility', 'public')
          .eq('status', 'published')
          .order('start_date')
          .limit(50)
        const geoEvents = (evData || []).filter(e => e.lat && e.lng && !isLearning(e) && !eventStatus(e, Date.now()).ended)
        setEvents(geoEvents)
      } catch (err) { console.error('Map load error:', err) }
      setLoading(false)
    }
    load()
  }, [])

  const shops = useMemo(() => businesses.filter(b => b.listing_type !== 'handyman'), [businesses])
  const handymen = useMemo(() => businesses.filter(b => b.listing_type === 'handyman'), [businesses])

  const toggle = (key) => setLayers(prev => ({ ...prev, [key]: !prev[key] }))

  const allPoints = useMemo(() => {
    const pts = []
    if (layers.businesses) shops.forEach(b => pts.push({ lat: b.lat, lng: b.lng }))
    if (layers.handymen) handymen.forEach(b => pts.push({ lat: b.lat, lng: b.lng }))
    if (layers.events) events.forEach(e => pts.push({ lat: e.lat, lng: e.lng }))
    if (layers.ferries) FERRY_TERMINALS.forEach(f => pts.push({ lat: f.lat, lng: f.lng }))
    return pts
  }, [layers, shops, handymen, events])

  return (
    <div className="wmap-page">
      {/* Header */}
      <div className="wmap-header">
        <h1 className="wmap-title">Wanda Map</h1>
        <button className="wmap-filter-btn" onClick={() => setPanelOpen(!panelOpen)}>
          {panelOpen ? <DismissRegular fontSize={18} /> : <FilterRegular fontSize={18} />}
          <span>Layers</span>
        </button>
      </div>

      {/* Layer controls */}
      {panelOpen && (
        <div className="wmap-layers">
          <label className="wmap-layer">
            <input type="checkbox" checked={layers.businesses} onChange={() => toggle('businesses')} />
            <StoreMicrosoftRegular fontSize={16} /> Businesses ({shops.length})
          </label>
          <label className="wmap-layer">
            <input type="checkbox" checked={layers.handymen} onChange={() => toggle('handymen')} />
            <StoreMicrosoftRegular fontSize={16} /> Handymen ({handymen.length})
          </label>
          <label className="wmap-layer">
            <input type="checkbox" checked={layers.events} onChange={() => toggle('events')} />
            <StoreMicrosoftRegular fontSize={16} /> Events ({events.length})
          </label>
          <label className="wmap-layer">
            <input type="checkbox" checked={layers.ferries} onChange={() => toggle('ferries')} />
            <BoardRegular fontSize={16} /> Ferry Terminals ({FERRY_TERMINALS.length})
          </label>
          <label className="wmap-layer">
            <input type="checkbox" checked={layers.brt} onChange={() => toggle('brt')} />
            <VehicleBusRegular fontSize={16} /> BRT Routes
          </label>
          <label className="wmap-layer">
            <input type="checkbox" checked={layers.rail} onChange={() => toggle('rail')} />
            <VehicleSubwayRegular fontSize={16} /> Rail Lines
          </label>
        </div>
      )}

      {/* Map */}
      <div className="wmap-container">
        {loading ? (
          <div className="wmap-loading">Loading map data...</div>
        ) : (
          <MapContainer center={[6.52, 3.40]} zoom={11} style={{ width: '100%', height: '100%' }}
            zoomControl={true} attributionControl={false}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution="&copy; OpenStreetMap" />
            
            {allPoints.length > 0 && <FitBounds points={allPoints} />}

            {/* Business markers */}
            {layers.businesses && shops.map(biz => (
              <Marker key={biz.id} position={[biz.lat, biz.lng]} icon={bizIcon('#0F1419')}>
                <Popup>
                  <div style={{ minWidth: 150 }}>
                    <strong style={{ fontSize: '0.85rem' }}>{biz.name}</strong>
                    {biz.category && <div style={{ fontSize: '0.7rem', color: '#666', marginTop: 2 }}>{biz.category}</div>}
                    {biz.area && <div style={{ fontSize: '0.7rem', color: '#888' }}>{biz.area}</div>}
                    <Link to={`/business/${biz.id}`} style={{ fontSize: '0.75rem', color: '#0F1419', display: 'block', marginTop: 4 }}>
                      View details
                    </Link>
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* Handymen markers */}
            {layers.handymen && handymen.map(h => (
              <Marker key={h.id} position={[h.lat, h.lng]} icon={bizIcon('#10b981')}>
                <Popup>
                  <div style={{ minWidth: 150 }}>
                    <strong style={{ fontSize: '0.85rem' }}>{h.name}</strong>
                    {h.trade && <div style={{ fontSize: '0.7rem', color: '#10b981', marginTop: 2 }}>{h.trade}</div>}
                    {h.area && <div style={{ fontSize: '0.7rem', color: '#888' }}>{h.area}</div>}
                    <Link to={`/business/${h.id}`} style={{ fontSize: '0.75rem', color: '#0F1419', display: 'block', marginTop: 4 }}>
                      View details
                    </Link>
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* Event markers */}
            {layers.events && events.map(ev => (
              <Marker key={`ev-${ev.id}`} position={[ev.lat, ev.lng]} icon={bizIcon('#6366f1')}>
                <Popup>
                  <div style={{ minWidth: 150 }}>
                    <strong style={{ fontSize: '0.85rem' }}>{ev.title}</strong>
                    {ev.venue_name && <div style={{ fontSize: '0.7rem', color: '#6366f1', marginTop: 2 }}>{ev.venue_name}</div>}
                    {ev.start_date && <div style={{ fontSize: '0.7rem', color: '#888' }}>{new Date(ev.start_date).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</div>}
                    <div style={{ fontSize: '0.7rem', color: '#888' }}>{ev.is_free ? 'Free' : ev.price ? `₦${Number(ev.price).toLocaleString()}` : ''}</div>
                    <Link to={`/pass/${ev.slug}`} style={{ fontSize: '0.75rem', color: '#0F1419', display: 'block', marginTop: 4 }}>
                      View event
                    </Link>
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* Ferry terminals */}
            {layers.ferries && FERRY_TERMINALS.map((f, i) => (
              <Marker key={`ferry-${i}`} position={[f.lat, f.lng]} icon={ferryIcon}>
                <Popup>
                  <div style={{ minWidth: 140 }}>
                    <strong style={{ fontSize: '0.85rem' }}>{f.name}</strong>
                    <div style={{ fontSize: '0.7rem', color: '#666', marginTop: 2 }}>{f.desc}</div>
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* BRT Routes */}
            {layers.brt && BRT_ROUTES.map((route, i) => (
              <Polyline key={`brt-${i}`} positions={route.stops}
                pathOptions={{ color: route.color, weight: 4, opacity: 0.8, dashArray: '10 6' }}>
                <Popup>{route.name}</Popup>
              </Polyline>
            ))}

            {/* Rail Lines */}
            {layers.rail && RAIL_LINES.map((line, i) => (
              <Polyline key={`rail-${i}`} positions={line.stops}
                pathOptions={{ color: line.color, weight: 5, opacity: 0.9 }}>
                <Popup>{line.name}</Popup>
              </Polyline>
            ))}
          </MapContainer>
        )}
      </div>

      {/* Legend */}
      <div className="wmap-legend">
        <span><i style={{ background: '#0F1419' }} /> Business</span>
        <span><i style={{ background: '#10b981' }} /> Handyman</span>
        <span><i style={{ background: '#0078D4' }} /> Ferry</span>
        {layers.brt && <span><i style={{ background: '#E53935' }} /> BRT</span>}
        {layers.rail && <span><i style={{ background: '#D32F2F' }} /> Rail</span>}
      </div>
    </div>
  )
}
