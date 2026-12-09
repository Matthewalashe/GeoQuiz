import { uuid } from './uuid.js'
import { createClient } from '@supabase/supabase-js'
import { preparePhoto, photoExt } from './imageOptimizer.js'
import { watchedFetch } from './network.js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, {
      global: { fetch: watchedFetch }, // so a page can tell "offline" from "nothing here"
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,     // Parse OAuth tokens from URL hash after redirect
        // NOTE: Do NOT use flowType:'pkce', it breaks PWA OAuth because
        // the code_verifier lives in PWA localStorage but the redirect
        // happens in the browser (different context). Implicit flow works.
      }
    })
  : null

// ---- Waitlist ----
export async function submitWaitlist({ name, email, role, message }) {
  if (!supabase) {
    throw new Error('Database connection unavailable. Please check your internet and try again.')
  }
  const row = { name, email }
  if (role) row.role = role
  if (message) row.message = message
  const { error } = await supabase.from('waitlist').insert([row])
  if (error) throw error

  // Send email notification (fire-and-forget)
  try {
    await fetch('https://formsubmit.co/ajax/donghinny91@gmail.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
 _subject: 'New GeoQuiz Waitlist Signup!',
        Name: name,
        Email: email,
        Role: role || 'Not specified',
        Message: message || 'None',
        _template: 'table',
      }),
    })
  } catch { /* email failure is non-critical */ }

  return { success: true }
}

/**
 * The one leaderboard every game feeds. period: 'all' (total XP), 'week' or 'season' (XP earned
 * in that time); game: one game's best scores. Falls back to total XP if the server function
 * (update-2026-10-11.sql) isn't installed yet.
 */
export async function fetchLeaderboard(limit = 30, { period = 'all', game = null } = {}) {
  if (!supabase) {
    throw new Error('Database connection unavailable.')
  }
  const toEntry = (u, score) => ({
    id: u.id,
    player_name: u.username || u.full_name || 'Explorer',
    avatar: u.avatar_url || '',
    score: Number(score) || 0,
    level: u.level || 1,
    streak: u.streak_days || 0,
  })
  const { data: board, error: rpcErr } = await supabase.rpc('leaderboard', { p_period: period, p_game: game, p_limit: limit })
  if (!rpcErr) return (board || []).map((u) => toEntry(u, u.score))
  if (period !== 'all' || game) return []
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, full_name, avatar_url, total_xp, level, streak_days')
    .order('total_xp', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data || []).map((u) => toEntry(u, u.total_xp))
}

// ---- Community Feed ----
const POSTS_KEY = 'geoquiz_community'

function getLocalPosts() {
  return JSON.parse(localStorage.getItem(POSTS_KEY) || '[]')
}
function saveLocalPosts(posts) {
  localStorage.setItem(POSTS_KEY, JSON.stringify(posts))
}

export async function createPost({ author, content, parentId = null, level = 1, avatar = '' }) {
  const post = {
    author, content: content.trim().slice(0, 500),
    parent_id: parentId, level, avatar, reported: false,
    likes: [],
  }
  if (!supabase) {
    const all = getLocalPosts()
    const newPost = { ...post, id: uuid(), created_at: new Date().toISOString() }
    all.unshift(newPost)
    saveLocalPosts(all.slice(0, 200))
    return newPost
  }
  const { data, error } = await supabase
    .from('community_posts')
    .insert([post])
    .select()
    .single()
  if (error) throw error
  return data
}

export async function toggleLike(postId, username) {
  if (!supabase) {
    const all = getLocalPosts()
    const post = all.find(p => p.id === postId)
    if (!post) return
    const idx = post.likes.indexOf(username)
    if (idx >= 0) post.likes.splice(idx, 1)
    else post.likes.push(username)
    saveLocalPosts(all)
    return post
  }
  // Fetch current likes, toggle, update
  const { data: current } = await supabase
    .from('community_posts')
    .select('likes')
    .eq('id', postId)
    .single()
  if (!current) return
  let likes = current.likes || []
  const idx = likes.indexOf(username)
  if (idx >= 0) likes = likes.filter(l => l !== username)
  else likes = [...likes, username]
  const { data, error } = await supabase
    .from('community_posts')
    .update({ likes })
    .eq('id', postId)
    .select()
    .single()
  if (error) throw error
  return data
}

// ---- Auth & Profiles ----

export async function signUp({ email, password, username, fullName }) {
  if (!supabase) throw new Error('Supabase not configured')
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        username: username || email.split('@')[0],
        full_name: fullName || '',
        avatar_url: '',
      }
    }
  })
  if (error) throw error
  return data
}

export async function signIn({ email, password }) {
  if (!supabase) throw new Error('Supabase not configured')
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function resetPassword(email) {
  if (!supabase) throw new Error('Supabase not configured')
  // Use production URL explicitly, PWA context may have a different origin
  const redirectUrl = window.location.hostname === 'localhost'
    ? window.location.origin + '/auth?mode=reset'
    : 'https://visitnaija.online/auth?mode=reset'
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: redirectUrl,
  })
  if (error) throw error
}

export async function updatePassword(newPassword) {
  if (!supabase) throw new Error('Supabase not configured')
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) throw error
}

export async function signOut() {
  if (!supabase) return
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

/**
 * A saved session the server no longer accepts (for example after Supabase's signing keys
 * change) is renewed with its refresh token; if that fails too it is cleared, so the person
 * sees a clean "sign in again" instead of a half-signed-in app. Returns the usable session
 * or null. Offline or a slow network leaves the session alone.
 */
export async function repairSession(session) {
  if (!supabase || !session) return session
  const { error } = await supabase.auth.getUser()
  if (!error) return session
  const rejected = error.status === 401 || error.status === 403 || /jwt|token|session|not found/i.test(error.message || '')
  if (!rejected) return session
  const { data, error: refreshError } = await supabase.auth.refreshSession()
  if (!refreshError && data?.session) return data.session
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
  return null
}

export async function getSession() {
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error) throw error
  return session
}

export function onAuthStateChange(callback) {
  return supabase.auth.onAuthStateChange(callback)
}

/** Profile fields anyone can read. Email, phone and preferences are private (my_profile). */
export const PUBLIC_PROFILE = 'id, updated_at, username, full_name, avatar_url, total_xp, streak_days, level, achievements, last_login, role, created_at, first_name, last_name, bio, location, referral_code, referral_count, website, social_links, is_business, business_name, business_category, portfolio_images, cover_image, verified'

const missingFn = (e) => /PGRST202|42883|schema cache|does not exist/i.test(`${e?.code} ${e?.message}`)

/** The signed-in person's own full profile, including their private fields. */
export async function getProfile(userId) {
  const { data, error } = await supabase.rpc('my_profile').maybeSingle()
  if (!error) return data
  if (!missingFn(error)) throw error
  // before the 14 October update every column was readable
  const { data: row, error: e2 } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (e2) throw e2
  return row
}

/**
 * CRITICAL: Ensures a profile row exists for the given user.
 * Call this after EVERY successful auth (signup, login, OAuth).
 * If the DB trigger (handle_new_user) failed or hasn't fired yet,
 * this creates the profile from the frontend side.
 */
export async function ensureProfile(user) {
  if (!supabase || !user) return null

  try {
    // First, try to get the existing profile
    const existing = await getProfile(user.id)

    if (existing) {
      // Profile exists: try to update missing core fields
      const updates = {}
      if (!existing.email && user.email) updates.email = user.email
      if (!existing.username || existing.username === 'Explorer') {
        const newUsername = user.user_metadata?.username || user.user_metadata?.name || user.email?.split('@')[0]
        if (newUsername && newUsername !== 'Explorer') updates.username = newUsername
      }
      if (!existing.full_name) {
        const name = user.user_metadata?.full_name || user.user_metadata?.name
        if (name) updates.full_name = name
      }
      if (!existing.avatar_url) {
        const avatar = user.user_metadata?.avatar_url || user.user_metadata?.picture
        if (avatar) updates.avatar_url = avatar
      }

      // Only update if there are actual core changes
      if (Object.keys(updates).length > 0) {
        updates.updated_at = new Date().toISOString()
        try {
          const { data: updated, error: updateErr } = await supabase
            .from('profiles')
            .update(updates)
            .eq('id', user.id)
            .select(PUBLIC_PROFILE)
            .single()
          if (!updateErr && updated) return { ...existing, ...updated }
        } catch { /* update is non-critical */ }
      }

      // Try to sync extended fields (bio, phone, etc.) separately
      // These columns may not exist yet if the migration hasn't run
      try {
        const extUpdates = {}
        if (existing.bio === undefined || existing.bio === null) extUpdates.bio = ''
        if (existing.phone === undefined || existing.phone === null) extUpdates.phone = ''
        if (existing.location === undefined || existing.location === null) extUpdates.location = ''
        if (existing.website === undefined || existing.website === null) extUpdates.website = ''
        if (existing.social_links === undefined || existing.social_links === null) extUpdates.social_links = {}
        if (existing.portfolio_images === undefined || existing.portfolio_images === null) extUpdates.portfolio_images = []
        if (existing.cover_image === undefined || existing.cover_image === null) extUpdates.cover_image = ''
        if (existing.preferences === undefined || existing.preferences === null) extUpdates.preferences = {}

        if (Object.keys(extUpdates).length > 0) {
          extUpdates.updated_at = new Date().toISOString()
          const { data: extUpdated } = await supabase
            .from('profiles')
            .update(extUpdates)
            .eq('id', user.id)
            .select(PUBLIC_PROFILE)
            .single()
          if (extUpdated) return { ...existing, ...extUpdated }
        }
      } catch {
        // Extended columns don't exist yet: that's OK, skip silently
      }

      return existing
    }

    // Profile doesn't exist: create with core fields only (safe for all schemas)
    const coreProfile = {
      id: user.id,
      email: user.email || '',
      username: user.user_metadata?.username || user.user_metadata?.name || user.email?.split('@')[0] || 'Explorer',
      full_name: user.user_metadata?.full_name || user.user_metadata?.name || '',
      avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || '',
      role: 'user',
      total_xp: 0,
      streak_days: 0,
      level: 1,
      achievements: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    const { data: created, error: insertErr } = await supabase
      .from('profiles')
      .upsert(coreProfile, { onConflict: 'id' })
      .select(PUBLIC_PROFILE)
      .single()

    if (insertErr) {
      console.warn('ensureProfile upsert failed:', insertErr.message)
      return coreProfile  // Return client-side fallback
    }

    return { ...coreProfile, ...created }
  } catch (err) {
    console.warn('ensureProfile failed:', err.message)
    // Absolute fallback: return a minimal profile so the UI works
    return {
      id: user.id,
      email: user.email || '',
      username: user.user_metadata?.username || user.email?.split('@')[0] || 'Explorer',
      full_name: user.user_metadata?.full_name || '',
      avatar_url: user.user_metadata?.avatar_url || '',
      role: 'user',
      total_xp: 0,
      streak_days: 0,
      level: 1,
    }
  }
}

export function isAdmin(profile) {
  return ['admin', 'moderator', 'editor'].includes(profile?.role)
}

export async function updateProfile(userId, updates) {
  const { data, error } = await supabase
    .from('profiles')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select(PUBLIC_PROFILE)
  if (error) {
    if (error.code === '23505') throw new Error('That username is already taken. Try another one.')
    throw new Error(error.message || 'Could not save your profile. Try again.')
  }
  if (!data?.length) throw new Error('Your profile didn’t save. Sign in again and retry.')
  window.dispatchEvent(new CustomEvent('wanda:profile-updated', { detail: data[0] }))
  return data[0]
}

/**
 * Send XP earned on this device to the server and take the server's total back, so every game
 * and every device add up to one figure (the leaderboard's). Only the part not sent yet goes up.
 */
export async function syncLocalProgress(userId) {
  if (!supabase || !userId) return
  const MARK = `wanda_xp_synced:${userId}`
  let local
  try { local = JSON.parse(localStorage.getItem('geoquiz_xp') || '{}') } catch { local = {} }
  const localTotal = local.totalXP || 0
  try {
    const { data: prof } = await supabase.from('profiles').select('total_xp, streak_days, username').eq('id', userId).maybeSingle()
    const serverTotal = prof?.total_xp || 0
    const marker = Number(localStorage.getItem(MARK))
    // first sync for this account on this device: send what was earned before signing in
    const unsent = Number.isFinite(marker) && localStorage.getItem(MARK) !== null ? localTotal - marker : localTotal - serverTotal
    let total = serverTotal
    if (unsent > 0) {
      const { data, error } = await supabase.rpc('add_xp', { p_amount: Math.round(unsent), p_source: 'app' })
      if (error) {
        // add_xp not installed yet (update-2026-10-11.sql): the older way, never lowering the server figure
        if (localTotal > serverTotal) {
          await supabase.from('profiles').update({ total_xp: localTotal, level: Math.floor(localTotal / 500) + 1, updated_at: new Date().toISOString() }).eq('id', userId)
          total = localTotal
        }
      } else {
        total = data?.total_xp ?? serverTotal
      }
    }
    const extra = {}
    if ((local.streakDays || 0) > (prof?.streak_days || 0)) extra.streak_days = local.streakDays
    const localPlayer = localStorage.getItem('geoquiz_player')
    if (localPlayer && !prof?.username) extra.username = localPlayer
    if (Object.keys(extra).length) await supabase.from('profiles').update(extra).eq('id', userId)

    // this device now shows the account's total
    local.totalXP = total
    local.level = Math.min(Math.floor(total / 500) + 1, 50)
    localStorage.setItem('geoquiz_xp', JSON.stringify(local))
    localStorage.setItem(MARK, String(total))
    localStorage.setItem('geoquiz_synced', 'true')
    window.dispatchEvent(new CustomEvent('wanda:xp-changed', { detail: { totalXP: total, level: local.level, xpAdded: 0 } }))
  } catch (err) {
    console.warn('syncLocalProgress error:', err.message)
  }
}

// ---- Profile Image Upload ----
export async function uploadProfileImage(userId, file) {
  if (!supabase) throw new Error('Supabase not configured')
  file = await preparePhoto(file, { maxWidth: 512, maxHeight: 512 })
  const path = `avatars/${userId}_${Date.now()}.${photoExt(file)}`
  const { error: uploadErr } = await supabase.storage.from('media').upload(path, file, { upsert: true, cacheControl: '31536000', contentType: file.type })
  if (uploadErr) throw uploadErr
  const { data: { publicUrl } } = supabase.storage.from('media').getPublicUrl(path)
  // Update profile with the new image URL
  await updateProfile(userId, { avatar_url: publicUrl })
  return publicUrl
}

// ---- Business Listing Image Upload ----
export async function uploadBusinessFile(file, prefix = 'photo') {
  if (!supabase) throw new Error('Supabase not configured')
  file = await preparePhoto(file, prefix === 'logo' ? { maxWidth: 640, maxHeight: 640 } : { maxWidth: 1600, maxHeight: 1600 })
  const path = `business/${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${photoExt(file)}`
  const { error: uploadErr } = await supabase.storage.from('media').upload(path, file, { upsert: true, cacheControl: '31536000', contentType: file.type })
  if (uploadErr) throw uploadErr
  const { data: { publicUrl } } = supabase.storage.from('media').getPublicUrl(path)
  return publicUrl
}

// ---- Cover / Banner Image Upload ----
export async function uploadCoverImage(userId, file) {
  if (!supabase) throw new Error('Supabase not configured')
  file = await preparePhoto(file, { maxWidth: 1600, maxHeight: 1600 })
  const path = `covers/${userId}_${Date.now()}.${photoExt(file)}`
  const { error: uploadErr } = await supabase.storage.from('media').upload(path, file, { upsert: true, cacheControl: '31536000', contentType: file.type })
  if (uploadErr) throw uploadErr
  const { data: { publicUrl } } = supabase.storage.from('media').getPublicUrl(path)
  await updateProfile(userId, { cover_image: publicUrl })
  return publicUrl
}

// ---- Favorites / Saved Places ----
export async function getFavorites(userId) {
  if (!supabase) {
    return JSON.parse(localStorage.getItem('wanda_favorites') || '[]')
  }
  const { data, error } = await supabase
    .from('saved_listings')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) {
    // Table might not exist yet
    if (error.code === '42P01') return []
    throw error
  }
  return data || []
}

export async function toggleFavorite(userId, listingId, listingData = {}) {
  if (!supabase) {
    const favs = JSON.parse(localStorage.getItem('wanda_favorites') || '[]')
    const idx = favs.findIndex(f => f.listing_id === listingId)
    if (idx >= 0) {
      favs.splice(idx, 1)
    } else {
      favs.push({ listing_id: listingId, ...listingData, created_at: new Date().toISOString() })
    }
    localStorage.setItem('wanda_favorites', JSON.stringify(favs))
    return { saved: idx < 0 }
  }
  // Check if already saved
  const { data: existing } = await supabase
    .from('saved_listings')
    .select('id')
    .eq('user_id', userId)
    .eq('listing_id', listingId)
    .maybeSingle()
  
  if (existing) {
    await supabase.from('saved_listings').delete().eq('id', existing.id)
    return { saved: false }
  } else {
    const { error } = await supabase.from('saved_listings').insert({
      user_id: userId,
      listing_id: listingId,
      listing_name: listingData.name || '',
      listing_category: listingData.category || '',
      listing_area: listingData.area || '',
      listing_photo: listingData.photo || '',
    })
    if (error) throw error
    return { saved: true }
  }
}

