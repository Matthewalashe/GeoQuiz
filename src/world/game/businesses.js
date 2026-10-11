import { supabase } from '../../lib/supabase.js'
import { img } from '../../lib/imageOptimizer.js'
import { isLive } from '../../lib/plans.js'
import { toWorld } from '../engine/geo.js'

/**
 * Wanda business listings inside the 3D city.
 * Every approved listing appears on billboards. A listing gets a map pin only when it can be
 * placed: exact coordinates if the listing has them (lat/lng columns), otherwise the area it
 * names: matched against OSM place names, in which case the pin is marked approximate.
 */

// common ways people write areas that differ from the OSM place names
const ALIASES = [
  ['university of lagos', 'Akoka'], ['unilag', 'Akoka'], ['bariga', 'Akoka'], ['ilaje', 'Akoka'],
  ['elegushi', { lat: 6.4235, lng: 3.4770, name: 'Elegushi' }],
  ['lekki phase 1', 'Lekki Phase I'], ['lekki phase one', 'Lekki Phase I'], ['lekki', 'Lekki Phase I'],
  ['v.i', 'Victoria Island'], ['vi lagos', 'Victoria Island'], ['victoria island', 'Victoria Island'],
  ['lagos island', 'Lagos Island'], ['idumota', 'Lagos Island'], ['balogun', 'Lagos Island'], ['marina', 'Lagos Island'], ['broad street', 'Lagos Island'],
  ['ikoyi', 'Ikoyi'], ['obalende', 'Obalende'], ['yaba', 'Yaba'], ['sabo', 'Yaba'], ['ebute metta', 'Ebute Metta'], ['ebute-metta', 'Ebute Metta'],
  ['surulere', 'Surulere'], ['apapa', 'Apapa'], ['ajah', null], ['oniru', 'Victoria Island'], ['ikate', 'Ikate'], ['chevron', 'Chevron'],
  ['osapa', 'Osapa London'], ['agungi', 'Agungi'], ['jakande', 'Jakande'], ['ikota', 'Ikota'], ['vgc', 'Victoria Garden City'],
  ['eko atlantic', 'Eko Atlantic'], ['banana island', 'Banana Island'], ['mushin', 'Mushin'], ['ojuelegba', 'Ojuelegba'], ['makoko', 'Makoko'],
]

// areas outside the 3D city (or whole states) that appear in listings
const OUTSIDE = ['agege', 'ikeja', 'ojo', 'ikorodu', 'abeokuta', 'ogun', 'abuja', 'badagry', 'agbara', 'magboro', 'otta', 'igando', 'okoko', 'ijebu', 'onipanu', 'anthony', 'oshodi', 'ikotun', 'festac', 'ajah', 'ibadan', 'nationwide']
// place names too broad to locate anything
const GENERIC = new Set(['lagos'])

let cache = null

export async function loadBusinesses(meta) {
  if (cache) return cache
  const { data: rows, error } = await supabase.from('business_listings').select('*').eq('status', 'approved')
  if (error) { console.warn('[Wanda World] business listings unavailable:', error.message); return (cache = []) }
  const data = (rows || []).filter(isLive)
  const places = new Map(meta.places.map((p) => [p.name.toLowerCase(), p]))
  const b = meta.bounds
  const inside = (w) => w.x > b.minX + 50 && w.x < b.maxX - 50 && w.z > b.minZ + 50 && w.z < b.maxZ - 50
  cache = (data || []).map((r) => {
    const photos = Array.isArray(r.photos) ? r.photos.filter((p) => typeof p === 'string') : []
    const biz = {
      id: r.id, name: (r.name || '').split(';')[0].trim(), category: r.trade || r.category || '', area: r.area || '', address: r.address || '',
      description: r.description || '', logo: img(r.logo_url, 256) || null, photo: img(photos[0], 640) || null, featured: !!r.is_featured,
      products: Array.isArray(r.products) ? r.products.filter((p) => typeof p === 'string' && p.trim()) : [], whatsapp: r.whatsapp || null, phone: r.phone || null,
      pos: null, approx: false, placeName: null,
    }
    const lat = Number(r.lat ?? r.latitude), lng = Number(r.lng ?? r.longitude)
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat && lng) {
      const w = toWorld(lat, lng)
      if (inside(w)) biz.pos = w
    } else {
      const text = `${biz.area} ${biz.address}`.toLowerCase()
      // an address in a place we don't model (e.g. Agege, Ogun State) must not be pinned somewhere else
      if (OUTSIDE.some((w) => new RegExp(`\b${w}\b`).test(text))) return biz
      let hit = null
      for (const [needle, target] of ALIASES) {
        if (!text.includes(needle)) continue
        if (target === null) break // known area outside the 3D city
        hit = typeof target === 'string' ? places.get(target.toLowerCase()) : target
        if (hit) break
      }
      if (!hit) for (const [name, p] of places) if (!GENERIC.has(name) && name.length > 3 && new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(text)) { hit = p; break }
      if (hit) {
        const w = toWorld(hit.lat, hit.lng)
        if (inside(w)) { biz.pos = w; biz.approx = true; biz.placeName = hit.name }
      }
    }
    return biz
  }).filter((x) => x.name)
  return cache
}

/**
 * Adverts booked through Admin → World Billboards (cms_world_ads). Returns the live ones:
 * published, active and inside their date window. Missing table → no ads (not an error).
 */
export async function loadWorldAds() {
  const { data, error } = await supabase.from('cms_world_ads').select('*').eq('status', 'published').eq('active', true)
  if (error) { if (error.code !== '42P01' && error.code !== 'PGRST205') console.warn('[Wanda World] world ads unavailable:', error.message); return [] }
  const today = new Date().toISOString().slice(0, 10)
  return (data || [])
    .filter((a) => (!a.starts_at || a.starts_at <= today) && (!a.ends_at || a.ends_at >= today))
    .map((a) => ({
      id: `ad-${a.id}`, adId: a.id, cms: true, name: a.title, category: a.subtitle || '', area: '',
      logo: a.full_artwork ? null : img(a.image, 256) || null, artwork: a.full_artwork ? img(a.image, 1280) || null : null,
      color: a.color || undefined, cta: a.cta || 'Tap to visit', link: a.link || null, businessId: a.business_id || null,
      placement: a.placement || 'rotation', weight: Math.max(1, Math.min(10, a.weight || 1)),
      lat: a.lat, lng: a.lng, heading: a.heading,
    }))
}

/** Count an impression or a tap on a CMS advert (fire-and-forget). */
export function trackAd(ad, kind) {
  if (!ad?.cms) return
  supabase.rpc('world_ad_event', { ad_id: ad.adId, kind }).then(() => {}, () => {})
}

/** Wanda's own adverts, mixed in so billboards never all repeat the same few listings. */
export const HOUSE_ADS = [
  { id: 'house-list', house: true, name: 'List your business on Wanda', category: 'Get seen by players across Lagos', cta: 'wanda › list-your-business', link: '/list-your-business', color: '#0f1419', accent: '#f5c518' },
  { id: 'house-trivia', house: true, name: 'How well do you know Naija?', category: 'Play Wanda Trivia: 3,000+ questions', cta: 'wanda › play', link: '/play', color: '#0e7c66', accent: '#ffffff' },
  { id: 'house-pass', house: true, name: 'Wanda Pass', category: 'Events, tickets & RSVPs in Lagos', cta: 'wanda › pass', link: '/pass', color: '#4f46e5', accent: '#ffffff' },
]
