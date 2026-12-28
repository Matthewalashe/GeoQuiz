// Photos and reviews on an event from the people who were there (see update-2026-12-28-event-moments.sql).
import { supabase } from './supabase.js'
import { uploadPostImage } from './sellerPosts.js'

const missingFn = (e) => /PGRST202|42883|schema cache|does not exist/i.test(`${e?.code} ${e?.message}`)
const REASONS = {
  not_signed_in: 'Sign in to add to this event.',
  not_open: 'Photos and reviews open once the event starts.',
  bad_photo: 'That photo didn’t upload. Try again.',
  limit: 'You’ve added 10 photos to this event.',
  rating: 'Choose from 1 to 5 stars.',
}
const fail = (data) => new Error(REASONS[data?.reason] || 'That didn’t save. Try again.')

/** { open, rating, count, reviews, photos }, or null before the database update. */
export async function getMoments(eventId) {
  if (!supabase || !eventId) return null
  const { data, error } = await supabase.rpc('event_moments', { p_event: eventId })
  if (error) { if (missingFn(error)) return null; throw error }
  return data
}

/** Add or change your review. Resolves the XP it earned (0 after the first time). */
export async function saveReview(eventId, rating, body) {
  const { data, error } = await supabase.rpc('event_review_save', { p_event: eventId, p_rating: rating, p_body: body || null })
  if (error) throw new Error('That didn’t save. Check your connection and try again.')
  if (!data?.success) throw fail(data)
  return data.xp || 0
}

export async function deleteReview(eventId, userId) {
  const { error } = await supabase.from('event_reviews').delete().eq('event_id', eventId).eq('user_id', userId)
  if (error) throw new Error('That didn’t delete. Try again.')
}

/** Upload one photo and add it to the event. Resolves the XP it earned. */
export async function addPhoto(eventId, userId, file) {
  const url = await uploadPostImage(userId, file)
  const { data, error } = await supabase.rpc('event_photo_add', { p_event: eventId, p_url: url, p_caption: null })
  if (error) throw new Error('That didn’t save. Check your connection and try again.')
  if (!data?.success) throw fail(data)
  return data.xp || 0
}

export async function deletePhoto(id) {
  const { error } = await supabase.from('event_photos').delete().eq('id', id)
  if (error) throw new Error('That didn’t delete. Try again.')
}
