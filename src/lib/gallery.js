import { supabase } from './supabase.js'
import { compressImage } from './imageOptimizer.js'

// ═══════════════════════════════════════════════════════════════════
// GALLERY SERVICE LAYER
// Supports: 16 images, 2 videos (2MB max), 2 PDFs (1MB max)
// ═══════════════════════════════════════════════════════════════════

const LIMITS = {
  image: { max: 16, maxSize: 25 * 1024 * 1024 },     // photos are compressed before upload, so phone-size originals are fine
  video: { max: 2, maxSize: 2 * 1024 * 1024 },        // 2MB per video
  pdf:   { max: 2, maxSize: 1 * 1024 * 1024 },         // 1MB per PDF
}

const ACCEPTED_TYPES = {
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  video: ['video/mp4', 'video/webm', 'video/quicktime'],
  pdf:   ['application/pdf'],
}

/**
 * Detect file type category from MIME type.
 */
const EXT_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', pdf: 'application/pdf' }

/** Some phones hand over files with an empty MIME type; fall back to the extension. */
export function mimeOf(file) {
  return file?.type || EXT_TYPES[String(file?.name || '').split('.').pop().toLowerCase()] || ''
}

export function getFileCategory(mimeType) {
  if (ACCEPTED_TYPES.image.includes(mimeType)) return 'image'
  if (ACCEPTED_TYPES.video.includes(mimeType)) return 'video'
  if (ACCEPTED_TYPES.pdf.includes(mimeType)) return 'pdf'
  return null
}

/**
 * Validate a file before upload.
 * Returns { valid: boolean, error?: string }
 */
export function validateGalleryFile(file, currentCounts = { image: 0, video: 0, pdf: 0 }) {
  const type = mimeOf(file)
  if (/heic|heif/i.test(type) || /\.(heic|heif)$/i.test(file.name || '')) {
    return { valid: false, error: 'iPhone HEIC photos are not supported yet. Share the photo as JPG, or set Camera > Formats > Most Compatible.' }
  }
  const category = getFileCategory(type)
  if (!category) return { valid: false, error: 'Please choose a photo (JPG, PNG, WebP), a short video (MP4) or a PDF.' }

  const limit = LIMITS[category]
  if (file.size > limit.maxSize) {
    const maxMB = (limit.maxSize / (1024 * 1024)).toFixed(0)
    return { valid: false, error: `${category} files must be under ${maxMB}MB. This file is ${(file.size / (1024 * 1024)).toFixed(1)}MB.` }
  }

  if ((currentCounts[category] || 0) >= limit.max) {
    return { valid: false, error: `Maximum ${limit.max} ${category} files allowed. Delete some to add more.` }
  }

  return { valid: true }
}

/**
 * Get gallery limits info.
 */
export function getGalleryLimits() {
  return { ...LIMITS }
}

/**
 * Get all gallery posts for a listing.
 */
export async function getGalleryPosts(listingId) {
  if (!supabase || !listingId) return []

  const { data, error } = await supabase
    .from('gallery_posts')
    .select('*')
    .eq('listing_id', listingId)
    .order('created_at', { ascending: false })

  if (error) { console.error('getGalleryPosts:', error.message); return [] }
  // Normalize: some rows may have image_url instead of file_url (old schema)
  return (data || []).map(p => ({
    ...p,
    file_url: p.file_url || p.image_url || null,
    file_type: p.file_type || 'image',
  }))
}

/**
 * Get current file counts for a listing (for validation).
 */
export async function getFileCounts(listingId) {
  const posts = await getGalleryPosts(listingId)
  const counts = { image: 0, video: 0, pdf: 0 }
  posts.forEach(p => { counts[p.file_type] = (counts[p.file_type] || 0) + 1 })
  return counts
}

/**
 * Upload a gallery file (image/video/pdf) and create a gallery_posts row.
 */
export async function uploadGalleryFile(listingId, userId, file, caption = '') {
  if (!supabase || !listingId || !userId || !file) return null

  const category = getFileCategory(mimeOf(file))
  if (!category) throw new Error('Please choose a photo, a short video or a PDF.')
  if (category === 'image') file = await compressImage(file, { maxWidth: 1600, maxHeight: 1600 })

  // Upload to Supabase storage
  const ext = file.name.split('.').pop()?.toLowerCase() || 'bin'
  const path = `gallery/${listingId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`

  const { error: uploadErr } = await supabase.storage
    .from('media')
    .upload(path, file, { cacheControl: '3600', upsert: false })

  if (uploadErr) throw new Error(`Upload failed: ${uploadErr.message}`)

  // Get public URL
  const { data: urlData } = supabase.storage.from('media').getPublicUrl(path)
  const fileUrl = urlData?.publicUrl

  if (!fileUrl) throw new Error('Failed to get public URL')

  // Insert gallery_posts row
  const { data, error } = await supabase
    .from('gallery_posts')
    .insert({
      listing_id: listingId,
      user_id: userId,
      file_url: fileUrl,
      file_type: category,
      caption: caption.trim().slice(0, 300) || null,
      file_size_bytes: file.size,
    })
    .select()
    .single()

  if (error) throw new Error(`Failed to save gallery post: ${error.message}`)
  return data
}

/**
 * Delete a gallery post (owner only).
 */
export async function deleteGalleryPost(postId) {
  if (!supabase || !postId) return false

  // Get the post first to find the storage path
  const { data: post } = await supabase
    .from('gallery_posts')
    .select('file_url')
    .eq('id', postId)
    .single()

  // Delete from database
  const { error } = await supabase
    .from('gallery_posts')
    .delete()
    .eq('id', postId)

  if (error) { console.error('deleteGalleryPost:', error.message); return false }

  // Try to delete from storage (non-fatal)
  if (post?.file_url) {
    try {
      const url = new URL(post.file_url)
      const storagePath = url.pathname.split('/media/')[1]
      if (storagePath) {
        await supabase.storage.from('media').remove([storagePath])
      }
    } catch (e) { console.warn('Storage cleanup failed:', e.message) }
  }

  return true
}

/**
 * Update a gallery post's caption.
 */
export async function updateGalleryCaption(postId, caption) {
  if (!supabase || !postId) return false

  const { error } = await supabase
    .from('gallery_posts')
    .update({ caption: caption.trim().slice(0, 300) || null })
    .eq('id', postId)

  if (error) { console.error('updateGalleryCaption:', error.message); return false }
  return true
}

/**
 * Toggle like on a gallery post.
 * Returns { liked: boolean, count: number }
 */
export async function toggleLike(postId, userId) {
  if (!supabase || !postId || !userId) return { liked: false, count: 0 }

  // Check if already liked
  const { data: existing } = await supabase
    .from('gallery_likes')
    .select('id')
    .eq('post_id', postId)
    .eq('user_id', userId)
    .maybeSingle()

  if (existing) {
    // Unlike
    await supabase.from('gallery_likes').delete().eq('id', existing.id)
    const count = await getLikeCount(postId)
    return { liked: false, count }
  } else {
    // Like
    await supabase.from('gallery_likes').insert({ post_id: postId, user_id: userId })
    const count = await getLikeCount(postId)
    return { liked: true, count }
  }
}

/**
 * Get like count for a post.
 */
export async function getLikeCount(postId) {
  if (!supabase || !postId) return 0
  const { count } = await supabase
    .from('gallery_likes')
    .select('id', { count: 'exact', head: true })
    .eq('post_id', postId)
  return count || 0
}

/**
 * Get like counts for multiple posts (batch).
 */
export async function getLikeCounts(postIds) {
  if (!supabase || !postIds?.length) return {}

  const { data } = await supabase
    .from('gallery_likes')
    .select('post_id')
    .in('post_id', postIds)

  const counts = {}
  postIds.forEach(id => { counts[id] = 0 })
  data?.forEach(l => { counts[l.post_id] = (counts[l.post_id] || 0) + 1 })
  return counts
}

/**
 * Check which posts a user has liked (batch).
 */
export async function getUserLikes(userId, postIds) {
  if (!supabase || !userId || !postIds?.length) return new Set()

  const { data } = await supabase
    .from('gallery_likes')
    .select('post_id')
    .eq('user_id', userId)
    .in('post_id', postIds)

  return new Set((data || []).map(l => l.post_id))
}
