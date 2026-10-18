// Addresses ⇄ map points, from OpenStreetMap data via Photon (komoot), which allows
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

/** The address at a map point. Resolves { address, area } or null. */
export async function reverseGeocode(lat, lng, signal) {
  try {
    const r = await fetch(`${PHOTON}/reverse?lat=${lat}&lon=${lng}&lang=en&limit=1`, { signal })
    if (!r.ok) return null
    const j = await r.json()
    const f = j.features?.[0]
    return f ? describe(f.properties) : null
  } catch { return null }
}

/** Places matching what's typed, nearest Lagos first. [{ label, address, area, lat, lng }] */
export async function searchAddress(q, { signal, near = LAGOS, limit = 5 } = {}) {
  const text = clean(q)
  if (text.length < 3) return []
  try {
    const r = await fetch(`${PHOTON}/api/?q=${encodeURIComponent(text)}&lat=${near.lat}&lon=${near.lon}&limit=${limit + 3}&lang=en`, { signal })
    if (!r.ok) return []
    const j = await r.json()
    return (j.features || [])
      .filter((f) => !f.properties?.countrycode || f.properties.countrycode === 'NG')
      .slice(0, limit)
      .map((f) => {
        const d = describe(f.properties)
        const [lng, lat] = f.geometry.coordinates
        return { ...d, label: d.address || f.properties.name, lat: +lat.toFixed(6), lng: +lng.toFixed(6) }
      })
  } catch { return [] }
}
