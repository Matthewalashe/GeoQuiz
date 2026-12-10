// POST /api/track  { token?, events: [...] }: first-party usage analytics.
// Sent with navigator.sendBeacon (so no auth header: the access token, if any, rides in the body).
// Location comes from Vercel's edge headers; the IP address itself is never stored.
import { supabaseConfigured, anonConfigured, userFromToken, serviceRpc, anonRpc } from './_supabase.js'
import { geo as geoLookup } from './_geo.js'

const EVENTS = new Set(['session_start', 'page_view', 'page_time', 'feature', 'install_prompt', 'install', 'launch', 'error', 'engaged'])
// robots aren't visitors (keep in step with BOT_UA in src/lib/analytics.js)
const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|vercel|python|curl|wget|phantom|puppeteer|playwright|selenium|chrome-lighthouse|gtmetrix|pingdom|uptime/i
const VERTICALS = new Set(['home', 'explore', 'events', 'games', 'world', 'artisans', 'business', 'messages', 'deals', 'account', 'admin', 'other'])
const ID = /^[A-Za-z0-9_-]{8,64}$/
const MAX_BATCH = 60

const str = (v, n) => (typeof v === 'string' && v ? v.slice(0, n) : null)
const smallProps = (p) => { try { return JSON.stringify(p).length <= 2000 ? p : { truncated: true } } catch { return null } }
const header = (req, k) => { const v = req.headers[k]; try { return v ? decodeURIComponent(String(v)) : null } catch { return String(v) } }

function readJson(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body)
  if (typeof req.body === 'string') return Promise.resolve(JSON.parse(req.body))
  return new Promise((resolve, reject) => {
    let s = ''
    req.on('data', (c) => { s += c; if (s.length > 200000) reject(new Error('too large')) })
    req.on('end', () => { try { resolve(JSON.parse(s || '{}')) } catch (e) { reject(e) } })
    req.on('error', reject)
  })
}

export default async function handler(req, res) {
  // /api/geo (rewritten here): addresses and map points for the listing form
  if (req.method === 'GET' && req.query?.geo) { await geoLookup(req, res); return }
  if (req.method !== 'POST') { res.status(405).end(); return }
  if (!anonConfigured()) { res.status(204).end(); return }
  if (BOT_UA.test(String(req.headers['user-agent'] || ''))) { res.status(204).end(); return }
  const trusted = supabaseConfigured() // with the service key; otherwise the database checks each row itself
  let body
  try { body = await readJson(req) } catch { res.status(400).end(); return }
  const token = typeof body.token === 'string' && body.token.length < 4000 ? body.token : null
  // live now: a heartbeat every 45 s while Wanda is open (see presence_ping in SQL)
  if (body?.ping && ID.test(body.ping.device_id || '')) {
    const p = body.ping
    const args = { p_device: p.device_id, p_path: str(p.path, 200), p_vertical: VERTICALS.has(p.vertical) ? p.vertical : null, p_platform: str(p.platform, 20),
      p_standalone: !!p.standalone, p_city: header(req, 'x-vercel-ip-city'), p_country: header(req, 'x-vercel-ip-country') }
    await anonRpc('presence_ping', args, token).catch(() => (token ? anonRpc('presence_ping', args).catch(() => {}) : null))
  }
  const events = Array.isArray(body?.events) ? body.events.slice(0, MAX_BATCH) : []
  if (!events.length) { res.status(204).end(); return }

  const user = trusted && token ? await userFromToken(token).catch(() => null) : null
  const geo = {
    country: header(req, 'x-vercel-ip-country'),
    region: header(req, 'x-vercel-ip-country-region'),
    city: header(req, 'x-vercel-ip-city'),
  }
  const now = Date.now()
  const rows = []
  for (const e of events) {
    if (!e || !EVENTS.has(e.event) || !ID.test(e.device_id || '') || !ID.test(e.session_id || '')) continue
    const at = Number(e.t)
    rows.push({
      at: new Date(Number.isFinite(at) && at > now - 7 * 864e5 && at <= now + 6e4 ? at : now).toISOString(),
      device_id: e.device_id,
      session_id: e.session_id,
      user_id: user?.id || null,
      event: e.event,
      path: str(e.path, 200),
      feature: str(e.feature, 80),
      vertical: VERTICALS.has(e.vertical) ? e.vertical : null,
      duration_ms: Number.isFinite(e.duration_ms) ? Math.max(0, Math.min(Math.round(e.duration_ms), 3600000)) : null,
      standalone: !!e.standalone,
      platform: str(e.platform, 20),
      app_version: str(e.app_version, 20),
      ...geo,
      ...(e.props && typeof e.props === 'object' ? { props: smallProps(e.props) } : {}),
    })
  }
  if (!rows.length) { res.status(204).end(); return }
  try {
    if (trusted) await serviceRpc('analytics_ingest', { p_rows: rows })
    else {
      // analytics_track sets the user from the token; an expired token falls back to anonymous
      await anonRpc('analytics_track', { p_rows: rows }, token).catch((e) => (token && /JWT|token/i.test(e.message) ? anonRpc('analytics_track', { p_rows: rows }) : Promise.reject(e)))
    }
    res.status(204).end()
  } catch (err) {
    console.error('track', err.message)
    res.status(500).end()
  }
}
