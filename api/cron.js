// GET /api/cron  Daily: renew verified plans from owners' wallets (and remind when short), remind people to complete their profiles, and invite
// event guests who still have no account to join Wanda (once per email; see signup_nudges in SQL).
// Scheduled in cloudflare/wrangler.jsonc; cloudflare/worker.js sends Authorization: Bearer <CRON_SECRET>.
import { supabaseConfigured, serviceRpc, anonRpc } from './_supabase.js'
import { harvest } from './_wikidata.js'
import { postResend, resendBatch, buildJoinInvite, newsletterStep, LETTER_CAP } from './send-email.js'
import { birthdayEmail } from './_birthday.js'
import { giftEmail } from './_gift.js'
import { pingIndexNow } from './_sitemap.js'

const FROM = 'Wanda <hello@visitnaija.online>'

export const config = { maxDuration: 60 }

/**
 * /api/cron?job=questions  Pull new questions from Wikidata into bank_questions (daily, or when
 * an admin taps "Fetch new questions" in the CMS). Questions already there are left alone, so a
 * hidden one stays hidden. Lives here because the Hobby plan allows only 12 functions.
 */
async function harvestQuestions(res) {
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

/**
 * /api/cron?job=health  For the monitor (.github/workflows/monitor.yml). Anyone gets pass or fail per check;
 * the counts behind them only come back with the cron secret. "error" fails the monitor (an email goes out);
 * "warn" is listed but doesn't.
 */
async function health(res, withNumbers) {
  res.setHeader('Cache-Control', 'no-store')
  const checks = []
  const add = (name, ok, level = 'error') => checks.push({ name, ok: !!ok, level })
  let h = null
  try { h = await serviceRpc('wanda_health', {}) } catch (e) { console.error('health', e.message) }
  add('database answers', h && typeof h === 'object')
  if (h && typeof h === 'object') {
    const hoursSince = (t) => (t ? (Date.now() - new Date(t).getTime()) / 36e5 : Infinity)
    add('visits are being recorded (last 12 hours)', hoursSince(h.analytics_last_at) < 12)
    add('at least 5 upcoming events', h.upcoming_events >= 5)
    add('films are listed', h.films_published >= 1)
    add('upcoming events all have a picture', h.upcoming_missing_image === 0, 'warn')
    add('played matches have their scores', h.fixtures_missing_score === 0, 'warn')
    add('matches in the next 14 days', h.fixtures_next_14_days > 0, 'warn')
    add('no checkouts stuck waiting for payment', h.checkouts_stuck === 0, 'warn')
  }
  const ok = checks.every((c) => c.ok || c.level !== 'error')
  res.status(ok ? 200 : 503).json({ ok, checks, ...(withNumbers && h ? { numbers: h } : {}) })
}

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET
  const auth = String(req.headers.authorization || '')
  const job = String(req.query?.job || new URL(req.url, 'http://x').searchParams.get('job') || '')
  const cron = !!secret && auth === `Bearer ${secret}`
  // a missing image or data file (vercel.json sends them here): a real 404, never the app page
  if (job === 'missing') { res.setHeader('Cache-Control', 'no-store'); res.status(404).send('Not found'); return }
  if (job === 'questions') {
    // the daily schedule, or a signed-in admin
    const admin = !cron && auth.startsWith('Bearer ') && (await anonRpc('analytics_is_admin', {}, auth.slice(7)).catch(() => false)) === true
    if (!cron && !admin) { res.status(401).json({ error: 'not allowed' }); return }
    if (!supabaseConfigured()) { res.status(503).json({ error: 'not configured' }); return }
    await harvestQuestions(res)
    return
  }
  if (job === 'health') { await health(res, cron); return }
  if (!cron) { res.status(401).end(); return }
  if (!supabaseConfigured()) { res.status(503).json({ error: 'not configured' }); return }
  if (job === 'newsletter') {
    // the current letter, on its own run: Cloudflare allows 50 outgoing calls a run and every copy is one
    // (mornings 35; evenings up to 35 a run out of what the day has left, before it resets at 1am in Lagos)
    try { res.status(200).json(process.env.RESEND_API_KEY ? await newsletterStep(35, LETTER_CAP) : { sent: 0 }) } catch (e) { console.error('cron newsletter', e.message); res.status(500).json({ error: e.message }) }
    return
  }
  const out = {}
  try {
    // new and changed pages go straight to Bing and the other IndexNow search engines
    out.indexnow = await pingIndexNow()
  } catch (e) {
    console.error('cron indexnow', e.message)
    out.indexnow = { error: e.message }
  }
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
  // the email service sends 100 a day on our plan: one shared budget, with room left for tickets and account emails
  let budget = 50 // the letter has 35 of its own (job=newsletter)
  const INVITES_A_DAY = 10 // invitations to guests without an account: a few a day, the rest wait their turn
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
    budget -= people.length
    out.birthdays = { found: people.length, emailed: sent }
  } catch (e) {
    console.error('cron birthdays', e.message)
    out.birthdays = { error: e.message }
  }
  try {
    // inaugural members' thank you gift: 40 emails a day until all are sent (see update-2026-12-16c-inaugural-gift.sql)
    // none on New Year's Eve 2026: that day's emails are kept for tickets; they carry on the next morning
    const paused = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' }) === '2026-12-31'
    const due = !paused && process.env.RESEND_API_KEY && budget > 0 ? (await serviceRpc('gift_emails_due', { p_limit: Math.max(0, Math.min(40, budget)) })) || [] : []
    // one batch call (the email service takes up to 100 at a go)
    const ok = due.length ? await resendBatch(due.map((g) => {
      const m = giftEmail(g.name, g.naira)
      return { from: FROM, to: [g.email], reply_to: 'hello@visitnaija.online', subject: m.subject, html: m.html, text: m.text }
    })) : false
    if (ok) await serviceRpc('gift_emails_sent', { p_users: due.map((g) => g.user_id) })
    budget -= due.length
    out.gifts = { due: due.length, emailed: ok ? due.length : 0, paused }
  } catch (e) {
    console.error('cron gifts', e.message)
    out.gifts = { error: e.message }
  }
  try {
    const guests = process.env.RESEND_API_KEY && budget > 0 ? (await serviceRpc('signup_nudges', { p_limit: Math.max(0, Math.min(INVITES_A_DAY, budget)) })) || [] : []
    const ok = guests.length ? await resendBatch(guests.map((g) => {
      const mail = buildJoinInvite(g)
      return { from: FROM, to: [g.email], subject: mail.subject, html: mail.html }
    })) : false
    const sent = ok ? guests.length : 0
    budget -= guests.length
    out.invites = { found: guests.length, sent }
  } catch (e) {
    console.error('cron invites', e.message)
    out.invites = { error: e.message }
  }
  try {
    // films people asked to be reminded about: a notification on release day (see update-2026-12-09-movie-reminders.sql)
    out.movies = await serviceRpc('movie_release_reminders', {})
  } catch (e) {
    console.error('cron movies', e.message)
    out.movies = { error: e.message }
  }
  try {
    // the morning after an event: ask the people who went how it was (see update-2026-12-28-event-moments.sql)
    out.moments = await serviceRpc('event_moment_prompts', {})
  } catch (e) {
    console.error('cron moments', e.message)
    out.moments = { error: e.message }
  }
  res.status(200).json(out)
}
