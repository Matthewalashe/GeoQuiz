// Posting to Wanda's X account from the CMS. An admin approves a draft in public.x_posts; this sends it (with its photo, if
// any) and records the result. Env (Vercel project settings, never in code): X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN,
// X_ACCESS_SECRET, from a developer.x.com app on the Wanda account with read and write access.
import crypto from 'crypto'
import { userFromToken, serviceRest, supabaseConfigured } from './_supabase.js'

const KEY = process.env.X_API_KEY || ''
const SECRET = process.env.X_API_SECRET || ''
const TOKEN = process.env.X_ACCESS_TOKEN || ''
const TOKEN_SECRET = process.env.X_ACCESS_SECRET || ''
export const xConfigured = () => !!(KEY && SECRET && TOKEN && TOKEN_SECRET)

const API = 'https://api.x.com'
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)

// OAuth 1.0a user-context header. JSON and multipart bodies are not part of the signature.
function oauthHeader(method, url) {
  const u = new URL(url)
  const o = {
    oauth_consumer_key: KEY, oauth_nonce: crypto.randomBytes(16).toString('hex'), oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: String(Math.floor(Date.now() / 1000)), oauth_token: TOKEN, oauth_version: '1.0',
  }
  const params = [...Object.entries(o), ...u.searchParams.entries()].map(([k, v]) => [enc(k), enc(v)]).sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1))
  const base = [method.toUpperCase(), enc(`${u.origin}${u.pathname}`), enc(params.map(([k, v]) => `${k}=${v}`).join('&'))].join('&')
  o.oauth_signature = crypto.createHmac('sha1', `${enc(SECRET)}&${enc(TOKEN_SECRET)}`).update(base).digest('base64')
  return `OAuth ${Object.entries(o).map(([k, v]) => `${enc(k)}="${enc(v)}"`).join(', ')}`
}

const xError = (j, status) => j?.detail || j?.errors?.[0]?.message || j?.title || `X said no (${status})`

// Only our own pictures go up: the site's images and our Supabase storage, under 5 MB.
const OWN = /^https:\/\/(visitnaija\.online|www\.visitnaija\.online|[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public)\//i
async function uploadImage(url) {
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
  const endpoint = `${API}/2/media/upload`
  const up = await fetch(endpoint, { method: 'POST', headers: { Authorization: oauthHeader('POST', endpoint) }, body: form })
  const j = await up.json().catch(() => null)
  const id = j?.data?.id || j?.media_id_string
  if (!up.ok || !id) throw new Error(`Photo upload failed: ${xError(j, up.status)}`)
  return id
}

async function tweet(text, mediaId) {
  const endpoint = `${API}/2/tweets`
  const r = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: oauthHeader('POST', endpoint), 'Content-Type': 'application/json' },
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

/** { type: 'x_status' } → { ready }  ·  { type: 'x_post', id } → sends that draft, once. */
export async function xPost(req, res, body) {
  if (!supabaseConfigured()) { res.status(500).json({ error: 'Server not configured' }); return }
  const who = await admin(req)
  if (!who) { res.status(403).json({ error: 'Admins only' }); return }
  if (body.type === 'x_status') { res.status(200).json({ ready: xConfigured() }); return }
  if (!xConfigured()) { res.status(503).json({ error: 'Add the X keys in Vercel first' }); return }

  const id = String(body.id || '')
  if (!/^[0-9a-f-]{36}$/i.test(id)) { res.status(400).json({ error: 'Missing post' }); return }
  // claim it: only a draft or a failed post moves to sending, so a double tap can't post twice
  const claimed = await serviceRest(`x_posts?id=eq.${id}&status=in.(draft,failed)`, { method: 'PATCH', body: { status: 'sending', error: null, updated_at: new Date().toISOString() } })
  const post = claimed?.[0]
  if (!post) { res.status(409).json({ error: 'Already posted or being posted' }); return }

  try {
    const mediaId = post.image_url ? await uploadImage(post.image_url) : null
    const tweetId = await tweet(post.text, mediaId)
    await serviceRest(`x_posts?id=eq.${id}`, { method: 'PATCH', body: { status: 'posted', tweet_id: tweetId, posted_at: new Date().toISOString(), posted_by: who.id, updated_at: new Date().toISOString() } })
    res.status(200).json({ ok: true, tweet_id: tweetId })
  } catch (err) {
    await serviceRest(`x_posts?id=eq.${id}`, { method: 'PATCH', body: { status: 'failed', error: String(err.message).slice(0, 300), updated_at: new Date().toISOString() } }).catch(() => {})
    res.status(502).json({ error: err.message })
  }
}
