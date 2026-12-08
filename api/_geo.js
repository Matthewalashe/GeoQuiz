// GET /api/geo?geo=search&q=…  or  ?geo=reverse&lat=…&lng=…
// Addresses ⇄ map points for the listing form. Photon (OpenStreetMap, made for search-as-you-type) first;
// when it's slow or down, OpenStreetMap's Nominatim, which needs a named client (browsers can't set one).
// Answers come back in Photon's shape ({ properties, lat, lng }) so the app reads them the same way.
const UA = 'geo-lookup/1.0'
const LAGOS = { lat: 6.5244, lon: 3.3792 }

async function getJson(url, ms) {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), ms)
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': UA, 'Accept-Language': 'en' } })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return await r.json()
  } finally { clearTimeout(t) }
}

const fromPhoton = (j) => (j.features || []).map((f) => ({ properties: f.properties || {}, lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }))

// Nominatim's address, named the way Photon names it
function fromNominatim(n) {
  const a = n.address || {}
  return {
    lat: Number(n.lat), lng: Number(n.lon),
    properties: {
      name: n.name || undefined, housenumber: a.house_number, street: a.road || a.pedestrian || a.street,
      district: a.city_district || a.suburb || a.neighbourhood, locality: a.neighbourhood || a.quarter, suburb: a.suburb,
      city: a.city || a.town || a.village, county: a.county, state: a.state, countrycode: (a.country_code || '').toUpperCase(),
    },
  }
}

export async function geo(req, res) {
  const { geo: kind } = req.query || {}
  let results
  try {
    if (kind === 'search') {
      const q = String(req.query.q || '').trim().slice(0, 120)
      if (q.length < 3) { res.status(200).json({ results: [] }); return }
      try {
        results = fromPhoton(await getJson(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${LAGOS.lat}&lon=${LAGOS.lon}&limit=8&lang=en`, 2500))
          .filter((r) => !r.properties.countrycode || r.properties.countrycode === 'NG')
      } catch { results = [] }
      if (!results.length) {
        const j = await getJson(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&addressdetails=1&countrycodes=ng&limit=6`, 4000)
        results = (j || []).map(fromNominatim)
      }
    } else if (kind === 'reverse') {
      const lat = Number(req.query.lat), lng = Number(req.query.lng)
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) { res.status(400).json({ results: [] }); return }
      try {
        results = fromPhoton(await getJson(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&lang=en&limit=1`, 2500))
      } catch { results = [] }
      if (!results.length) {
        const j = await getJson(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=jsonv2&addressdetails=1&zoom=18`, 4000)
        results = j && !j.error ? [fromNominatim(j)] : []
      }
    } else { res.status(400).json({ results: [] }); return }
  } catch { results = [] }
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800')
  res.status(200).json({ results: results.slice(0, 6) })
}
