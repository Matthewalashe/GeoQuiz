import { uuid } from './uuid.js'
import { supabase, PUBLIC_PROFILE } from './supabase.js'
import { trackFeature } from './analytics.js'
import { mediaText, mediaFallbackText } from './media.js'

// ═══════════════════════════════════════════════════════════════════
// MESSAGING SERVICE LAYER
// ═══════════════════════════════════════════════════════════════════

/**
 * Find an existing 1-on-1 conversation between two users, or create one.
 * Returns { conversation, isNew }
 */
export async function getOrCreateConversation(userId, otherUserId) {
  if (!supabase || !userId || !otherUserId) return { conversation: null, isNew: false }

  // 1. Find existing conversation where BOTH users are participants
  const { data: myConvs } = await supabase
    .from('conversation_participants')
    .select('conversation_id')
    .eq('user_id', userId)

  if (myConvs?.length) {
    const myConvIds = myConvs.map(c => c.conversation_id)
    const { data: shared } = await supabase
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', otherUserId)
      .in('conversation_id', myConvIds)

    if (shared?.length) {
      const { data: conv } = await supabase
        .from('conversations')
        .select('*')
        .eq('id', shared[0].conversation_id)
        .single()
      return { conversation: conv, isNew: false }
    }
  }

  // 2. Generate UUID client-side so we know the ID before insert
  //    This avoids the RLS race condition (SELECT policy requires being a participant)
  const convId = uuid()

  // 3. Insert conversation with known ID
  const { error: convErr } = await supabase
    .from('conversations')
    .insert({ id: convId, created_at: new Date().toISOString(), updated_at: new Date().toISOString() })

  if (convErr) {
    console.error('Failed to create conversation:', convErr.message)
    return { conversation: null, isNew: false }
  }

  // 4. Add both participants (now the SELECT policy will pass)
  const { error: partErr } = await supabase.from('conversation_participants').insert([
    { conversation_id: convId, user_id: userId },
    { conversation_id: convId, user_id: otherUserId },
  ])

  if (partErr) {
    console.error('Failed to add participants:', partErr.message)
    return { conversation: null, isNew: false }
  }

  // 5. Now fetch the full conversation (user is a participant, RLS passes)
  const { data: finalConv } = await supabase
    .from('conversations')
    .select('*')
    .eq('id', convId)
    .single()

  return { conversation: finalConv || { id: convId }, isNew: true }
}

/**
 * Get all conversations for a user with last message preview + other user profile + unread count.
 */
export async function getConversations(userId) {
  if (!supabase || !userId) return []

  // Get all conversation IDs this user is in
  const { data: parts } = await supabase
    .from('conversation_participants')
    .select('conversation_id, last_read_at')
    .eq('user_id', userId)

  if (!parts?.length) return []

  const convIds = parts.map(p => p.conversation_id)
  const readMap = Object.fromEntries(parts.map(p => [p.conversation_id, p.last_read_at]))

  // Get conversations with last message
  const { data: convs } = await supabase
    .from('conversations')
    .select('*')
    .in('id', convIds)
    .order('updated_at', { ascending: false })

  if (!convs?.length) return []

  // Get the other participant for each conversation
  const { data: allParts } = await supabase
    .from('conversation_participants')
    .select('conversation_id, user_id')
    .in('conversation_id', convIds)
    .neq('user_id', userId)

  const otherUserMap = {}
  allParts?.forEach(p => { otherUserMap[p.conversation_id] = p.user_id })
  const otherUserIds = [...new Set(Object.values(otherUserMap))]

  // Get profiles for other users
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, username, full_name, avatar_url, role')
    .in('id', otherUserIds)

  const profileMap = Object.fromEntries((profiles || []).map(p => [p.id, p]))

  // Recent messages for all conversations in one query (newest first); the first one per
  // conversation is its preview, and the ones after last_read_at count as unread.
  const { data: recent } = await supabase
    .from('messages')
    .select('id, conversation_id, content, sender_id, created_at, is_official')
    .in('conversation_id', convIds)
    .eq('is_deleted', false)
    .order('created_at', { ascending: false })
    .limit(Math.min(1000, convIds.length * 30))

  const lastMap = {}
  const unreadMap = {}
  for (const m of recent || []) {
    if (!lastMap[m.conversation_id]) lastMap[m.conversation_id] = m
    const lastRead = readMap[m.conversation_id]
    if (m.sender_id !== userId && (!lastRead || m.created_at > lastRead)) unreadMap[m.conversation_id] = (unreadMap[m.conversation_id] || 0) + 1
  }

  const results = convs.map((conv) => ({
    ...conv,
    lastMessage: lastMap[conv.id] || null,
    otherUser: profileMap[otherUserMap[conv.id]] || null,
    unreadCount: unreadMap[conv.id] || 0,
  }))
  // newest activity first
  results.sort((x, y) => String(y.lastMessage?.created_at || y.updated_at).localeCompare(String(x.lastMessage?.created_at || x.updated_at)))
  return results
}

/**
 * Get messages for a conversation (paginated, newest first).
 */
export async function getMessages(conversationId, limit = 50, beforeTimestamp = null) {
  if (!supabase || !conversationId) return []

  let query = supabase
    .from('messages')
    .select('*') // includes media (GIFs and stickers) once the 18 October update has run
    .eq('conversation_id', conversationId)
    .eq('is_deleted', false)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (beforeTimestamp) {
    query = query.lt('created_at', beforeTimestamp)
  }

  const { data, error } = await query
  if (error) { console.error('getMessages:', error.message); return [] }
  return (data || []).reverse() // Return in chronological order
}

/**
 * Send a message.
 */
/** Send a message; `media` is a GIF or sticker ({ type, url, w, h, label }). */
export async function sendMessage(conversationId, senderId, content, isOfficial = false, media = null) {
  const text = (content || '').trim() || (media ? mediaText(media) : '')
  if (!supabase || !conversationId || !senderId || !text) return null
  trackFeature(media ? `messages.${media.type}` : 'messages.send')

  const row = { conversation_id: conversationId, sender_id: senderId, content: text.slice(0, 2000), is_official: isOfficial, ...(media ? { media } : {}) }
  let { data, error } = await supabase.from('messages').insert(row).select().single()
  // before the 18 October update there's no media column: carry the GIF or sticker in the text
  if (error && media && /media|column/i.test(error.message)) {
    delete row.media
    row.content = ((content || '').trim() ? `${content.trim()}\n` : '') + mediaFallbackText(media)
    ;({ data, error } = await supabase.from('messages').insert(row).select().single())
  }

  if (error) { console.error('sendMessage:', error.message); return null }
  return data
}

/**
 * Mark a conversation as read (update last_read_at).
 */
export async function markAsRead(conversationId, userId) {
  if (!supabase || !conversationId || !userId) return
  // read up to the newest message, even when this phone's clock is behind the server's (a clock a
  // few minutes slow used to leave the latest messages counted as unread forever)
  const { data: last } = await supabase.from('messages').select('created_at').eq('conversation_id', conversationId)
    .order('created_at', { ascending: false }).limit(1).maybeSingle()
  const now = new Date()
  const newest = last?.created_at ? new Date(last.created_at) : null
  const at = newest && newest > now ? new Date(newest.getTime() + 1000) : now
  await Promise.all([
    supabase.from('conversation_participants').update({ last_read_at: at.toISOString() }).eq('conversation_id', conversationId).eq('user_id', userId),
    // this chat's alert is done too
    supabase.from('notifications').update({ read: true }).eq('user_id', userId).eq('type', 'message').eq('read', false).eq('link', `/messages/${conversationId}`),
  ])
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('wanda:messages-read'))
}

/**
 * Get total unread message count across all conversations.
 */
export async function getUnreadCount(userId) {
  if (!supabase) return 0
  if (!userId) userId = (await supabase.auth.getSession()).data?.session?.user?.id
  if (!userId) return 0

  const { data: parts } = await supabase
    .from('conversation_participants')
    .select('conversation_id, last_read_at')
    .eq('user_id', userId)

  if (!parts?.length) return 0

  const counts = await Promise.all(parts.map(async (p) => {
    let q = supabase
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .eq('conversation_id', p.conversation_id)
      .eq('is_deleted', false)
      .neq('sender_id', userId)
    if (p.last_read_at) q = q.gt('created_at', p.last_read_at)
    const { count } = await q
    return count || 0
  }))
  return counts.reduce((a, b) => a + b, 0)
}

/**
 * Subscribe to new messages in a conversation (Realtime).
 */
export function subscribeToMessages(conversationId, callback) {
  if (!supabase || !conversationId) return { unsubscribe: () => {} }

  const channel = supabase
    .channel(`messages:${conversationId}`)
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'messages',
      filter: `conversation_id=eq.${conversationId}`,
    }, payload => {
      callback(payload.new)
    })
    .subscribe()

  return { unsubscribe: () => supabase.removeChannel(channel) }
}

/**
 * Get the other participant's last_read_at for read receipt display.
 */
export async function getOtherParticipantReadStatus(conversationId, myUserId) {
  if (!supabase || !conversationId || !myUserId) return null
  const { data } = await supabase
    .from('conversation_participants')
    .select('last_read_at')
    .eq('conversation_id', conversationId)
    .neq('user_id', myUserId)
    .single()
  return data?.last_read_at || null
}

/**
 * Subscribe to read receipt updates (other user reading messages).
 */
export function subscribeToReadReceipts(conversationId, myUserId, callback) {
  if (!supabase || !conversationId) return { unsubscribe: () => {} }

  const channel = supabase
    .channel(`read-receipts:${conversationId}`)
    .on('postgres_changes', {
      event: 'UPDATE',
      schema: 'public',
      table: 'conversation_participants',
      filter: `conversation_id=eq.${conversationId}`,
    }, payload => {
      // Only fire when the OTHER user updates their read status
      if (payload.new.user_id !== myUserId) {
        callback(payload.new.last_read_at)
      }
    })
    .subscribe()

  return { unsubscribe: () => supabase.removeChannel(channel) }
}

/**
 * Subscribe to inbox updates (any conversation updated).
 */
export function subscribeToInbox(userId, callback) {
  if (!supabase || !userId) return { unsubscribe: () => {} }

  const channel = supabase
    .channel(`inbox:${userId}`)
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'messages',
    }, () => {
      callback()
    })
    .subscribe()

  return { unsubscribe: () => supabase.removeChannel(channel) }
}

/**
 * Broadcast typing indicator via Realtime.
 */
export function createTypingChannel(conversationId, userId) {
  if (!supabase || !conversationId) return { send: () => {}, unsubscribe: () => {} }

  const channel = supabase.channel(`typing:${conversationId}`, {
    config: { broadcast: { self: false } }
  })

  channel.subscribe()

  return {
    send: () => channel.send({ type: 'broadcast', event: 'typing', payload: { userId } }),
    onTyping: (cb) => channel.on('broadcast', { event: 'typing' }, ({ payload }) => cb(payload)),
    unsubscribe: () => supabase.removeChannel(channel),
  }
}

/**
 * Track online presence.
 */
export function trackPresence(userId) {
  if (!supabase || !userId) return { unsubscribe: () => {}, getOnlineUsers: () => [], onSync: () => {} }

  try {
    const channel = supabase.channel('online-users', {
      config: { presence: { key: userId } }
    })

    // Register callbacks BEFORE subscribing
    const api = {
      getOnlineUsers: () => {
        try { return Object.keys(channel.presenceState()) } catch { return [] }
      },
      onSync: (cb) => {
        try {
          channel.on('presence', { event: 'sync' }, () => {
            try { cb(Object.keys(channel.presenceState())) } catch { /* presence is best-effort */ }
          })
        } catch { /* presence is best-effort */ }
      },
      unsubscribe: () => {
        try { supabase.removeChannel(channel) } catch { /* presence is best-effort */ }
      },
    }

    // Subscribe AFTER callbacks are registered
    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        try {
          await channel.track({ user_id: userId, online_at: new Date().toISOString() })
        } catch { /* presence is best-effort */ }
      }
    })

    return api
  } catch (e) {
    console.warn('Presence tracking failed:', e.message)
    return { unsubscribe: () => {}, getOnlineUsers: () => [], onSync: () => {} }
  }
}

const USER_COLUMNS = 'id, username, full_name, avatar_url, role'

/**
 * Find people from the first letter, like X: exact username, then usernames and names that start
 * with it, then anything containing it.
 */
export async function searchUsers(query, currentUserId = null) {
  if (!supabase || !query) return []
  // keep only characters that are safe inside a PostgREST or() filter
  const q = String(query).replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 40)
  if (!q) return []

  const look = (pattern) => {
    const req = supabase.from('profiles').select(USER_COLUMNS).or(`username.ilike.${pattern},full_name.ilike.${pattern}`).limit(15)
    return currentUserId ? req.neq('id', currentUserId) : req
  }
  const [starts, within] = await Promise.all([look(`${q}*`), q.length > 1 ? look(`*${q}*`) : Promise.resolve({ data: [] })])
  if (starts.error) console.error('searchUsers:', starts.error.message)

  const low = q.toLowerCase()
  const rank = (u) => {
    const un = (u.username || '').toLowerCase(), fn = (u.full_name || '').toLowerCase()
    return un === low ? 0 : un.startsWith(low) ? 1 : fn.startsWith(low) ? 2 : fn.split(/\s+/).some((w) => w.startsWith(low)) ? 3 : 4
  }
  const seen = new Set()
  return [...(starts.data || []), ...(within.data || [])]
    .filter((u) => !seen.has(u.id) && seen.add(u.id))
    .sort((a, b) => rank(a) - rank(b) || (a.username || a.full_name || '').localeCompare(b.username || b.full_name || ''))
    .slice(0, 15)
}

/** People to offer before anything is typed: who you've talked to, then people with a username. */
export async function suggestedUsers(currentUserId = null) {
  if (!supabase) return []
  const req = supabase.from('profiles').select(USER_COLUMNS).not('username', 'is', null).not('avatar_url', 'is', null).limit(8)
  const { data, error } = await (currentUserId ? req.neq('id', currentUserId) : req)
  if (error) return []
  return data || []
}

/**
 * Get a user's profile by ID.
 */
export async function getUserProfile(userId) {
  if (!supabase || !userId) return null

  const { data, error } = await supabase
    .from('profiles')
    .select(PUBLIC_PROFILE)
    .eq('id', userId)
    .single()

  if (error) { console.error('getUserProfile:', error.message); return null }
  return data
}

/**
 * Admin: Send an official message to a specific user.
 */
export async function sendOfficialMessage(adminId, targetUserId, content) {
  const { conversation } = await getOrCreateConversation(adminId, targetUserId)
  if (!conversation) return null
  return sendMessage(conversation.id, adminId, content, true)
}

/**
 * Admin: Broadcast official message to all users.
 */
export async function broadcastOfficialMessage(adminId, content) {
  if (!supabase || !adminId) return 0

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id')
    .neq('id', adminId)

  if (!profiles?.length) return 0

  let sent = 0
  // Send in batches of 10 to avoid rate limits
  for (let i = 0; i < profiles.length; i += 10) {
    const batch = profiles.slice(i, i + 10)
    await Promise.all(batch.map(async (p) => {
      try {
        const { conversation } = await getOrCreateConversation(adminId, p.id)
        if (conversation) {
          await sendMessage(conversation.id, adminId, content, true)
          sent++
        }
      } catch (e) { console.warn('Broadcast failed for', p.id, e.message) }
    }))
  }
  return sent
}

/** The approved business a user runs on Wanda (shown in chats), or null. */
export async function getBusinessForUser(userId) {
  if (!supabase || !userId) return null
  const { data } = await supabase
    .from('business_listings')
    .select('id, name, logo_url, accepts_payments, listing_type, trade, category')
    .eq('submitted_by', userId)
    .eq('status', 'approved')
    .order('created_at', { ascending: true })
    .limit(1)
  return data?.[0] || null
}
