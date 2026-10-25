/**
 * The Marketplace: products from shops that confirmed they sell what's made in Nigeria or by
 * Nigerians. Each product has a photo and a price; verified shops come first.
 */
import { supabase } from './supabase.js'
import { isLive, isVerified, isBoosted } from './plans.js'
import { readyProducts } from './completeness.js'
import { groupsOf } from './categories.js'
import { dailyShuffle } from './daily.js'

export const shopPath = (l) => (l.verified_brand && l.brand_slug ? `/brand/${l.brand_slug}` : `/business/${l.id}`)

/** Every product for sale, flattened, with its shop. */
export async function loadMarket() {
  if (!supabase) return []
  const cols = 'id, name, category, subcategory, area, logo_url, catalog, accepts_payments, verified_until, verified_brand, brand_slug, boost_until, status, listing_type, description, made_in_nigeria'
  let { data, error } = await supabase.from('business_listings').select(cols).eq('status', 'approved').eq('made_in_nigeria', true).not('catalog', 'is', null)
  // before the Made in Nigeria column exists (update-2026-10-26.sql), show the catalogues there are
  if (error && /made_in_nigeria/.test(error.message)) ({ data, error } = await supabase.from('business_listings').select(cols.replace(', made_in_nigeria', '')).eq('status', 'approved').not('catalog', 'is', null))
  if (error) throw error
  const shops = (data || []).filter(isLive)
  const rank = (s) => (isBoosted(s) ? 0 : isVerified(s) ? 1 : 2)
  const ordered = [...shops].sort((a, b) => rank(a) - rank(b))
  const items = []
  for (const s of ordered) {
    const shop = { id: s.id, name: s.name, area: s.area, logo_url: s.logo_url, verified: isVerified(s), accepts_payments: !!s.accepts_payments, path: shopPath(s), groups: groupsOf(s), made_in_nigeria: !!s.made_in_nigeria }
    for (const p of readyProducts(s.catalog)) if (p.in_stock !== false) items.push({ ...p, key: `${s.id}:${p.id || p.name}`, shop })
  }
  // within each rank, a fresh order every day so every maker gets seen
  const byRank = [0, 1, 2].map((r) => items.filter((i) => rank(shops.find((s) => s.id === i.shop.id)) === r))
  return byRank.flatMap((list, r) => dailyShuffle(list, `market${r}`))
}
