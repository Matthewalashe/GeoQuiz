/**
 * Every place on Wanda, the same list Explore and Discovery show: published places (cms_listings)
 * and approved businesses (business_listings), each with its groups and search text.
 */
import { supabase } from './supabase.js'

/** What a business does, in a few words: its sub-category, else its trade ("Wig maker"), else its category. */
export const businessKind = (b) => b?.subcategory
  || (b?.trade ? b.trade.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) : null)
  || (b?.category && b.category !== 'handyman' ? b.category : null)
  || 'Business'
import { parseStringArray } from './cms.js'
import { isLive, isVerified, isBoosted, dealActive } from './plans.js'
import { dailyShuffle } from './daily.js'
import { groupsOf, searchText } from './categories.js'
import { stateOf, stateInfo } from './states.js'

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export async function loadPlaces() {
  if (!supabase) throw new Error('Wanda is not connected right now.')
  const [cms, biz] = await Promise.all([
    supabase.from('cms_listings').select('*').eq('status', 'published')
      .order('is_featured', { ascending: false, nullsFirst: false }).order('sort_order', { ascending: true, nullsFirst: false }).order('name'),
    supabase.from('business_listings').select('*').eq('status', 'approved').order('name'),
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
      subcategory: businessKind(b),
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
    const state = stateOf(l)
    // the state's name is searchable too ("abuja", "taraba")
    return { ...l, state, groups, search: `${searchText(l)} ${state.toLowerCase()} ${stateInfo(state)?.label.toLowerCase() || ''}`, boosted: isBoosted(l), verified: isVerified(l), deal: dealActive(l) ? l.deal : null }
  })
  // boosted shops first (a fresh order each day, so each gets the top spot), then verified ones,
  // then places with a photo, then the rest; within each, a fresh order every day rather than A to Z
  const rank = (l) => (l.boosted ? 0 : l.verified ? 1 : l.photos.length ? 2 : 3)
  return [0, 1, 2, 3].flatMap((r) => dailyShuffle(all.filter((l) => rank(l) === r), r ? `places${r}` : 'boosts'))
}
