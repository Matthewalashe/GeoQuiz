// Posting to Wanda's X account from the CMS (OAuth 2.0: X apps made after 1 Dec 2026 can't use OAuth 1.0a).
// Once: an admin taps Connect X in the CMS while signed in to X as Wanda; X sends them back to /api/x/callback (a rewrite
// to this router) and we keep the tokens server-side in public.x_auth (no client access). Then an admin approves a draft in
// public.x_posts and this sends it, with its photo if any, refreshing the token when it has expired.
// Env (Vercel, never in code): X_CLIENT_ID, X_CLIENT_SECRET from the developer.x.com app (Web app, Read and write).
import crypto from 'crypto'
import { userFromToken, serviceRest, supabaseConfigured } from './_supabase.js'

const CLIENT_ID = process.env.X_CLIENT_ID || ''
const CLIENT_SECRET = process.env.X_CLIENT_SECRET || ''
const SITE = 'https://visitnaija.online'
const REDIRECT = `${SITE}/api/x/callback`
const SCOPES = 'tweet.read tweet.write users.read media.write offline.access'
const API = 'https://api.x.com'
export const xConfigured = () => !!(CLIENT_ID && CLIENT_SECRET)

const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const basic = () => `Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64')}`
const xError = (j, status) => j?.error_description || j?.detail || j?.errors?.[0]?.message || j?.title || j?.error || `X said no (${status})`

async function tokenRequest(params) {
  const r = await fetch(`${API}/2/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: basic(), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  })
  const j = await r.json().catch(() => null)
  if (!r.ok || !j?.access_token) throw new Error(xError(j, r.status))
  return j
}

const saveTokens = (t, extra = {}) => serviceRest('x_auth', {
  method: 'POST',
  body: { id: 1, access_token: t.access_token, refresh_token: t.refresh_token || null, expires_at: new Date(Date.now() + (Number(t.expires_in) || 7200) * 1000).toISOString(), updated_at: new Date().toISOString(), ...extra },
})

// A working access token: the saved one, or a fresh one from the refresh token (X rotates it, so we save the new one).
async function accessToken() {
  const row = (await serviceRest('x_auth?id=eq.1&select=*'))?.[0]
  if (!row?.access_token) throw new Error('Connect X first')
  if (new Date(row.expires_at).getTime() - 60e3 > Date.now()) return row.access_token
  if (!row.refresh_token) throw new Error('Connect X again')
  const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: row.refresh_token, client_id: CLIENT_ID })
  await saveTokens(t)
  return t.access_token
}

// Only our own pictures go up: the site's images and our Supabase storage, under 5 MB.
const OWN = /^https:\/\/(visitnaija\.online|www\.visitnaija\.online|[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public)\//i
async function uploadImage(url, token) {
  if (!OWN.test(url)) throw new Error('Use a photo from Wanda (the site or our storage)')
  const r = await fetch(url)
  if (!r.ok) throw new Error('Couldn’t load the photo')
  const type = (r.headers.get('content-type') || 'image/jpeg').split(';')[0]
  if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) throw new Error('The photo must be a JPG, PNG, WebP or GIF')
  const buf = Buffer.from(await r.arrayBuffer())
  if (buf.length > 5 * 1024 * 1024) throw new Error('The photo is over 5 MB')
  const form = new FormData()
  form.append('media', new Blob([buf], { type }), 'photo')
  form.append('media_category', 'tweet_image')
  const up = await fetch(`${API}/2/media/upload`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form })
  const j = await up.json().catch(() => null)
  const id = j?.data?.id || j?.media_id_string
  if (!up.ok || !id) throw new Error(`Photo upload failed: ${xError(j, up.status)}`)
  return id
}

async function tweet(text, mediaId, token) {
  const r = await fetch(`${API}/2/tweets`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, ...(mediaId ? { media: { media_ids: [mediaId] } } : {}) }),
  })
  const j = await r.json().catch(() => null)
  if (!r.ok || !j?.data?.id) throw new Error(xError(j, r.status))
  return j.data.id
}

async function admin(req) {
  const who = await userFromToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''))
  if (!who) return null
  const me = await serviceRest(`profiles?id=eq.${who.id}&select=role`)
  return me?.[0] && ['admin', 'super_admin'].includes(String(me[0].role || '').toLowerCase()) ? who : null
}

/**
 * { type: 'x_status' }  → { configured, connected, username }
 * { type: 'x_connect' } → { url } to send the admin to X's consent page
 * { type: 'x_post', id } → sends that draft, once
 */
export async function xPost(req, res, body) {
  if (!supabaseConfigured()) { res.status(500).json({ error: 'Server not configured' }); return }
  const who = await admin(req)
  if (!who) { res.status(403).json({ error: 'Admins only' }); return }

  if (body.type === 'x_status') {
    const row = xConfigured() ? (await serviceRest('x_auth?id=eq.1&select=username,refresh_token,updated_at').catch(() => []))?.[0] : null
    res.status(200).json({ configured: xConfigured(), connected: !!row?.refresh_token, username: row?.username || null, ready: xConfigured() && !!row?.refresh_token })
    return
  }
  if (!xConfigured()) { res.status(503).json({ error: 'Add X_CLIENT_ID and X_CLIENT_SECRET in Vercel first' }); return }

  if (body.type === 'x_connect') {
    const state = b64url(crypto.randomBytes(24))
    const verifier = b64url(crypto.randomBytes(48))
    const challenge = b64url(crypto.createHash('sha256').update(verifier).digest())
    await serviceRest('x_auth_state', { method: 'POST', body: { state, verifier, admin_id: who.id } })
    const q = new URLSearchParams({ response_type: 'code', client_id: CLIENT_ID, redirect_uri: REDIRECT, scope: SCOPES, state, code_challenge: challenge, code_challenge_method: 'S256' })
    res.status(200).json({ url: `https://x.com/i/oauth2/authorize?${q}` })
    return
  }

  const id = String(body.id || '')
  if (!/^[0-9a-f-]{36}$/i.test(id)) { res.status(400).json({ error: 'Missing post' }); return }
  // claim it: only a draft or a failed post moves to sending, so a double tap can't post twice
  const claimed = await serviceRest(`x_posts?id=eq.${id}&status=in.(draft,failed)`, { method: 'PATCH', body: { status: 'sending', error: null, updated_at: new Date().toISOString() } })
  const post = claimed?.[0]
  if (!post) { res.status(409).json({ error: 'Already posted or being posted' }); return }

  try {
    const token = await accessToken()
    const mediaId = post.image_url ? await uploadImage(post.image_url, token) : null
    const tweetId = await tweet(post.text, mediaId, token)
    await serviceRest(`x_posts?id=eq.${id}`, { method: 'PATCH', body: { status: 'posted', tweet_id: tweetId, posted_at: new Date().toISOString(), posted_by: who.id, updated_at: new Date().toISOString() } })
    res.status(200).json({ ok: true, tweet_id: tweetId })
  } catch (err) {
    await serviceRest(`x_posts?id=eq.${id}`, { method: 'PATCH', body: { status: 'failed', error: String(err.message).slice(0, 300), updated_at: new Date().toISOString() } }).catch(() => {})
    res.status(502).json({ error: err.message })
  }
}

/** GET /api/x/callback?code&state: X sends the admin back here after they allow Wanda. */
export async function xCallback(req, res) {
  const back = (q) => { res.statusCode = 302; res.setHeader('Location', `${SITE}/admin?tab=x&x=${q}`); res.end() }
  const { code, state, error } = req.query || {}
  if (error || !code || !state) { back('cancelled'); return }
  const rows = await serviceRest(`x_auth_state?state=eq.${encodeURIComponent(String(state))}&select=*`).catch(() => [])
  const pending = rows?.[0]
  await serviceRest(`x_auth_state?state=eq.${encodeURIComponent(String(state))}`, { method: 'DELETE' }).catch(() => {})
  if (!pending || Date.now() - new Date(pending.created_at).getTime() > 15 * 60e3) { back('expired'); return }
  try {
    const t = await tokenRequest({ grant_type: 'authorization_code', code: String(code), redirect_uri: REDIRECT, code_verifier: pending.verifier, client_id: CLIENT_ID })
    const me = await fetch(`${API}/2/users/me`, { headers: { Authorization: `Bearer ${t.access_token}` } }).then((r) => r.json()).catch(() => null)
    await saveTokens(t, { username: me?.data?.username || null, connected_by: pending.admin_id })
    back('connected')
  } catch (err) {
    console.error('[x] callback: ' + err.message)
    back('failed')
  }
}
