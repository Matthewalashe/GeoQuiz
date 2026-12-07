import { supabase } from './supabase.js'
import { preparePhoto, photoExt, HEIC_ERROR } from './imageOptimizer.js'
import { mimeOf } from './gallery.js'
import { uploadError } from './upload.js'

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
    ? await supabase.from('profiles').select('id, username, avatar_url, full_name, verified, role').in('id', ids)
    : { data: [] }
  const map = Object.fromEntries((data || []).map((p) => [p.id, p]))
  return posts.map((p) => ({ ...p, profiles: map[p.user_id] || null }))
}

// An installed app left in the background can wake with an expired sign-in: refresh it once and retry.
const staleSession = (e) => /jwt|expired|invalid.*token|401/i.test(e?.message || '')
async function refreshed() { try { return !(await supabase.auth.refreshSession()).error } catch { return false } }

/** seller_posts with their shop; falls back to the bare rows if the join isn't available. */
async function select(build) {
  let { data, error } = await build(supabase.from('seller_posts').select('*, business_listings:listing_id(*)'))
  if (error && staleSession(error) && await refreshed()) ({ data, error } = await build(supabase.from('seller_posts').select('*, business_listings:listing_id(*)')))
  if (error) ({ data, error } = await build(supabase.from('seller_posts').select('*')))
  if (error) throw new Error('Updates could not load. Check your connection and try again.')
  return attachPolls(await attachProfiles(data || []))
}

/** Polls (see update-2026-11-05-polls.sql): the choices, when it ends, the counts and your own vote. */
let pollsOff = false // until the polls SQL runs, ask once and stop
async function attachPolls(posts) {
  if (!posts?.length || pollsOff) return posts || []
  const ids = posts.map((p) => p.id)
  const [{ data: polls }, { data: res }] = await Promise.all([
    supabase.from('post_polls').select('post_id, options, ends_at').in('post_id', ids).then((r) => { if (r.error && /schema cache|does not exist|404/i.test(r.error.message + r.status)) pollsOff = true; return r }, () => ({ data: null })),
    supabase.rpc('poll_results', { p_posts: ids }).then((r) => r, () => ({ data: null })),
  ])
  if (!polls?.length) return posts
  const counts = Object.fromEntries((res || []).map((r) => [r.post_id, r]))
  const map = Object.fromEntries(polls.map((q) => [q.post_id, { options: q.options, endsAt: q.ends_at, counts: counts[q.post_id]?.counts || q.options.map(() => 0), total: counts[q.post_id]?.total || 0, mine: counts[q.post_id]?.mine ?? null }]))
  return posts.map((p) => (map[p.id] ? { ...p, poll: map[p.id] } : p))
}

export const POLL_CHOICE_MAX = 25
/** Add a poll to an update you just posted. */
export async function createPoll(postId, options, minutes) {
  const endsAt = new Date(Date.now() + minutes * 60000).toISOString()
  const clean = options.map((o) => o.trim()).filter(Boolean).slice(0, 4)
  const { error } = await supabase.from('post_polls').insert({ post_id: postId, options: clean, ends_at: endsAt })
  if (error) throw new Error(/relation|does not exist|schema cache/i.test(error.message) ? 'Polls aren’t switched on yet. Try again later.' : 'Your poll didn’t post. Try again.')
  return { options: clean, endsAt, counts: clean.map(() => 0), total: 0, mine: null }
}

/** Vote in a poll (once). */
export async function votePoll(postId, choice) {
  const { error } = await supabase.from('post_poll_votes').insert({ post_id: postId, choice })
  if (error) throw new Error(/duplicate|unique/i.test(error.message) ? 'You’ve already voted in this poll.' : /row-level|policy/i.test(error.message) ? 'This poll has ended.' : 'Your vote didn’t count. Try again.')
}

/**
 * A page of updates, newest first. Pass the last post's created_at as `before` for the next page.
 * Filter by `userId` (a profile), `listingId` (a shop) or `tag` (a #hashtag, without the #).
 */
export async function getFeed({ before = null, limit = PAGE, userId = null, listingId = null, tag = null } = {}) {
  if (!supabase) return []
  const t = String(tag || '').replace(/^#/, '').replace(/[%_\\]/g, '').toLowerCase()
  const rows = await select((q) => {
    q = q.order('created_at', { ascending: false }).limit(limit)
    if (before) q = q.lt('created_at', before)
    if (userId) q = q.eq('user_id', userId)
    if (listingId) q = q.eq('listing_id', listingId)
    if (t) q = q.ilike('body', `%#${t}%`)
    return q
  })
  // #lagos should not bring up #lagosfood: keep posts with the whole tag
  if (!t) return rows
  const whole = new RegExp(`(^|[^\\p{L}\\p{N}_&])#${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}_])`, 'iu')
  const kept = rows.filter((p) => whole.test(p.body || ''))
  // how many came back before filtering, and where they ended, so paging goes on from there
  kept.pageSize = rows.length
  kept.cursor = rows[rows.length - 1]?.created_at || null
  return kept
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
/** Post an update. Throws an Error with a message people can act on. */
export async function createPost({ listingId = null, userId, body, imageUrl = null, images = null, imageMeta = null }) {
  if (!supabase) throw new Error('Wanda is offline right now. Try again in a moment.')
  if (!userId) throw new Error('Sign in to post an update.')
  const text = (body || '').trim().slice(0, 500)
  const photos = (images || (imageUrl ? [imageUrl] : [])).filter(Boolean).slice(0, MAX_PHOTOS)
  if (!text && !photos.length) throw new Error('Write something or add a photo.')
  const row = {
    user_id: userId,
    type: 'update',
    body: text,
    // the first photo, for older app versions and link previews (never a video)
    image_url: photos.find((u) => !isVideoUrl(u)) || null,
    ...(photos.length > 1 || photos.some(isVideoUrl) ? { images: photos } : {}),
    // each photo's width and height, so the feed keeps its space before it loads (like X)
    ...(imageMeta?.some(Boolean) ? { image_meta: photos.map((_, i) => imageMeta[i] || null) } : {}),
    // the table expects an expiry; updates stay up
    expires_at: new Date(Date.now() + 100 * 365 * 864e5).toISOString(),
  }
  if (listingId) row.listing_id = listingId
  let { data, error } = await supabase.from('seller_posts').insert(row).select().single()
  if (error && staleSession(error) && await refreshed()) ({ data, error } = await supabase.from('seller_posts').insert(row).select().single())
  // an older database may lack image_meta (18 Oct) or images (16 Oct): drop what it doesn't know and retry
  for (const col of ['image_meta', 'images']) {
    if (error && row[col] && new RegExp(`${col}|column`, 'i').test(error.message)) {
      delete row[col]
      ;({ data, error } = await supabase.from('seller_posts').insert(row).select().single())
    }
  }
  if (error) {
    if (/row-level security|permission/i.test(error.message)) throw new Error('Your session has ended. Sign in again to post.')
    throw new Error(/fetch|network|load failed/i.test(error.message) ? 'Your update didn’t post. Check your connection and try again.' : `Your update didn’t post: ${error.message}`)
  }
  return data
}

/** Delete your update (row security only lets the author delete). */
export async function deletePost(postId) {
  if (!supabase || !postId) return false
  const { error } = await supabase.from('seller_posts').delete().eq('id', postId)
  return !error
}

export const MAX_PHOTOS = 10 // shown as a swipeable carousel, like Instagram

/** The real format of a picture from its first bytes (some phones send no type or name). */
async function sniffImage(file) {
  try {
    const b = new Uint8Array(await file.slice(0, 16).arrayBuffer())
    const s = (i, str) => [...str].every((ch, k) => b[i + k] === ch.charCodeAt(0))
    if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg'
    if (b[0] === 0x89 && s(1, 'PNG')) return 'image/png'
    if (s(0, 'GIF8')) return 'image/gif'
    if (s(0, 'RIFF') && s(8, 'WEBP')) return 'image/webp'
    if (s(4, 'ftyp') && (s(8, 'heic') || s(8, 'heix') || s(8, 'mif1') || s(8, 'msf1') || s(8, 'hevc'))) return 'image/heic'
    if (s(4, 'ftyp') && s(8, 'avif')) return 'image/avif'
  } catch { /* unreadable */ }
  return ''
}

/** A file with its real picture type, so compression and the upload know what it is. */
export async function normalizePhoto(file) {
  const type = mimeOf(file).startsWith('image/') ? mimeOf(file) : await sniffImage(file)
  if (!type || type === file.type) return { file, type: type || file.type }
  const ext = type.split('/')[1].replace('jpeg', 'jpg')
  const name = /\.[a-z0-9]+$/i.test(file.name || '') ? file.name : `${file.name || 'photo'}.${ext}`
  return { file: new File([file], name, { type }), type }
}

/** Check a photo before posting. Resolves an error message, or null when it's fine. */
export async function checkPostImage(file) {
  const { type } = await normalizePhoto(file)
  if (/heic|heif/i.test(type) || /\.(heic|heif)$/i.test(file?.name || '')) {
    // Safari reads iPhone photos (and they're turned into JPG on upload); other browsers can't
    const readable = await createImageBitmap(file).then((b) => { b.close(); return true }, () => false)
    if (!readable) return HEIC_ERROR
    return null
  }
  if (!type.startsWith('image/')) return 'Choose a photo (JPG, PNG or WebP).'
  if (file.size > 25 * 1024 * 1024) return 'That photo is over 25MB. Choose a smaller one.'
  return null
}

/** Shrink and upload a photo for an update; resolves its public URL. */
export async function uploadPostImage(userId, file) {
  if (!supabase || !userId || !file) throw new Error('Sign in to add a photo.')
  const small = await preparePhoto(file)
  const ext = photoExt(small)
  const path = `posts/${userId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`
  const put = () => supabase.storage.from('media').upload(path, small, { cacheControl: '31536000', upsert: false, contentType: mimeOf(small) || 'image/jpeg' })
  let { error } = await put()
  if (error && staleSession(error) && await refreshed()) ({ error } = await put())
  if (error) throw new Error(uploadError(error))
  return supabase.storage.from('media').getPublicUrl(path).data?.publicUrl
}

/* ─── Videos (Wanda's own account only, for now; the database refuses them from anyone else) ─── */

const VIDEO_EXT = /\.(mp4|m4v|mov|webm)$/i
export const MAX_VIDEO_MB = 50
/** A video in an update, by its address. */
export const isVideoUrl = (u) => /\.(mp4|m4v|mov|webm)(\?|#|$)/i.test(String(u || ''))
/** A picked file that's a video (Drive and some pickers leave the type blank, so the name counts too). */
export const isVideoFile = (f) => /^video\//.test(f?.type || '') || VIDEO_EXT.test(f?.name || '')
/** Only Wanda's admin account can post videos for now. */
export const canPostVideo = (profile) => profile?.role === 'admin'

/** Check a video before posting. Resolves an error message, or null when it's fine. */
export function checkPostVideo(file) {
  if (!isVideoFile(file)) return 'Choose a video (MP4, MOV or WebM).'
  if (file.size > MAX_VIDEO_MB * 1024 * 1024) return `That video is over ${MAX_VIDEO_MB}MB. Trim it or export it smaller.`
  return null
}

/** A video's width and height, read from the file. */
export function videoSize(file) {
  return new Promise((resolve) => {
    const v = document.createElement('video')
    const url = URL.createObjectURL(file)
    const done = (r) => { URL.revokeObjectURL(url); resolve(r) }
    v.preload = 'metadata'; v.muted = true
    v.onloadedmetadata = () => done(v.videoWidth && v.videoHeight ? { w: v.videoWidth, h: v.videoHeight } : null)
    v.onerror = () => done(null)
    setTimeout(() => done(null), 8000)
    v.src = url
  })
}

/** Upload a video for an update as it is (no re-encoding); resolves its public URL. */
export async function uploadPostVideo(userId, file) {
  if (!supabase || !userId || !file) throw new Error('Sign in to add a video.')
  const ext = ((file.name || '').match(VIDEO_EXT)?.[1] || (file.type.split('/')[1] || 'mp4')).toLowerCase().replace('quicktime', 'mov')
  const type = file.type || (ext === 'mov' ? 'video/quicktime' : ext === 'webm' ? 'video/webm' : 'video/mp4')
  const path = `posts/${userId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`
  const put = () => supabase.storage.from('media').upload(path, file, { cacheControl: '31536000', upsert: false, contentType: type })
  let { error } = await put()
  if (error && staleSession(error) && await refreshed()) ({ error } = await put())
  if (error) throw new Error(/mime|type/i.test(error.message || '') ? 'Videos can’t be stored yet. Run the latest update SQL, then try again.' : uploadError(error))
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

/** All photos of an update, in order. */
export const postPhotos = (p) => (Array.isArray(p?.images) && p.images.length ? p.images : p?.image_url ? [p.image_url] : [])
