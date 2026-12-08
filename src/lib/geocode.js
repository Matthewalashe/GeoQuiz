// Addresses ⇄ map points, from OpenStreetMap data (Photon, with Nominatim behind it on the server), which allows
// search-as-you-type. Biased to Lagos, limited to Nigeria.
const PHOTON = 'https://photon.komoot.io'
const LAGOS = { lat: 6.5244, lon: 3.3792 }

const clean = (s) => String(s || '').trim()

/** A readable street address and an area name from a Photon feature. */
export function describe(props = {}) {
  const street = [props.housenumber, props.street].filter(Boolean).join(' ')
  const place = props.name && props.name !== props.street ? props.name : ''
  const area = props.district || props.locality || props.suburb || props.city || props.county || ''
  const city = props.city && props.city !== area ? props.city : (props.state || '')
  const address = [place, street, area, city].map(clean).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ')
  return { address, area: clean(area || props.city), city: clean(props.city || props.state) }
}

// Wanda's own /api/geo first (Photon, and OpenStreetMap's Nominatim when Photon is down); Photon direct if that fails
async function lookup(params, direct, signal) {
  try {
    const r = await fetch(`/api/geo?${new URLSearchParams(params)}`, { signal })
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) { const j = await r.json(); return Object.assign(j.results || [], { approx: !!j.approx, matched: j.matched || '' }) }
  } catch (e) { if (e?.name === 'AbortError') throw e }
  const r = await fetch(direct, { signal })
  if (!r.ok) return []
  const j = await r.json()
  return (j.features || []).map((f) => ({ properties: f.properties || {}, lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }))
}

/** The address at a map point. Resolves { address, area } or null. */
export async function reverseGeocode(lat, lng, signal) {
  try {
    const [f] = await lookup({ geo: 'reverse', lat, lng }, `${PHOTON}/reverse?lat=${lat}&lon=${lng}&lang=en&limit=1`, signal)
    return f ? describe(f.properties) : null
  } catch { return null }
}

/**
 * Places matching what's typed, nearest Lagos first. [{ label, address, area, lat, lng }]
 * The list carries `approx` (only a simpler version of the address was found) and `matched` (that version).
 */
export async function searchAddress(q, { signal, near = LAGOS, limit = 5 } = {}) {
  const text = clean(q)
  if (text.length < 3) return []
  try {
    const found = await lookup({ geo: 'search', q: text }, `${PHOTON}/api/?q=${encodeURIComponent(text)}&lat=${near.lat}&lon=${near.lon}&limit=${limit + 3}&lang=en`, signal)
    const list = found
      .filter((f) => !f.properties?.countrycode || f.properties.countrycode === 'NG')
      .slice(0, limit)
      .map((f) => {
        const d = describe(f.properties)
        return { ...d, label: d.address || f.properties.name, lat: +Number(f.lat).toFixed(6), lng: +Number(f.lng).toFixed(6) }
      })
    return Object.assign(list, { approx: !!found.approx, matched: found.matched || '' })
  } catch { return [] }
}
