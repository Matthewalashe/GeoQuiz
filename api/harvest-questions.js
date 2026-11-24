// GET or POST /api/harvest-questions  Pull new questions from Wikidata into bank_questions.
// Runs daily (vercel.json cron, Authorization: Bearer <CRON_SECRET>), or when an admin taps
// "Fetch new questions" in the CMS (their access token in the Authorization header).
// Questions already in the bank are left as they are, so hidden ones stay hidden.
import { supabaseConfigured, serviceRpc, anonRpc } from './_supabase.js'
import { harvest } from './_wikidata.js'

export const config = { maxDuration: 60 }

async function allowed(req) {
  const auth = String(req.headers.authorization || '')
  if (process.env.CRON_SECRET && auth === `Bearer ${process.env.CRON_SECRET}`) return true
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null
  if (!token) return false
  return (await anonRpc('analytics_is_admin', {}, token).catch(() => false)) === true
}

export default async function handler(req, res) {
  if (!(await allowed(req))) { res.status(401).json({ error: 'not allowed' }); return }
  if (!supabaseConfigured()) { res.status(503).json({ error: 'not configured' }); return }
  const { rows, report } = await harvest()
  let added = 0
  try {
    for (let i = 0; i < rows.length; i += 500) added += (await serviceRpc('bank_questions_add', { p_rows: rows.slice(i, i + 500) })) || 0
  } catch (e) {
    console.error('harvest save', e.message)
    res.status(500).json({ error: e.message, report })
    return
  }
  res.status(200).json({ found: rows.length, added, report })
}
