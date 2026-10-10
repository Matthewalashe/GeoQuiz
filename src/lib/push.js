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
  const { data, error } = await supabase.from('notifications').insert({
    user_id: userId,
    type,
    title,
    body,
 icon: icon || '',
    link: link || null,
  }).select().single()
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

export function notifyStreak(userId, days) {
  return createNotification(userId, {
    type: 'streak',
 title: ` ${days}-day streak!`,
    body: days >= 7 ? 'Incredible! Keep the fire burning!' : 'Keep it going tomorrow!',
 icon: '',
    link: '/dashboard',
  })
}

export function notifyLevelUp(userId, level, title) {
  return createNotification(userId, {
    type: 'level_up',
 title: `⬆ Level ${level}!`,
    body: `You're now "${title}", keep exploring Lagos!`,
 icon: '⬆',
    link: '/dashboard',
  })
}

export function notifyAchievement(userId, badge, name) {
  return createNotification(userId, {
    type: 'achievement',
 title: ' Achievement unlocked!',
    body: `${badge} ${name}`,
 icon: '',
    link: '/achievements',
  })
}

export function notifyListingApproved(userId, name) {
  return createNotification(userId, {
    type: 'listing',
 title: ' Listing approved!',
    body: `"${name}" is now live on Wanda`,
 icon: '',
    link: '/explore',
  })
}

export function notifyListingRejected(userId, name) {
  return createNotification(userId, {
    type: 'listing',
 title: ' Listing needs changes',
    body: `"${name}" was not approved. Please review and resubmit.`,
 icon: '',
    link: '/list-your-business/form',
  })
}

export function notifyNewDeal(userId, business) {
  return createNotification(userId, {
    type: 'deal',
 title: ' New deal!',
    body: `${business} just posted a deal for you`,
 icon: '',
    link: '/deals',
  })
}

export function notifyCommunity(userId, who, action) {
  return createNotification(userId, {
    type: 'community',
 title: ` ${who} ${action}`,
    body: 'Tap to see the conversation',
 icon: '',
    link: '/community',
  })
}

export function notifyDailyReward(userId) {
  return createNotification(userId, {
    type: 'daily_reward',
 title: ' Daily reward ready!',
    body: 'Log in and claim your reward before it expires',
 icon: '',
    link: '/dashboard',
  })
}

// ── Browser / OS Push Notifications ──────────────────

/** Check if browser supports notifications */
export function pushSupported() {
  return 'Notification' in window && 'serviceWorker' in navigator
}

/** Request notification permission */
export async function requestPushPermission() {
  if (!pushSupported()) return 'unsupported'
  const result = await Notification.requestPermission()
  return result // 'granted', 'denied', 'default'
}

/** Show a browser notification (if granted) */
export function showBrowserNotification(title, body) {
  if (!pushSupported()) return
  if (Notification.permission !== 'granted') return
  const options = { body, icon: '/icon-192.png', badge: '/icon-192.png', tag: `wanda-${Date.now()}` }
  // Android Chrome only allows notifications through the service worker
  navigator.serviceWorker?.ready
    .then((reg) => reg.showNotification(title, options))
    .catch(() => { try { new Notification(title, options) } catch { /* not supported here */ } })
}

/** Register service worker and subscribe to push (future use) */
export async function registerPushSubscription(userId) {
  if (!pushSupported() || !supabase || !userId) return null
  try {
    const registration = await navigator.serviceWorker.ready
    // For now, just ensure SW is registered. Full VAPID push
    // requires a server-side key pair, will be added when backend is ready.
    return registration
  } catch (e) {
    console.warn('Push registration failed:', e)
    return null
  }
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

/** Send a challenge notification via email */
export async function notifyChallengeEmail(email, challengerName, challengeUrl) {
  if (!email) return
  try {
    await fetch('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'challenge',
        to: email,
        data: { challengerName, challengeUrl },
      }),
    })
  } catch (e) {
    console.warn('Challenge email failed:', e.message)
  }
}

// ── Business Notifications ──────────────────────────────

/** Notify a business user to update their profile */
export function notifyBusinessProfileUpdate(userId) {
  return createNotification(userId, {
    type: 'business_update',
 title: ' Update Your Business Profile',
    body: 'Add your portfolio, cover image, bio, and contact details to attract more customers on Wanda!',
 icon: '',
    link: '/dashboard',
  })
}

/** Notify a business user to create their portfolio */
export function notifyBusinessPortfolio(userId) {
  return createNotification(userId, {
    type: 'business_update',
 title: ' Create Your Portfolio',
    body: 'Showcase your work! Add photos, descriptions, and services to your Wanda profile.',
 icon: '',
    link: '/dashboard',
  })
}

/** Send business update notification via email */
export async function notifyBusinessEmail(email, businessName) {
  if (!email) return
  try {
    await fetch('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'business_update',
        to: email,
        data: { businessName: businessName || 'your business' },
      }),
    })
  } catch (e) {
    console.warn('Business update email failed:', e.message)
  }
}

/** Broadcast notification + email to ALL business users */
export async function broadcastToBusinessUsers() {
  if (!supabase) return
  try {
    // Fetch all business listings (submitted_by is the owner column)
    const { data: businesses, error } = await supabase
      .from('business_listings')
      .select('submitted_by, name')
    if (error || !businesses?.length) return

    // Deduplicate by submitted_by
    const seen = new Set()
    const uniqueOwners = businesses.filter(b => {
      if (!b.submitted_by || seen.has(b.submitted_by)) return false
      seen.add(b.submitted_by)
      return true
    })

    // Send app + email notifications to each business user
    for (const biz of uniqueOwners) {
      try {
        // App notifications
        await notifyBusinessProfileUpdate(biz.submitted_by)
        await notifyBusinessPortfolio(biz.submitted_by)

        // Get email separately (simple query, no joins)
        const { data: profile } = await supabase
          .from('profiles')
          .select('email')
          .eq('id', biz.submitted_by)
          .maybeSingle()
        if (profile?.email) {
          notifyBusinessEmail(profile.email, biz.name).catch(() => {})
        }
      } catch { /* skip this user, continue with others */ }
    }
    console.log(`[Push] Broadcast sent to ${uniqueOwners.length} business users`)
  } catch (e) {
    console.warn('broadcastToBusinessUsers failed:', e.message)
  }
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
      }
    )
    .subscribe()
  return channel
}
