import { supabase } from './supabase.js'
import { mediaText, mediaFallbackText } from './media.js'

// ═══ LIKES ═══

export async function toggleLike(postId, userId) {
  const { data: existing } = await supabase
    .from('post_likes')
    .select('id')
    .eq('post_id', postId)
    .eq('user_id', userId)
    .maybeSingle()

  if (existing) {
    const { error } = await supabase.from('post_likes').delete().eq('id', existing.id)
    if (error) throw error
    return false
  }
  const { error } = await supabase.from('post_likes').insert({ post_id: postId, user_id: userId })
  // 23505: already liked (double tap); treat as liked
  if (error && error.code !== '23505') throw error
  return true
}

// ═══ COMMENTS ═══

async function attachCommentProfiles(comments) {
  if (!comments?.length) return comments
  const userIds = [...new Set(comments.map(c => c.user_id).filter(Boolean))]
  if (!userIds.length) return comments
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, username, full_name, avatar_url')
    .in('id', userIds)
  const map = {}
  ;(profiles || []).forEach(p => { map[p.id] = p })
  return comments.map(c => ({ ...c, profiles: map[c.user_id] || null }))
}

const COMMENT_COLS = 'id, body, created_at, user_id, parent_id, like_count, reply_count'

/** Comments on an update, oldest first, with replies (parent_id) and like counts. */
export async function getComments(postId) {
  // '*' brings media (GIFs and stickers) too once the 18 October update has run
  let { data, error } = await supabase.from('post_comments').select('*').eq('post_id', postId).order('created_at', { ascending: true }).limit(200)
  if (error) ({ data, error } = await supabase.from('post_comments').select(COMMENT_COLS).eq('post_id', postId).order('created_at', { ascending: true }).limit(200))
  // before the 16 October update: no replies or comment likes yet
  if (error) ({ data, error } = await supabase.from('post_comments').select('id, body, created_at, user_id').eq('post_id', postId).order('created_at', { ascending: true }).limit(200))
  if (error) { console.error('getComments:', error.message); return [] }
  return attachCommentProfiles(data || [])
}

/** A comment or reply; `media` is a GIF or sticker ({ type, url, w, h, label }). */
export async function addComment(postId, userId, body, parentId = null, media = null) {
  const text = (body || '').trim() || (media ? mediaText(media) : '')
  const row = { post_id: postId, user_id: userId, body: text, ...(parentId ? { parent_id: parentId } : {}), ...(media ? { media } : {}) }
  let { data, error } = await supabase.from('post_comments').insert(row).select('*').single()
  // before the 18 October update there's no media column: carry the GIF or sticker in the text
  if (error && media && /media|column/i.test(error.message)) {
    delete row.media
    row.body = (body || '').trim() ? `${body.trim()}
${mediaFallbackText(media)}` : mediaFallbackText(media)
    ;({ data, error } = await supabase.from('post_comments').insert(row).select(COMMENT_COLS).single())
  }
  if (error && /parent_id|like_count|column/i.test(error.message)) {
    ;({ data, error } = await supabase.from('post_comments').insert({ post_id: postId, user_id: userId, body: row.body }).select('id, body, created_at, user_id').single())
  }
  if (error) throw error
  // Attach profile for the commenter
  const withProfiles = await attachCommentProfiles([data])
  return withProfiles[0]
}

export async function deleteComment(commentId) {
  const { error } = await supabase.from('post_comments').delete().eq('id', commentId)
  if (error) throw error
}

// ═══ COMMENT LIKES ═══

/** Which of these comments the person has liked. */
export async function getLikedCommentIds(commentIds, userId) {
  if (!userId || !commentIds?.length) return new Set()
  const { data, error } = await supabase.from('comment_likes').select('comment_id').eq('user_id', userId).in('comment_id', commentIds)
  if (error) return new Set()
  return new Set((data || []).map((r) => r.comment_id))
}

/** Like or unlike a comment; resolves the new liked state. */
export async function toggleCommentLike(commentId, userId, liked) {
  if (liked) {
    const { error } = await supabase.from('comment_likes').delete().eq('comment_id', commentId).eq('user_id', userId)
    if (error) throw error
    return false
  }
  const { error } = await supabase.from('comment_likes').insert({ comment_id: commentId, user_id: userId })
  if (error && error.code !== '23505') throw new Error(/relation|does not exist/i.test(error.message) ? 'Comment likes are switching on soon.' : 'That didn’t save. Try again.')
  return true
}
