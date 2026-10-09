import { useState, useMemo, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, Tooltip } from 'react-leaflet'
import { CATEGORIES, PRICE_LABELS } from '../data/listings.jsx'
import { supabase } from '../lib/supabase.js'
import { thumbUrl, avatarUrl } from '../lib/imageOptimizer.js'
import { SearchRegular, MapRegular, ListRegular, StarRegular, VehicleBusRegular, VehicleSubwayRegular, MyLocationRegular } from '@fluentui/react-icons'
import TransitLayers from './TransitLayers.jsx'

function StarRating({ rating = 0 }) {
  const stars = []
  for (let i = 1; i <= 5; i++) {
    if (rating >= i) stars.push(<svg key={i} width="14" height="14" viewBox="0 0 24 24" fill="var(--primary)" stroke="none"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>)
    else if (rating >= i - 0.5) stars.push(<svg key={i} width="14" height="14" viewBox="0 0 24 24"><defs><linearGradient id={`half${i}`}><stop offset="50%" stopColor="var(--primary)"/><stop offset="50%" stopColor="var(--border)"/></linearGradient></defs><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill={`url(#half${i})`}/></svg>)
    else stars.push(<svg key={i} width="14" height="14" viewBox="0 0 24 24" fill="var(--border)" stroke="none"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>)
  }
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: '1px' }}>{stars}</span>
}

const LAGOS_CENTER = [6.52, 3.40]

// Haversine distance in km
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function formatDist(km) {
  if (km < 1) return `${Math.round(km * 1000)}m`
  return `${km.toFixed(1)}km`
}

export default function Explore() {
  const [params] = useSearchParams()
  const initCat = params.get('category') || 'all'
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState(initCat)
  const [view, setView] = useState('list') // 'list' | 'map'
  const [showBRT, setShowBRT] = useState(true)
  const [showRail, setShowRail] = useState(true)
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [nearMe, setNearMe] = useState(false)
  const [userLoc, setUserLoc] = useState(null)
  const [locating, setLocating] = useState(false)

  function handleNearMe() {
    if (nearMe) { setNearMe(false); return }
    if (userLoc) { setNearMe(true); return }
    if (!navigator.geolocation) { setError('Location not supported by your browser'); return }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setNearMe(true)
        setLocating(false)
      },
      (err) => {
        setError(err.code === 1 ? 'Location access denied. Please enable location in your browser settings.' : 'Could not get your location. Please try again.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  useEffect(() => {
    async function loadListings() {
      try {
        setLoading(true)
        setError(null)
        if (!supabase) {
          throw new Error('Supabase client is not initialized. Please configure your .env file.')
        }

        // Fetch CMS listings — featured first, then by sort_order, then name
        const { data, error } = await supabase
          .from('cms_listings')
          .select('*')
          .eq('status', 'published')
          .order('is_featured', { ascending: false, nullsFirst: false })
          .order('sort_order', { ascending: true, nullsFirst: false })
          .order('name')

        if (error) throw error

        const PRICE_MIN_MAP = {
          '₦': 1000,
          '₦₦': 5000,
          '₦₦₦': 15000,
          '₦₦₦₦': 30000,
          '₦ Budget': 1000,
          '₦₦ Mid-range': 5000,
          '₦₦₦ Premium': 15000,
          '₦₦₦₦ Luxury': 30000
        }

        const parseStringArray = (val) => {
          if (!val) return []
          if (Array.isArray(val)) return val
          if (typeof val === 'string') {
            const trimmed = val.trim()
            if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
              try { return JSON.parse(trimmed) } catch (e) {}
            }
            if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
              return trimmed
                .slice(1, -1)
                .split(',')
                .map(s => s.trim().replace(/^"|"$/g, '').replace(/\\"/g, '"'))
                .filter(Boolean)
            }
            if (trimmed.includes(',')) {
              return trimmed.split(',').map(s => s.trim()).filter(Boolean)
            }
            return [trimmed]
          }
          return []
        }

        const mapped = (data || []).map(d => {
          let pMin = d.price_min ? parseInt(d.price_min, 10) : null
          if (pMin === null && d.price_range) {
            pMin = PRICE_MIN_MAP[d.price_range] || null
          }
          return {
            ...d,
            _source: 'cms',
            priceRange: d.price_range,
            price_min: pMin,
            price_max: d.price_max ? parseInt(d.price_max, 10) : null,
            lat: d.lat ? parseFloat(d.lat) : null,
            lng: d.lng ? parseFloat(d.lng) : null,
            rating: d.rating ? parseFloat(d.rating) : 5.0,
            photos: parseStringArray(d.photos),
            tags: parseStringArray(d.tags),
          }
        })

        // Also fetch approved user-submitted business listings
        let bizMapped = []
        try {
          const { data: bizData } = await supabase
            .from('business_listings')
            .select('*')
            .eq('status', 'approved')
            .eq('listing_type', 'business')
            .order('name')

          bizMapped = (bizData || []).map(b => {
            const parsedPhotos = parseStringArray(b.photos)
            const photos = []
            if (b.logo_url) photos.push(b.logo_url)
            if (parsedPhotos.length > 0) photos.push(...parsedPhotos)
            return {
              ...b,
              _source: 'business',
              subcategory: b.subcategory || b.category,
              priceRange: b.price_range,
              price_min: PRICE_MIN_MAP[b.price_range] || null,
              price_max: null,
              lat: null,
              lng: null,
              rating: 5.0,
              photos,
              tags: [],
            }
          })
        } catch (e) {
          console.warn('Business listings fetch:', e.message)
        }

        setListings([...mapped, ...bizMapped])
      } catch (err) {
        console.error('Explore listings fetch error:', err)
        setError(err.message || 'Failed to load places.')
      } finally {
        setLoading(false)
      }
    }

    loadListings()
  }, [])

  const filtered = useMemo(() => {
    let results = listings
    if (category !== 'all') results = results.filter(l => l.category === category)
    if (search.trim()) {
      const q = search.toLowerCase()
      results = results.filter(l =>
        l.name.toLowerCase().includes(q) ||
        l.area.toLowerCase().includes(q) ||
        l.description?.toLowerCase().includes(q) ||
        l.subcategory?.toLowerCase().includes(q) ||
        l.category?.toLowerCase().includes(q) ||
        l.tags?.some(t => t.includes(q))
      )
    }
    // Near Me: add distance and sort
    if (nearMe && userLoc) {
      results = results
        .map(l => ({
          ...l,
          _dist: (l.lat && l.lng) ? haversineKm(userLoc.lat, userLoc.lng, l.lat, l.lng) : 9999,
        }))
        .sort((a, b) => a._dist - b._dist)
    }
    return results
  }, [listings, search, category, nearMe, userLoc])

  return (
    <section className="ex-page">
      {/* Search */}
      <div className="ex-search-bar">
        <SearchRegular fontSize={18} className="ex-search-icon" />
        <input
          className="ex-search-input"
          type="text"
          placeholder="Search places, food, experiences..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <button
          className={`ex-near-me-btn ${nearMe ? 'active' : ''}`}
          onClick={handleNearMe}
          disabled={locating}
          title={nearMe ? 'Show all' : 'Near me'}
        >
          <MyLocationRegular fontSize={18} />
          {locating ? '...' : ''}
        </button>
        <button
          className="ex-view-toggle"
          onClick={() => setView(v => v === 'list' ? 'map' : 'list')}
          title={view === 'list' ? 'Map view' : 'List view'}
        >
          {view === 'list' ? <MapRegular fontSize={18} /> : <ListRegular fontSize={18} />}
        </button>
      </div>

      {/* Category chips */}
      <div className="ex-cats">
        {CATEGORIES.map(c => (
          <button
            key={c.id}
            className={`ex-cat-chip${category === c.id ? ' active' : ''}`}
            onClick={() => setCategory(c.id)}
          >
            <span>{c.icon}</span> {c.label}
          </button>
        ))}
      </div>

      {/* Handyman quick link */}
      <Link to="/handymen" className="ex-handyman-link">
        Find a Handyman / Artisan
      </Link>

      {/* Results count */}
      <div className="ex-results-meta">
        <span>{filtered.length} {filtered.length === 1 ? 'place' : 'places'}{nearMe ? ' near you' : ''}</span>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {nearMe && (
            <button className="ex-clear" onClick={() => setNearMe(false)}>Clear location</button>
          )}
          {category !== 'all' && (
            <button className="ex-clear" onClick={() => setCategory('all')}>Clear filter</button>
          )}
        </div>
      </div>

      <style>{`
        .ex-skeleton-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 0.6rem;
        }
        @media (max-width: 400px) {
          .ex-skeleton-grid {
            grid-template-columns: 1fr;
          }
        }
        .ex-skeleton-card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius-md);
          overflow: hidden;
          height: 200px;
          display: flex;
          flex-direction: column;
        }
        .ex-skeleton-img {
          height: 120px;
          background: var(--border);
          opacity: 0.4;
        }
        .ex-skeleton-body {
          padding: 0.55rem 0.65rem;
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 0.4rem;
        }
        .ex-skeleton-line {
          background: var(--border);
          opacity: 0.5;
          border-radius: 4px;
        }
        .ex-skeleton-title {
          height: 14px;
          width: 70%;
        }
        .ex-skeleton-sub {
          height: 10px;
          width: 40%;
        }
        .ex-skeleton-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: auto;
        }
        .ex-skeleton-rating {
          height: 10px;
          width: 30%;
        }
        .ex-skeleton-hours {
          height: 10px;
          width: 25%;
        }
        .ex-skeleton-pulse {
          animation: exSkeletonPulse 1.5s ease-in-out infinite;
        }
        @keyframes exSkeletonPulse {
          0%, 100% { opacity: 0.5; }
          50% { opacity: 1; }
        }
      `}</style>

      {error ? (
        <div className="ex-empty" style={{ minHeight: '40vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ marginBottom: '1rem' }}></div>
          <h3 style={{ color: 'var(--text)', marginBottom: '0.5rem', fontSize: '1.2rem', fontFamily: 'var(--font-head)', fontWeight: 800 }}>Failed to load places</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', maxWidth: '400px', fontSize: '0.85rem', lineHeight: 1.5 }}>{error}</p>
          <button className="btn btn-primary" onClick={() => window.location.reload()}>
            Try Again
          </button>
        </div>
      ) : loading ? (
        <div className="ex-skeleton-grid">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="ex-skeleton-card ex-skeleton-pulse">
              <div className="ex-skeleton-img" />
              <div className="ex-skeleton-body">
                <div className="ex-skeleton-line ex-skeleton-title" />
                <div className="ex-skeleton-line ex-skeleton-sub" />
                <div className="ex-skeleton-footer">
                  <div className="ex-skeleton-line ex-skeleton-rating" />
                  <div className="ex-skeleton-line ex-skeleton-hours" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* MAP VIEW */}
          {view === 'map' && (
            <div className="ex-map-wrap">
              {/* Transit toggle chips */}
              <div className="ex-transit-toggles">
                <button
                  className={`ex-transit-chip${showBRT ? ' active' : ''}`}
                  onClick={() => setShowBRT(v => !v)}
                >
                  <VehicleBusRegular fontSize={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} /> BRT
                </button>
                <button
                  className={`ex-transit-chip${showRail ? ' active' : ''}`}
                  onClick={() => setShowRail(v => !v)}
                >
                  <VehicleSubwayRegular fontSize={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} /> Rail
                </button>
              </div>
              <MapContainer center={LAGOS_CENTER} zoom={11} style={{ width: '100%', height: '100%' }} zoomControl={true} attributionControl={false}>
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution="&copy; OpenStreetMap contributors"
                />
                <TransitLayers showBRT={showBRT} showRail={showRail} />
                {/* Listing markers */}
                {filtered.map(l => {
                  if (!l.lat || !l.lng || isNaN(l.lat) || isNaN(l.lng)) return null
                  return (
                    <CircleMarker
                      key={l.id}
                      center={[l.lat, l.lng]}
                      radius={6}
                      pathOptions={{ color: '#0F1419', weight: 2, fillColor: '#0F1419', fillOpacity: 0.8 }}
                    >
                      <Tooltip direction="top" offset={[0, -6]}>
                        <strong>{l.name}</strong><br />{l.subcategory} · <StarRegular fontSize={12} /> {l.rating}
                      </Tooltip>
                    </CircleMarker>
                  )
                })}
              </MapContainer>
            </div>
          )}

          {/* LIST VIEW */}
          {view === 'list' && (
            <>
            <div className="ex-grid">
              {filtered.map((listing, idx) => {
                const detailPath = listing._source === 'business' ? `/business/${listing.id}` : `/explore/${listing.id}`
                return (
                <Link key={listing.id} to={detailPath} className="ex-card" style={{ animationDelay: `${Math.min(idx * 0.05, 0.3)}s` }}>
                  <div className="ex-card-img">
                    <img
                      src={listing.photos?.[0] || ''}
                      alt={listing.name}
                      loading="lazy"
                      onError={e => { e.target.src = '' }}
                    />
                    <span className="ex-card-price">
                      {listing.price_min ? `From ₦${listing.price_min.toLocaleString()}` : (listing._source === 'business' ? (listing.priceRange || 'Business') : 'Free Entry')}
                    </span>
                    {listing.is_wanda_pick && (
 <span className="ex-wanda-pick"> Wanda Pick</span>
                    )}
                    {listing._source === 'business' && listing.logo_url && (
                      <img src={listing.logo_url} alt="" className="ex-card-avatar"
                        onError={e => { e.target.style.display = 'none' }} />
                    )}
                  </div>
                  <div className="ex-card-body">
                    <h3 className="ex-card-name">{listing.name}</h3>
                    <p className="ex-card-sub">
                      {listing.subcategory} · {listing.area}
                      {nearMe && listing._dist < 9999 && (
                        <span className="ex-dist-badge">{formatDist(listing._dist)}</span>
                      )}
                    </p>
                    <div className="ex-card-meta">
                      <span className="ex-card-rating">
                        <StarRating rating={listing.rating} /> ({listing.reviewCount || Math.floor(listing.rating * 6)})
                      </span>
                      <span className="ex-card-hours">{listing.hours?.split(',')[0]}</span>
                    </div>
                  </div>
                </Link>
              )})}
            </div>
            </>
          )}

          {filtered.length === 0 && (
            <div className="ex-empty">
              <span style={{ color: '#aaa' }}><SearchRegular fontSize={40} /></span>
              <p>No places found. Try a different search or category.</p>
            </div>
          )}
        </>
      )}
    </section>
  )
}
