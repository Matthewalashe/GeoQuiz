// Push a Wanda notification to the person's phones and computers (Web Push), so it arrives even when
// the app is closed, like X. The database calls this (pg_net) right after a notification row is
// added; the body only carries the row id. We read the row with the service role and mark it pushed
// first, so a call can't invent a message and each notification is pushed once.
// Env: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, plus the Supabase keys (see _supabase.js).
import webpush from 'web-push'
import { anonRpc, serviceRest, supabaseConfigured, userFromToken } from './_supabase.js'

const STAFF = new Set(['admin', 'super_admin', 'moderator', 'editor'])
async function isStaff(req) {
  const user = await userFromToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')).catch(() => null)
  if (!user) return false
  const [me] = await serviceRest(`profiles?id=eq.${user.id}&select=role`).catch(() => [])
  return STAFF.has(String(me?.role || '').toLowerCase())
}

const PUB = process.env.VAPID_PUBLIC_KEY || ''
const PRIV = process.env.VAPID_PRIVATE_KEY || ''
if (PUB && PRIV) webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:hello@visitnaija.online', PUB, PRIV)

const ICON = '/icon-192.png?v=3'

// Voice calls: short-lived relay (TURN) logins, only for someone placing an allowed call or answering one
// ringing for them in that chat (checked by the database, call_relay_ok), so the relay can't be borrowed.
// Calls always go through the relay, which keeps each person's network address hidden from the other.
// Env: CF_TURN_KEY_ID and CF_TURN_KEY_API_TOKEN (Cloudflare Realtime > TURN). Without them calls stay off.
async function iceServers(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  const conv = String(req.query?.conv || '')
  if (!token) { res.status(401).json({ error: 'Sign in to call' }); return }
  if (!/^[0-9a-f-]{36}$/i.test(conv)) { res.status(400).json({ error: 'Bad chat' }); return }
  const ok = await anonRpc('call_relay_ok', { p_conv: conv }, token).catch(() => false)
  if (ok !== true) { res.status(403).json({ error: 'Calls aren’t open in this chat' }); return }
  const id = process.env.CF_TURN_KEY_ID || ''
  const key = process.env.CF_TURN_KEY_API_TOKEN || ''
  if (!id || !key) { res.status(200).json({ iceServers: [], relay: false }); return }
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`, {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 2 * 3600 }),
    })
    const j = await r.json().catch(() => null)
    if (!r.ok || !j?.iceServers) throw new Error(`relay ${r.status}`)
    const list = (Array.isArray(j.iceServers) ? j.iceServers : [j.iceServers]).map((s) => ({
      ...s,
      // browsers refuse port 53, so leave those addresses out
      urls: (Array.isArray(s.urls) ? s.urls : [s.urls]).filter((u) => !/:53(\?|$)/.test(u)),
    })).filter((s) => s.urls.length)
    res.status(200).json({ iceServers: list, relay: list.length > 0 })
  } catch (e) {
    console.warn('[notify] relay', e.message)
    res.status(200).json({ iceServers: [], relay: false })
  }
}

export default async function handler(req, res) {
  if (req.method === 'GET' && req.query?.ice) { await iceServers(req, res); return }
  if (req.method === 'GET') {
    const out = { ok: true, push: !!(PUB && PRIV), db: supabaseConfigured() }
    // ?check=1 (Wanda staff, signed in): totals only (no names or messages), to see where phone notifications stop
    if (req.query?.check && supabaseConfigured() && await isStaff(req)) {
      const since = new Date(Date.now() - 48 * 3600e3).toISOString()
      const [subs, recent] = await Promise.all([
        serviceRest('push_subscriptions?select=user_id,updated_at&order=updated_at.desc&limit=1000').catch((e) => ({ error: e.message })),
        serviceRest(`notifications?created_at=gt.${since}&select=user_id,pushed_at&limit=2000`).catch((e) => ({ error: e.message })),
      ])
      const subUsers = new Set(Array.isArray(subs) ? subs.map((s) => s.user_id) : [])
      const forSubscribed = Array.isArray(recent) ? recent.filter((n) => subUsers.has(n.user_id)) : []
      Object.assign(out, {
        devices: Array.isArray(subs) ? subs.length : subs, people: subUsers.size, lastSubscribed: Array.isArray(subs) ? subs[0]?.updated_at || null : null,
        notifications48h: Array.isArray(recent) ? recent.length : recent,
        forSubscribed48h: forSubscribed.length, pushed48h: forSubscribed.filter((n) => n.pushed_at).length,
      })
    }
    res.status(200).json(out); return
  }
  if (req.method !== 'POST') { res.status(405).json({ error: 'POST only' }); return }
  if (!PUB || !PRIV || !supabaseConfigured()) { res.status(503).json({ error: 'Push is not configured' }); return }

  const id = String(req.body?.id || '')
  if (!/^[0-9a-f-]{1,64}$/i.test(id)) { res.status(400).json({ error: 'Bad id' }); return }

  try {
    // claim it: only the first call for a fresh notification gets the row back
    const claimed = await serviceRest(`notifications?id=eq.${id}&pushed_at=is.null&created_at=gt.${new Date(Date.now() - 15 * 60e3).toISOString()}`, {
      method: 'PATCH', body: { pushed_at: new Date().toISOString() },
    })
    const n = Array.isArray(claimed) ? claimed[0] : null
    if (!n) { res.status(200).json({ sent: 0, reason: 'already_pushed_or_old' }); return }

    const subs = await serviceRest(`push_subscriptions?user_id=eq.${n.user_id}&select=id,endpoint,p256dh,auth`)
    if (!subs?.length) { res.status(200).json({ sent: 0 }); return }

    const unread = await serviceRest(`notifications?user_id=eq.${n.user_id}&read=eq.false&select=id&limit=99`).catch(() => [])
    const payload = JSON.stringify({
      title: n.title || 'Wanda',
      body: n.body || '',
      url: n.link || '/notifications',
      // one notification per thing (a busy post updates in place instead of stacking)
      tag: `${n.type || 'wanda'}:${n.link || n.id}`,
      icon: ICON,
      badge: Array.isArray(unread) ? unread.length : undefined,
    })

    let sent = 0
    await Promise.all(subs.map(async (s) => {
      try {
        // a ring is only worth delivering while the call can still be answered
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: n.type === 'call' ? 40 : 60 * 60 * 24, urgency: 'high' })
        sent++
      } catch (e) {
        // the phone unsubscribed or the app was removed: forget this subscription
        if (e.statusCode === 404 || e.statusCode === 410) await serviceRest(`push_subscriptions?id=eq.${s.id}`, { method: 'DELETE' }).catch(() => {})
        else console.warn('[notify] push failed', e.statusCode, e.body)
      }
    }))
    res.status(200).json({ sent })
  } catch (e) {
    console.error('[notify]', e.message)
    res.status(500).json({ error: 'Push failed' })
  }
}
