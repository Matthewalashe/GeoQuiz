/**
 * Push Notifications & In-App Notification Helpers
 * Handles Web Push API registration and notification CRUD via Supabase.
 */
import { supabase } from './supabase.js'

// ── In-App Notifications ──────────────────────────────

/** Fetch notifications for the current user */
export async function getNotifications(limit = 50) {
  if (!supabase) return []
  const { data } = await supabase
    .from('notifications')
    .select('*')
    .not('type', 'in', '(message,call)') // chats and calls live in Messages
    .order('created_at', { ascending: false })
    .limit(limit)
  return data || []
}

/** Get count of unread notifications */
export async function getUnreadCount() {
  if (!supabase) return 0
  const { count } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('read', false)
    .not('type', 'in', '(message,call)') // messages and calls are counted on the Messages icon
  return count || 0
}

/** Mark a single notification as read */
export async function markRead(id) {
  if (!supabase) return
  await supabase.from('notifications').update({ read: true }).eq('id', id)
}

/** Mark all notifications as read */
export async function markAllRead(userId) {
  if (!supabase) return
  await supabase
    .from('notifications')
    .update({ read: true })
    .eq('user_id', userId)
    .eq('read', false)
}

/** Delete a notification */
export async function deleteNotification(id) {
  if (!supabase) return
  await supabase.from('notifications').delete().eq('id', id)
}

/** Create an in-app notification */
export async function createNotification(userId, { type, title, body, icon, link }) {
  if (!supabase || !userId) return null
  // links stay inside Wanda (the database refuses outside links in someone else's notifications)
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://visitnaija.online'
  const path = typeof link === 'string' && link.startsWith(origin) ? link.slice(origin.length) || '/' : link
  const me = (await supabase.auth.getSession()).data?.session?.user?.id
  const row = { user_id: userId, type, title, body, icon: icon || '', link: path || null }
  if (userId !== me) {
    // someone else's notification: we can't read it back, and the pop-up is theirs, not ours
    const { error } = await supabase.from('notifications').insert(row)
    if (error) console.warn('Notification insert failed:', error.message)
    return null
  }
  const { data, error } = await supabase.from('notifications').insert(row).select().single()
  if (error) { console.warn('Notification insert failed:', error.message); return null }

  // Also fire a browser notification if permission granted
  showBrowserNotification(title, body, icon)
  return data
}

/** Broadcast a notification to ALL users */
export async function broadcastNotification({ type, title, body, icon, link }) {
  if (!supabase) return
  try {
    // Fetch all user IDs
    const { data: profiles, error } = await supabase.from('profiles').select('id')
    if (error || !profiles?.length) return
    // Bulk insert notifications for all users
    const rows = profiles.map(p => ({
      user_id: p.id,
      type,
      title,
      body,
 icon: icon || '',
      link: link || null,
      read: false,
    }))
    await supabase.from('notifications').insert(rows)
  } catch (e) {
    console.warn('Broadcast notification failed:', e.message)
  }
}

// ── Notification Trigger Helpers ──────────────────────

export function notifyListingApproved(userId, name) {
  return createNotification(userId, {
    type: 'listing',
 title: 'Listing approved!',
    body: `"${name}" is now live on Wanda`,
 icon: '',
    link: '/explore',
  })
}

// ── Browser / OS Push Notifications ──────────────────

/** Check if browser supports notifications */
export function pushSupported() {
  return 'Notification' in window && 'serviceWorker' in navigator
}

// ── Phone notifications (Web Push) ──
// The public half of Wanda's VAPID key pair (the private half is only on the server, a Cloudflare secret).
const VAPID_PUBLIC = 'BBMQoeqOlLLkZOwsw7ZljnkSZI_vqbEoxRCQ7U3sEVYofQu0GaHKLxE1pK8PtrhMBhMUje-VRLjhgeuJum6DDVk'

const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true

/**
 * Where this device stands: 'on' | 'off' (can be turned on) | 'denied' (blocked in settings) |
 * 'install' (iPhone: add Wanda to the Home Screen first) | 'unsupported'.
 */
export function pushState() {
  if (typeof window === 'undefined') return 'unsupported'
  if (isIOS() && !standalone()) return 'install' // iPhones only allow it for apps on the Home Screen
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission === 'granted') return 'on'
  return 'off'
}

function keyBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function saveSubscription(sub) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return false
  const j = sub.toJSON()
  const { error } = await supabase.from('push_subscriptions').upsert({
    user_id: session.user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth,
    device: navigator.userAgent.slice(0, 160), updated_at: new Date().toISOString(),
  }, { onConflict: 'endpoint' })
  if (error) console.warn('push subscription not saved:', error.message)
  return !error
}

/** Ask (from a tap) and subscribe this device. Resolves the new pushState(). */
export async function enablePush() {
  const state = pushState()
  if (state === 'install' || state === 'unsupported' || state === 'denied') return state
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off'
  try {
    const reg = await navigator.serviceWorker.ready
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) })
    await saveSubscription(sub)
  } catch (e) { console.warn('push subscribe failed:', e.message) }
  return pushState()
}

/** On start-up: if notifications are allowed, make sure this device's subscription is saved. */
export async function syncPush() {
  if (pushState() !== 'on') return
  try {
    const reg = await navigator.serviceWorker.ready
    let sub = await reg.pushManager.getSubscription()
    // a subscription made with another key can't receive our pushes: replace it
    if (sub && sub.options?.applicationServerKey) {
      const k = new Uint8Array(sub.options.applicationServerKey), want = keyBytes(VAPID_PUBLIC)
      if (k.length !== want.length || k.some((v, i) => v !== want[i])) { await sub.unsubscribe(); sub = null }
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) })
    await saveSubscription(sub)
  } catch (e) { console.warn('push sync failed:', e.message) }
}

/** Show a browser notification (if granted) */
export function showBrowserNotification(title, body) {
  if (!pushSupported()) return
  if (Notification.permission !== 'granted') return
  const options = { body, icon: '/icon-192.png?v=3', badge: '/icon-192.png?v=3', tag: `wanda-${Date.now()}` }
  // Android Chrome only allows notifications through the service worker
  navigator.serviceWorker?.ready
    .then((reg) => reg.showNotification(title, options))
    .catch(() => { try { new Notification(title, options) } catch { /* not supported here */ } })
}

// ── Challenge Notifications ──────────────────────────────

/** Notify a user they've been challenged to a game */
export function notifyChallenge(userId, challengerName, gameType, challengeUrl) {
  return createNotification(userId, {
    type: 'challenge',
 title: ` ${challengerName} challenged you!`,
    body: `Think you can beat their score? Accept the challenge and prove it!`,
 icon: '',
    link: challengeUrl || '/play',
  })
}


// ── Real-time subscription for live notification updates ──

/** Subscribe to real-time notification inserts for a user */
export function subscribeToNotifications(userId, onNew) {
  if (!supabase || !userId) return null
  const channel = supabase
    .channel(`notifications:${userId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
      (payload) => {
        if (onNew) onNew(payload.new)
        // Also show browser notification
        showBrowserNotification(payload.new.title, payload.new.body, payload.new.icon)
        if (payload.new?.type === 'message') window.dispatchEvent(new Event('wanda:messages-changed'))
      }
    )
    // a chat's alert is refreshed (not re-added) by each new message: the Messages count updates
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
      (payload) => { if (payload.new?.type === 'message' && !payload.new.read) window.dispatchEvent(new Event('wanda:messages-changed')) }
    )
    .subscribe()
  return channel
}
