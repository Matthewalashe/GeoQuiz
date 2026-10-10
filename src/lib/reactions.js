import { supabase } from './supabase.js'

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

export async function getComments(postId) {
  const { data, error } = await supabase
    .from('post_comments')
    .select('id, body, created_at, user_id')
    .eq('post_id', postId)
    .order('created_at', { ascending: true })
    .limit(100)
  if (error) { console.error('getComments:', error.message); return [] }
  return attachCommentProfiles(data || [])
}

export async function addComment(postId, userId, body) {
  const { data, error } = await supabase
    .from('post_comments')
    .insert({ post_id: postId, user_id: userId, body: body.trim() })
    .select('id, body, created_at, user_id')
    .single()
  if (error) throw error
  // Attach profile for the commenter
  const withProfiles = await attachCommentProfiles([data])
  return withProfiles[0]
}

export async function deleteComment(commentId) {
  const { error } = await supabase.from('post_comments').delete().eq('id', commentId)
  if (error) throw error
}
