// GET /api/cron  Daily: renew verified plans from owners' wallets (and remind when short), remind people to complete their profiles, and invite
// event guests who still have no account to join Wanda (once per email; see signup_nudges in SQL).
// Scheduled in vercel.json; Vercel sends Authorization: Bearer <CRON_SECRET>.
import { supabaseConfigured, serviceRpc } from './_supabase.js'
import { postResend, buildJoinInvite } from './send-email.js'
import { birthdayEmail } from './_birthday.js'

const FROM = 'Matthew Alashe <hello@visitnaija.online>'

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) { res.status(401).end(); return }
  if (!supabaseConfigured()) { res.status(503).json({ error: 'not configured' }); return }
  const out = {}
  try {
    out.renewals = await serviceRpc('run_renewals', {})
  } catch (e) {
    console.error('cron renewals', e.message)
    out.renewals = { error: e.message }
  }
  try {
    // shops and people with incomplete profiles: a reminder every few days until they reach 100%
    out.profiles = await serviceRpc('completeness_nudges', {})
  } catch (e) {
    console.error('cron profiles', e.message)
    out.profiles = { error: e.message }
  }
  try {
    const guests = process.env.RESEND_API_KEY ? (await serviceRpc('signup_nudges', { p_limit: 100 })) || [] : []
    let sent = 0
    for (const g of guests) {
      const mail = buildJoinInvite(g)
      const r = await postResend({ from: FROM, to: [g.email], subject: mail.subject, html: mail.html }).catch(() => null)
      if (r?.ok) sent++
    }
    out.invites = { found: guests.length, sent }
  } catch (e) {
    console.error('cron invites', e.message)
    out.invites = { error: e.message }
  }
  try {
    // birthdays: an in-app note and an email on the day, once a year (see update-2026-11-04-birthdays.sql)
    const people = (await serviceRpc('birthdays_today', {})) || []
    let sent = 0
    for (const p of people) {
      if (!p.email || !process.env.RESEND_API_KEY) continue
      const m = birthdayEmail(p.name)
      const r = await postResend({ from: FROM, to: [p.email], subject: m.subject, html: m.html, text: m.text }).catch(() => null)
      if (r?.ok) sent++
    }
    out.birthdays = { found: people.length, emailed: sent }
  } catch (e) {
    console.error('cron birthdays', e.message)
    out.birthdays = { error: e.message }
  }
  res.status(200).json(out)
}
