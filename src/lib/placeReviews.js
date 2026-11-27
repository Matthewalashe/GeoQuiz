// Ratings and comments on places (cms_listings), like films: 1 to 5 stars and a few lines, one per
// person per place (a second time replaces it). See supabase/update-2026-11-27-getaways-places.sql.
import { supabase } from './supabase.js'

/** A place's reviews, newest first, with who wrote them, and the average. */
export async function placeReviews(placeId) {
  if (!supabase || !placeId) return { reviews: [], average: null, count: 0 }
  const { data, error } = await supabase.from('place_reviews').select('id, user_id, rating, body, created_at')
    .eq('place_id', placeId).order('created_at', { ascending: false }).limit(100)
  if (error) return { reviews: [], average: null, count: 0, missing: /relation|does not exist/i.test(error.message) }
  const ids = [...new Set((data || []).map((r) => r.user_id))]
  const { data: people } = ids.length ? await supabase.from('profiles').select('id, username, full_name, avatar_url').in('id', ids) : { data: [] }
  const byId = Object.fromEntries((people || []).map((p) => [p.id, p]))
  const reviews = (data || []).map((r) => ({ ...r, profiles: byId[r.user_id] || null }))
  const count = reviews.length
  const average = count ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10 : null
  return { reviews, average, count }
}

/** Rate (and optionally comment on) a place; a second time replaces your review. */
export async function savePlaceReview(placeId, userId, { rating, body }) {
  const row = { place_id: placeId, user_id: userId, rating, body: String(body || '').trim().slice(0, 1000) || null, updated_at: new Date().toISOString() }
  const { error } = await supabase.from('place_reviews').upsert(row, { onConflict: 'place_id,user_id' })
  if (error) throw new Error(/policy|row-level|auth/i.test(error.message) ? 'Sign in again to post your review.' : 'Your review didn’t save. Try again.')
}

export async function deletePlaceReview(id) {
  const { error } = await supabase.from('place_reviews').delete().eq('id', id)
  if (error) throw new Error('That didn’t delete. Try again.')
}
