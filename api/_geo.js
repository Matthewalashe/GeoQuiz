// GET /api/geo?geo=search&q=…  or  ?geo=reverse&lat=…&lng=…
// Addresses ⇄ map points for the listing form. Photon (OpenStreetMap, made for search-as-you-type) first;
// when it's slow or down, OpenStreetMap's Nominatim, which needs a named client (browsers can't set one).
// Answers come back in Photon's shape ({ properties, lat, lng }) so the app reads them the same way.
//
// Nigerian addresses are rarely on the map to the door, so a search that finds nothing tries again with
// less: without plot, block, house and shop numbers and words like "off" or "opposite", then dropping the
// first part each time (the street, then the area), so the pin lands as near as the map knows.
// `approx` says when that happened, and `matched` what was found.
const UA = 'geo-lookup/1.0'
const LAGOS = { lat: 6.5244, lon: 3.3792 }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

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

/** The address as typed, then simpler and simpler versions of it (at most 6). */
export function variants(q) {
  const out = []
  const add = (v) => { const s = v.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').replace(/(, )+/g, ', ').replace(/^[\s,]+|[\s,]+$/g, ''); if (s.length >= 3 && !out.includes(s)) out.push(s) }
  add(q)
  const cleaned = q
    .replace(/\b(no|plot|plots|block|blk|flat|shop|suite|house|apt|apartment|unit|km|floor|room)\b\.?\s*[\w/-]*/gi, ' ')
    .replace(/(^|,)\s*\d+[a-z]?\b/gi, '$1 ')
    .replace(/\b(off|opposite|opp|beside|behind|near|by|along|close to|after|before)\b\.?/gi, ' ')
    .replace(/\bnigeria\b/gi, ' ')
  add(cleaned)
  const parts = cleaned.split(',').map((p) => p.trim()).filter((p) => p.length >= 3)
  for (let i = 1; i < parts.length; i++) add(parts.slice(i).join(', '))
  return out.slice(0, 6)
}

async function searchOnce(q, state) {
  if (!state.photonDown) {
    try {
      const found = fromPhoton(await getJson(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${LAGOS.lat}&lon=${LAGOS.lon}&limit=8&lang=en`, 2500))
        .filter((r) => !r.properties.countrycode || r.properties.countrycode === 'NG')
      if (found.length) return found
    } catch { state.photonDown = true }
  }
  // Nominatim asks for at most one request a second
  if (state.nominatimAt) await sleep(Math.max(0, 1100 - (Date.now() - state.nominatimAt)))
  state.nominatimAt = Date.now()
  const j = await getJson(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&addressdetails=1&countrycodes=ng&limit=6`, 4000)
  return (j || []).map(fromNominatim)
}

export async function geo(req, res) {
  const { geo: kind } = req.query || {}
  let results = []
  let approx = false
  let matched = ''
  try {
    if (kind === 'search') {
      const q = String(req.query.q || '').trim().slice(0, 160)
      if (q.length < 3) { res.status(200).json({ results: [] }); return }
      const state = {}
      const tries = variants(q)
      for (let i = 0; i < tries.length; i++) {
        try { results = await searchOnce(tries[i], state) } catch { results = [] }
        if (results.length) { approx = i > 0; matched = tries[i]; break }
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
  res.status(200).json({ results: results.slice(0, 6), approx, matched })
}
