// GET /api/admin-analytics?days=30&device=… (Authorization: Bearer <Supabase access token>)
// The CMS usage dashboard. Checks the caller is Wanda staff, then reads with the service role,
// so it works whatever the database's own role check says (analytics-v2.sql).
import { supabaseConfigured, userFromToken, serviceRest, serviceRpc } from './_supabase.js'

const STAFF = new Set(['admin', 'super_admin', 'moderator', 'editor'])

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  if (!supabaseConfigured()) return res.status(503).json({ error: 'Analytics needs SUPABASE_SERVICE_ROLE_KEY in Vercel.' })
  const user = await userFromToken((req.headers.authorization || '').replace(/^Bearer\s+/i, '')).catch(() => null)
  if (!user) return res.status(401).json({ error: 'Sign in again to see usage.' })
  const [me] = await serviceRest(`profiles?id=eq.${user.id}&select=role`).catch(() => [])
  if (!STAFF.has(String(me?.role || '').toLowerCase())) return res.status(403).json({ error: 'Only Wanda staff can see usage.' })
  const days = Math.max(1, Math.min(365, parseInt(req.query?.days, 10) || 30))
  const device = typeof req.query?.device === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(req.query.device) ? req.query.device : null
  try {
    const [summary, devices, log] = await Promise.all([
      serviceRpc('analytics_summary', { p_days: days }),
      serviceRpc('analytics_devices_list', { p_limit: 100 }),
      serviceRpc('analytics_recent', { p_limit: 100, p_device: device }),
    ])
    res.setHeader('Cache-Control', 'private, no-store')
    return res.status(200).json({ summary, devices: devices || [], log: log || [] })
  } catch (e) {
    console.error('admin-analytics', e.message)
    return res.status(500).json({ error: /function|does not exist/i.test(e.message) ? 'Run supabase/analytics.sql and supabase/analytics-v2.sql in Supabase.' : e.message })
  }
}
