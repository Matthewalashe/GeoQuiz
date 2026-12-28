// Photos and reviews on places (cms_listings), with XP. Same shape as eventMoments.js so the
// Photos and reviews section works for both. See supabase/update-2026-12-28d-place-moments.sql.
import { supabase } from './supabase.js'
import { uploadPostImage } from './sellerPosts.js'

const missingFn = (e) => /PGRST202|42883|schema cache|does not exist/i.test(`${e?.code} ${e?.message}`)
const REASONS = {
  not_signed_in: 'Sign in to add to this place.',
  not_open: 'This place isn’t taking photos or reviews.',
  bad_photo: 'That photo didn’t upload. Try again.',
  limit: 'You’ve added 10 photos to this place.',
  rating: 'Choose from 1 to 5 stars.',
}
const fail = (data) => new Error(REASONS[data?.reason] || 'That didn’t save. Try again.')

export const placeMoments = {
  /** { open, rating, count, reviews, photos }, or null before the database update. */
  async get(placeId) {
    if (!supabase || !placeId) return null
    const { data, error } = await supabase.rpc('place_moments', { p_place: placeId })
    if (error) { if (missingFn(error)) return null; throw error }
    return data
  },
  /** Add or change your review. Resolves the XP it earned. */
  async saveReview(placeId, rating, body) {
    const { data, error } = await supabase.rpc('place_review_save', { p_place: placeId, p_rating: rating, p_body: body || null })
    if (error) throw new Error('That didn’t save. Check your connection and try again.')
    if (!data?.success) throw fail(data)
    return data.xp || 0
  },
  async deleteReview(placeId, userId) {
    const { error } = await supabase.from('place_reviews').delete().eq('place_id', placeId).eq('user_id', userId)
    if (error) throw new Error('That didn’t delete. Try again.')
  },
  /** Upload one photo and add it to the place. Resolves the XP it earned. */
  async addPhoto(placeId, userId, file) {
    const url = await uploadPostImage(userId, file)
    const { data, error } = await supabase.rpc('place_photo_add', { p_place: placeId, p_url: url, p_caption: null })
    if (error) throw new Error('That didn’t save. Check your connection and try again.')
    if (!data?.success) throw fail(data)
    return data.xp || 0
  },
  async deletePhoto(id) {
    const { error } = await supabase.from('place_photos').delete().eq('id', id)
    if (error) throw new Error('That didn’t delete. Try again.')
  },
}
