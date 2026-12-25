// Posting Wanda's approved drafts (public.x_posts) to Instagram, Facebook and Threads, free through Meta's own APIs.
// Once each: an admin taps Connect in the CMS while signed in as Wanda. Facebook Login gives the Wanda Page and the
// Instagram account linked to it (a Page token that doesn't expire); Threads Login gives a 60-day token we refresh.
// Tokens live server-side in public.social_auth (row level security on, no policies). Drafts are approved one by one.
// Env (Vercel, never in code): META_APP_ID, META_APP_SECRET, THREADS_APP_ID, THREADS_APP_SECRET.
import crypto from 'crypto'
import { userFromToken, serviceRest, supabaseConfigured } from './_supabase.js'

const SITE = 'https://visitnaija.online'
const V = 'v23.0'
const FB = `https://graph.facebook.com/${V}`
const TH = 'https://graph.threads.net/v1.0'
const META_ID = process.env.META_APP_ID || ''
const META_SECRET = process.env.META_APP_SECRET || ''
const TH_ID = process.env.THREADS_APP_ID || ''
const TH_SECRET = process.env.THREADS_APP_SECRET || ''
const REDIRECT = { meta: `${SITE}/api/meta/callback`, threads: `${SITE}/api/threads/callback` }
const META_SCOPES = 'pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish,business_management'
const TH_SCOPES = 'threads_basic,threads_content_publish'
export const NETWORKS = ['instagram', 'facebook', 'threads']
const configured = { meta: () => !!(META_ID && META_SECRET), threads: () => !!(TH_ID && TH_SECRET) }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const metaError = (j, status) => j?.error?.error_user_msg || j?.error?.message || j?.error_message || `Meta said no (${status})`

async function call(url, { method = 'GET', params = {} } = {}) {
  const q = new URLSearchParams(params)
  const r = method === 'GET'
    ? await fetch(`${url}${url.includes('?') ? '&' : '?'}${q}`)
    : await fetch(url, { method, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: q.toString() })
  const j = await r.json().catch(() => null)
  if (!r.ok || j?.error) throw new Error(metaError(j, r.status))
  return j
}

const authRow = async (provider) => (await serviceRest(`social_auth?provider=eq.${provider}&select=*`).catch(() => []))?.[0] || null
const saveAuth = (provider, fields) => serviceRest('social_auth', { method: 'POST', body: { provider, ...fields, updated_at: new Date().toISOString() } })

// Only our own pictures go out: the site's images and our Supabase storage
const OWN = /^https:\/\/(visitnaija\.online|www\.visitnaija\.online|[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public)\//i
function photosOf(post) {
  const list = (Array.isArray(post.image_urls) && post.image_urls.length ? post.image_urls : [post.image_url]).filter(Boolean).slice(0, 10)
  const bad = list.find((u) => !OWN.test(u))
  if (bad) throw new Error('Use photos from Wanda (the site or our storage)')
  return list
}

/* ─── Facebook Page ─── */
async function toFacebook(a, text, photos) {
  const token = a.access_token
  if (!photos.length) {
    const j = await call(`${FB}/${a.page_id}/feed`, { method: 'POST', params: { message: text, access_token: token } })
    return { id: j.id, url: `https://www.facebook.com/${j.id}` }
  }
  if (photos.length === 1) {
    const j = await call(`${FB}/${a.page_id}/photos`, { method: 'POST', params: { url: photos[0], message: text, access_token: token } })
    return { id: j.post_id || j.id, url: `https://www.facebook.com/${j.post_id || j.id}` }
  }
  const ids = []
  for (const url of photos) ids.push((await call(`${FB}/${a.page_id}/photos`, { method: 'POST', params: { url, published: 'false', access_token: token } })).id)
  const params = { message: text, access_token: token }
  ids.forEach((id, i) => { params[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id }) })
  const j = await call(`${FB}/${a.page_id}/feed`, { method: 'POST', params })
  return { id: j.id, url: `https://www.facebook.com/${j.id}` }
}

/* ─── Instagram (the account linked to the Page) ─── */
async function ready(base, id, token, field) {
  for (let i = 0; i < 20; i++) {
    const j = await call(`${base}/${id}`, { params: { fields: field, access_token: token } })
    const s = j[field]
    if (s === 'FINISHED' || s === 'PUBLISHED') return
    if (s === 'ERROR' || s === 'EXPIRED') throw new Error(j.error_message || 'The photo couldn’t be processed')
    await sleep(1500)
  }
  throw new Error('Still processing. Try again in a minute.')
}

async function toInstagram(a, text, photos) {
  if (!a.ig_id) throw new Error('Link Wanda’s Instagram to the Facebook Page, then connect again')
  if (!photos.length) throw new Error('Instagram needs a photo')
  const token = a.access_token
  let creation
  if (photos.length === 1) {
    creation = (await call(`${FB}/${a.ig_id}/media`, { method: 'POST', params: { image_url: photos[0], caption: text, access_token: token } })).id
  } else {
    const kids = []
    for (const url of photos) kids.push((await call(`${FB}/${a.ig_id}/media`, { method: 'POST', params: { image_url: url, is_carousel_item: 'true', access_token: token } })).id)
    for (const k of kids) await ready(FB, k, token, 'status_code')
    creation = (await call(`${FB}/${a.ig_id}/media`, { method: 'POST', params: { media_type: 'CAROUSEL', children: kids.join(','), caption: text, access_token: token } })).id
  }
  await ready(FB, creation, token, 'status_code')
  const id = (await call(`${FB}/${a.ig_id}/media_publish`, { method: 'POST', params: { creation_id: creation, access_token: token } })).id
  const link = await call(`${FB}/${id}`, { params: { fields: 'permalink', access_token: token } }).catch(() => null)
  return { id, url: link?.permalink || `https://www.instagram.com/${a.ig_username || ''}` }
}

/* ─── Threads ─── */
async function threadsToken(a) {
  if (!a?.access_token) throw new Error('Connect Threads first')
  const left = new Date(a.expires_at).getTime() - Date.now()
  if (left < 0) throw new Error('Connect Threads again')
  // refresh once it's at least a day old and has under ten days left
  if (left < 10 * 864e5 && Date.now() - new Date(a.updated_at).getTime() > 864e5) {
    const j = await call('https://graph.threads.net/refresh_access_token', { params: { grant_type: 'th_refresh_token', access_token: a.access_token } })
    await saveAuth('threads', { access_token: j.access_token, expires_at: new Date(Date.now() + (Number(j.expires_in) || 5184000) * 1000).toISOString() })
    return j.access_token
  }
  return a.access_token
}

async function toThreads(a, text, photos) {
  if (text.length > 500) throw new Error('Threads posts are up to 500 characters')
  const token = await threadsToken(a)
  const uid = a.account_id
  let creation
  if (photos.length <= 1) {
    creation = (await call(`${TH}/${uid}/threads`, { method: 'POST', params: { media_type: photos.length ? 'IMAGE' : 'TEXT', text, ...(photos[0] ? { image_url: photos[0] } : {}), access_token: token } })).id
  } else {
    const kids = []
    for (const url of photos) kids.push((await call(`${TH}/${uid}/threads`, { method: 'POST', params: { media_type: 'IMAGE', image_url: url, is_carousel_item: 'true', access_token: token } })).id)
    for (const k of kids) await ready(TH, k, token, 'status')
    creation = (await call(`${TH}/${uid}/threads`, { method: 'POST', params: { media_type: 'CAROUSEL', children: kids.join(','), text, access_token: token } })).id
  }
  await ready(TH, creation, token, 'status')
  const id = (await call(`${TH}/${uid}/threads_publish`, { method: 'POST', params: { creation_id: creation, access_token: token } })).id
  const link = await call(`${TH}/${id}`, { params: { fields: 'permalink', access_token: token } }).catch(() => null)
  return { id, url: link?.permalink || `https://www.threads.net/@${a.account_name || ''}` }
}

async function admin(req) {
  const who = await userFromToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''))
  if (!who) return null
  const me = await serviceRest(`profiles?id=eq.${who.id}&select=role`)
  return me?.[0] && ['admin', 'super_admin'].includes(String(me[0].role || '').toLowerCase()) ? who : null
}

/**
 * { type: 'social_status' }               → { meta: {configured, page, instagram}, threads: {configured, username} }
 * { type: 'social_connect', provider }    → { url } for Facebook Login or Threads Login
 * { type: 'social_post', id }             → posts that draft to its networks (only those not posted yet)
 */
export async function socialPost(req, res, body) {
  if (!supabaseConfigured()) { res.status(500).json({ error: 'Server not configured' }); return }
  const who = await admin(req)
  if (!who) { res.status(403).json({ error: 'Admins only' }); return }

  if (body.type === 'social_status') {
    const [m, t] = await Promise.all([authRow('meta'), authRow('threads')])
    res.status(200).json({
      meta: { configured: configured.meta(), page: m?.page_name || null, instagram: m?.ig_username || null },
      threads: { configured: configured.threads(), username: t?.account_name || null, expires_at: t?.expires_at || null },
    })
    return
  }

  if (body.type === 'social_connect') {
    const provider = body.provider === 'threads' ? 'threads' : 'meta'
    if (!configured[provider]()) { res.status(503).json({ error: provider === 'threads' ? 'Add THREADS_APP_ID and THREADS_APP_SECRET in Vercel first' : 'Add META_APP_ID and META_APP_SECRET in Vercel first' }); return }
    const state = crypto.randomBytes(24).toString('hex')
    await serviceRest('social_auth_state', { method: 'POST', body: { state, provider, admin_id: who.id } })
    const url = provider === 'threads'
      ? `https://threads.net/oauth/authorize?${new URLSearchParams({ client_id: TH_ID, redirect_uri: REDIRECT.threads, scope: TH_SCOPES, response_type: 'code', state })}`
      : `https://www.facebook.com/${V}/dialog/oauth?${new URLSearchParams({ client_id: META_ID, redirect_uri: REDIRECT.meta, scope: META_SCOPES, response_type: 'code', state })}`
    res.status(200).json({ url })
    return
  }

  const id = String(body.id || '')
  if (!/^[0-9a-f-]{36}$/i.test(id)) { res.status(400).json({ error: 'Missing post' }); return }
  // claim it: only a draft or a failed post moves to sending, so a double tap can't post twice
  const claimed = await serviceRest(`x_posts?id=eq.${id}&status=in.(draft,failed)`, { method: 'PATCH', body: { status: 'sending', error: null, updated_at: new Date().toISOString() } })
  const post = claimed?.[0]
  if (!post) { res.status(409).json({ error: 'Already posted or being posted' }); return }

  const results = { ...(post.results || {}) }
  const targets = (Array.isArray(post.targets) && post.targets.length ? post.targets : NETWORKS).filter((n) => NETWORKS.includes(n))
  try {
    const photos = photosOf(post)
    const [m, t] = await Promise.all([authRow('meta'), authRow('threads')])
    // one network failing doesn't stop the others; a retry only redoes the ones that failed
    for (const n of targets) {
      if (results[n]?.id) continue
      try {
        if (n !== 'threads' && !m?.access_token) throw new Error('Connect Facebook and Instagram first')
        if (n === 'threads' && !t?.access_token) throw new Error('Connect Threads first')
        const out = n === 'facebook' ? await toFacebook(m, post.text, photos) : n === 'instagram' ? await toInstagram(m, post.text, photos) : await toThreads(t, post.text, photos)
        results[n] = { ...out, at: new Date().toISOString() }
      } catch (err) {
        results[n] = { error: String(err.message).slice(0, 300) }
      }
    }
  } catch (err) {
    for (const n of targets) if (!results[n]?.id) results[n] = { error: String(err.message).slice(0, 300) }
  }
  const done = targets.every((n) => results[n]?.id)
  const failed = targets.filter((n) => !results[n]?.id).map((n) => `${n}: ${results[n]?.error}`).join(' · ')
  await serviceRest(`x_posts?id=eq.${id}`, {
    method: 'PATCH',
    body: { status: done ? 'posted' : 'failed', results, error: done ? null : failed.slice(0, 600), ...(done ? { posted_at: new Date().toISOString(), posted_by: who.id } : {}), updated_at: new Date().toISOString() },
  }).catch(() => {})
  res.status(done ? 200 : 502).json({ ok: done, results, ...(done ? {} : { error: failed }) })
}

/** GET /api/meta/callback or /api/threads/callback: Meta sends the admin back here after they allow Wanda. */
export async function socialCallback(req, res, provider) {
  const back = (q) => { res.statusCode = 302; res.setHeader('Location', `${SITE}/admin?tab=x&${provider}=${q}`); res.end() }
  const { code, state, error } = req.query || {}
  if (error || !code || !state) { back('cancelled'); return }
  const rows = await serviceRest(`social_auth_state?state=eq.${encodeURIComponent(String(state))}&select=*`).catch(() => [])
  const pending = rows?.[0]
  await serviceRest(`social_auth_state?state=eq.${encodeURIComponent(String(state))}`, { method: 'DELETE' }).catch(() => {})
  if (!pending || pending.provider !== provider || Date.now() - new Date(pending.created_at).getTime() > 15 * 60e3) { back('expired'); return }
  try {
    if (provider === 'meta') {
      const short = await call(`${FB}/oauth/access_token`, { params: { client_id: META_ID, client_secret: META_SECRET, redirect_uri: REDIRECT.meta, code: String(code) } })
      const long = await call(`${FB}/oauth/access_token`, { params: { grant_type: 'fb_exchange_token', client_id: META_ID, client_secret: META_SECRET, fb_exchange_token: short.access_token } })
      const pages = (await call(`${FB}/me/accounts`, { params: { fields: 'id,name,access_token,instagram_business_account{id,username}', access_token: long.access_token } })).data || []
      // the Page with Instagram linked, else the first
      const page = pages.find((p) => p.instagram_business_account) || pages[0]
      if (!page) throw new Error('No Facebook Page on this login')
      await saveAuth('meta', {
        access_token: page.access_token, expires_at: null, page_id: page.id, page_name: page.name,
        ig_id: page.instagram_business_account?.id || null, ig_username: page.instagram_business_account?.username || null, connected_by: pending.admin_id,
      })
    } else {
      const short = await call('https://graph.threads.net/oauth/access_token', { method: 'POST', params: { client_id: TH_ID, client_secret: TH_SECRET, grant_type: 'authorization_code', redirect_uri: REDIRECT.threads, code: String(code) } })
      const long = await call('https://graph.threads.net/access_token', { params: { grant_type: 'th_exchange_token', client_secret: TH_SECRET, access_token: short.access_token } })
      const me = await call(`${TH}/me`, { params: { fields: 'id,username', access_token: long.access_token } })
      await saveAuth('threads', {
        access_token: long.access_token, expires_at: new Date(Date.now() + (Number(long.expires_in) || 5184000) * 1000).toISOString(),
        account_id: me.id, account_name: me.username || null, connected_by: pending.admin_id,
      })
    }
    back('connected')
  } catch (err) {
    console.error(`[social] ${provider} callback: ${err.message}`)
    back('failed')
  }
}
