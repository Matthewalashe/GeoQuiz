import { supabase } from './supabase.js'
import { compressImage } from './imageOptimizer.js'
import { mimeOf } from './gallery.js'

// ═══════════════════════════════════════════
// UPDATES (seller_posts)
// Anyone signed in can post: text, an optional photo, and optionally the shop it's about.
// Updates stay up; the newest ones show as stories on Home.
// ═══════════════════════════════════════════

const PAGE = 20

/** Author profiles, fetched separately because seller_posts.user_id points at auth.users. */
async function attachProfiles(posts) {
  if (!posts?.length) return posts || []
  const ids = [...new Set(posts.map((p) => p.user_id).filter(Boolean))]
  const { data } = ids.length
    ? await supabase.from('profiles').select('id, username, avatar_url, full_name, verified').in('id', ids)
    : { data: [] }
  const map = Object.fromEntries((data || []).map((p) => [p.id, p]))
  return posts.map((p) => ({ ...p, profiles: map[p.user_id] || null }))
}

/** seller_posts with their shop; falls back to the bare rows if the join isn't available. */
async function select(build) {
  let { data, error } = await build(supabase.from('seller_posts').select('*, business_listings:listing_id(*)'))
  if (error) ({ data, error } = await build(supabase.from('seller_posts').select('*')))
  if (error) throw new Error('Updates could not load. Check your connection and try again.')
  return attachProfiles(data || [])
}

/**
 * A page of updates, newest first. Pass the last post's created_at as `before` for the next page.
 * Filter by `userId` (a profile) or `listingId` (a shop).
 */
export async function getFeed({ before = null, limit = PAGE, userId = null, listingId = null } = {}) {
  if (!supabase) return []
  return select((q) => {
    q = q.order('created_at', { ascending: false }).limit(limit)
    if (before) q = q.lt('created_at', before)
    if (userId) q = q.eq('user_id', userId)
    if (listingId) q = q.eq('listing_id', listingId)
    return q
  })
}

/** One update, for /updates/:id. Resolves null when it was deleted. */
export async function getPost(id) {
  if (!supabase || !id) return null
  const rows = await select((q) => q.eq('id', id).limit(1))
  return rows[0] || null
}

/** Which of these updates the person has liked, in one request. */
export async function getLikedIds(postIds, userId) {
  if (!supabase || !userId || !postIds?.length) return new Set()
  const { data } = await supabase.from('post_likes').select('post_id').eq('user_id', userId).in('post_id', postIds)
  return new Set((data || []).map((r) => r.post_id))
}

// Older names still used around the app
export const getRecentPosts = (limit = 12) => getFeed({ limit }).catch(() => [])
export const getProfilePosts = (userId) => getFeed({ userId, limit: 50 }).catch(() => [])
export const getPostsByListing = (listingId) => getFeed({ listingId, limit: 50 }).catch(() => [])

/** Post an update. Throws an Error with a message people can act on. */
export async function createPost({ listingId = null, userId, body, imageUrl = null }) {
  if (!supabase) throw new Error('Wanda is offline right now. Try again in a moment.')
  if (!userId) throw new Error('Sign in to post an update.')
  const text = (body || '').trim().slice(0, 500)
  if (!text && !imageUrl) throw new Error('Write something or add a photo.')
  const row = {
    user_id: userId,
    type: 'update',
    body: text,
    image_url: imageUrl,
    // the table expects an expiry; updates stay up
    expires_at: new Date(Date.now() + 100 * 365 * 864e5).toISOString(),
  }
  if (listingId) row.listing_id = listingId
  const { data, error } = await supabase.from('seller_posts').insert(row).select().single()
  if (error) {
    if (/row-level security|permission/i.test(error.message)) throw new Error('Your session has ended. Sign in again to post.')
    throw new Error('Your update didn’t post. Check your connection and try again.')
  }
  return data
}

/** Delete your update (row security only lets the author delete). */
export async function deletePost(postId) {
  if (!supabase || !postId) return false
  const { error } = await supabase.from('seller_posts').delete().eq('id', postId)
  return !error
}

/** Check a photo before posting. Returns an error message, or null when it's fine. */
export function checkPostImage(file) {
  const type = mimeOf(file)
  if (/heic|heif/i.test(type) || /\.(heic|heif)$/i.test(file?.name || '')) {
    return 'iPhone HEIC photos are not supported yet. Share the photo as JPG, or set Camera > Formats > Most Compatible.'
  }
  if (!type.startsWith('image/')) return 'Choose a photo (JPG, PNG or WebP).'
  if (file.size > 25 * 1024 * 1024) return 'That photo is over 25MB. Choose a smaller one.'
  return null
}

/** Shrink and upload a photo for an update; resolves its public URL. */
export async function uploadPostImage(userId, file) {
  if (!supabase || !userId || !file) throw new Error('Sign in to add a photo.')
  const small = await compressImage(file)
  const ext = (small.name.split('.').pop() || 'jpg').toLowerCase()
  const path = `posts/${userId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage.from('media').upload(path, small, { cacheControl: '31536000', upsert: false, contentType: mimeOf(small) || 'image/jpeg' })
  if (error) throw new Error('The photo didn’t upload. Check your connection and try again.')
  return supabase.storage.from('media').getPublicUrl(path).data?.publicUrl
}

/** "now", "5m", "3h", "2d", then a date. */
export function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d`
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
}

/** The public link for an update (it has its own preview when shared). */
export const postUrl = (id) => `${window.location.origin}/updates/${id}`
