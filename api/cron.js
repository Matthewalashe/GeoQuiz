// GET /api/cron  Daily: renew shop and verified plans from owners' wallets, remind when short.
// Scheduled in vercel.json; Vercel sends Authorization: Bearer <CRON_SECRET>.
import { supabaseConfigured, serviceRpc } from './_supabase.js'

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) { res.status(401).end(); return }
  if (!supabaseConfigured()) { res.status(503).json({ error: 'not configured' }); return }
  try {
    const result = await serviceRpc('run_renewals', {})
    res.status(200).json(result)
  } catch (e) {
    console.error('cron', e.message)
    res.status(500).json({ error: e.message })
  }
}
