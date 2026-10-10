import { supabase } from './supabase.js'

// ═══════════════════════════════════════════
// SELLER POSTS SERVICE
// Any authenticated user can post updates.
// Posts expire after 24 hours unless saved to portfolio.
// ═══════════════════════════════════════════

/**
 * Fetch profile data for a list of user IDs.
 * Done separately because seller_posts FK points to auth.users, not profiles.
 */
async function fetchProfiles(userIds) {
  if (!supabase || !userIds?.length) return {}
  const unique = [...new Set(userIds)]
  const { data } = await supabase
    .from('profiles')
    .select('id, username, avatar_url, full_name')
    .in('id', unique)
  const map = {}
  ;(data || []).forEach(p => { map[p.id] = p })
  return map
}

/**
 * Attach profile data to posts array.
 */
async function attachProfiles(posts) {
  if (!posts?.length) return posts
  const userIds = posts.map(p => p.user_id).filter(Boolean)
  const profileMap = await fetchProfiles(userIds)
  return posts.map(p => ({
    ...p,
    profiles: profileMap[p.user_id] || null,
  }))
}

/**
 * Get all visible posts for a business listing.
 */
export async function getPostsByListing(listingId) {
  if (!supabase || !listingId) return []
  const { data, error } = await supabase
    .from('seller_posts')
    .select('*')
    .eq('listing_id', listingId)
    .order('created_at', { ascending: false })
  if (error) { console.error('getPostsByListing:', error.message); return [] }
  return attachProfiles(data || [])
}

/**
 * Get recent posts across all users (for Explore/Landing feed).
 */
export async function getRecentPosts(limit = 10) {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('seller_posts')
    .select('*, business_listings:listing_id(id, name, logo_url, photos, area, category)')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) {
    console.error('getRecentPosts join failed, trying simple query:', error.message)
    const { data: fallback, error: err2 } = await supabase
      .from('seller_posts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit)
    if (err2) { console.error('getRecentPosts fallback:', err2.message); return [] }
    const fallbackPosts = await attachProfiles(fallback || [])
    const oneDayAgoFb = Date.now() - 24 * 60 * 60 * 1000
    return fallbackPosts.filter(p => new Date(p.created_at).getTime() > oneDayAgoFb)
  }
  const posts = await attachProfiles(data || [])
  const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000
  return posts.filter(p => new Date(p.created_at).getTime() > oneDayAgo)
}

/**
 * Get all posts by a specific user (for Dashboard).
 */
export async function getMyPosts(userId) {
  if (!supabase || !userId) return []
  const { data, error } = await supabase
    .from('seller_posts')
    .select('*, business_listings:listing_id(id, name, logo_url, area)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) {
    console.error('getMyPosts join failed, trying simple:', error.message)
    const { data: fallback, error: err2 } = await supabase
      .from('seller_posts')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (err2) { console.error('getMyPosts fallback:', err2.message); return [] }
    return fallback || []
  }
  return attachProfiles(data || [])
}

/**
 * Get ALL posts by a user (no time filter, for profile page).
 */
export async function getProfilePosts(userId) {
  if (!supabase || !userId) return []
  const { data, error } = await supabase
    .from('seller_posts')
    .select('*, business_listings:listing_id(id, name, logo_url, area)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) {
    const { data: fallback, error: err2 } = await supabase
      .from('seller_posts')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (err2) { console.error('getProfilePosts:', err2.message); return [] }
    return attachProfiles(fallback || [])
  }
  return attachProfiles(data || [])
}

/**
 * Get portfolio posts (saved permanently) for a user.
 */
export async function getPortfolioPosts(userId) {
  if (!supabase || !userId) return []
  const { data, error } = await supabase
    .from('seller_posts')
    .select('*, business_listings:listing_id(id, name, logo_url, area)')
    .eq('user_id', userId)
    .eq('saved_to_portfolio', true)
    .order('created_at', { ascending: false })
  if (error) { console.error('getPortfolioPosts:', error.message); return [] }
  return data || []
}

/**
 * Create a new post.
 * listingId is optional. Users without businesses can post personal updates.
 */
export async function createPost({ listingId = null, userId, body, imageUrl = null }) {
  if (!supabase || !userId || !body?.trim()) return null
  const row = {
    user_id: userId,
    type: 'update',
    body: body.trim().slice(0, 500),
    image_url: imageUrl,
    expires_at: new Date(Date.now() + 100 * 365 * 24 * 60 * 60 * 1000).toISOString(),
  }
  if (listingId) row.listing_id = listingId
  const { data, error } = await supabase
    .from('seller_posts')
    .insert(row)
    .select()
    .single()
  if (error) {
    // If listing_id NOT NULL constraint fails, auto-fetch user's first listing
    if (error.message?.includes('null') || error.code === '23502') {
      console.warn('createPost: listing_id required, fetching user listing...')
      const { data: listings } = await supabase
        .from('business_listings')
        .select('id')
        .eq('submitted_by', userId)
        .limit(1)
      if (listings?.[0]) {
        row.listing_id = listings[0].id
        const { data: retry, error: retryErr } = await supabase
          .from('seller_posts')
          .insert(row)
          .select()
          .single()
        if (retryErr) { console.error('createPost retry:', retryErr.message); return null }
        return retry
      }
      console.error('createPost: No listing found. You need a business listing to post.')
      return null
    }
    console.error('createPost:', error.message)
    return null
  }
  return data
}

/**
 * Toggle saved_to_portfolio on a post.
 */
export async function togglePortfolio(postId, saved) {
  if (!supabase || !postId) return false
  const { error } = await supabase
    .from('seller_posts')
    .update({ saved_to_portfolio: saved })
    .eq('id', postId)
  if (error) { console.error('togglePortfolio:', error.message); return false }
  return true
}

/**
 * Delete a post (owner only, enforced by RLS).
 */
export async function deletePost(postId) {
  if (!supabase || !postId) return false
  const { error } = await supabase
    .from('seller_posts')
    .delete()
    .eq('id', postId)
  if (error) { console.error('deletePost:', error.message); return false }
  return true
}

/**
 * Upload an image for a post.
 */
export async function uploadPostImage(userId, file) {
  if (!supabase || !userId || !file) return null
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const path = `posts/${userId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage
    .from('media')
    .upload(path, file, { cacheControl: '3600', upsert: false })
  if (error) { console.error('uploadPostImage:', error.message); return null }
  const { data: urlData } = supabase.storage.from('media').getPublicUrl(path)
  return urlData?.publicUrl || null
}

/** Format relative time. */
export function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

/** Format expiry countdown. */
export function expiresIn(dateStr) {
  if (!dateStr) return ''
  const diff = new Date(dateStr).getTime() - Date.now()
  if (diff <= 0) return 'Expired'
  const hours = Math.floor(diff / 3600000)
  const mins = Math.floor((diff % 3600000) / 60000)
  if (hours > 0) return `${hours}h ${mins}m left`
  return `${mins}m left`
}
