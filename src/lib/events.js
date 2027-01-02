// Events: timing, RSVPs, registration questions, passes and paid tickets.
import { uuid } from './uuid.js'
import { supabase } from './supabase.js'
import { openCheckout, PAY_PUBLIC_KEY } from './flutterwave.js'

export const SITE = 'https://visitnaija.online'
export const eventLink = (slug) => `${SITE}/pass/${slug}`
/** The link to share: short (visitnaija.online/e/x7k2m) once the event has its code. */
export const shortLink = (e) => (e?.short_code ? `${SITE}/e/${e.short_code}` : eventLink(e?.slug))
/** What a pass's QR code opens: the organiser sees whether it's valid and checks the guest in. */
export const checkLink = (slug, id) => `${SITE}/pass/${slug}?ticket=${id}`
/** A guest's own pass (no account needed; the id is unguessable). */
export const passPath = (slug, id) => `/pass/${slug}/ticket${id ? `?t=${id}` : ''}`

/** When it starts and ends. Dates are stored at midnight with an optional "HH:MM" time. */
export function eventWindow(e) {
  const at = (date, time) => {
    if (!date) return null
    const d = new Date(date)
    const m = String(time || '').match(/^(\d{1,2}):(\d{2})/)
    if (m) d.setHours(+m[1], +m[2], 0, 0)
    return d
  }
  const start = at(e.start_date, e.start_time)
  // no end date: same day, at the end time, six hours after the start, or midnight
  let end = at(e.end_date || (e.end_time ? e.start_date : null), e.end_time || '23:59')
  if (!end && start) { end = new Date(start); if (e.start_time) end.setHours(end.getHours() + 6); else end.setHours(23, 59) }
  if (start && end && end < start) end.setDate(end.getDate() + 1) // runs past midnight
  return { start, end }
}

/**
 * "Happening now", "Tomorrow", "In 5 days", "Ended", or "Ongoing · until 31 Aug" for events that
 * run over several days (a course or exhibition isn't "happening now" for a whole year).
 */
export function eventStatus(e, now) {
  const s = rawStatus(e, now)
  if (!isLearning(e)) return s
  // a bootcamp, scholarship or programme is listed on its closing date: say when applications close
  const { start } = eventWindow(e)
  if (s.ended) return { ...s, label: 'Closed' }
  if (s.live || s.ongoing || s.label === 'Today') return { label: 'Closes today', live: false, ended: false, ongoing: false }
  if (s.label === 'Tomorrow') return { ...s, label: 'Closes tomorrow' }
  if (s.label.startsWith('In ')) return { ...s, label: `Closes in ${s.label.slice(3)}` }
  return { ...s, label: start ? `Apply by ${start.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}` : '' }
}

/** Bootcamps, graduate trainings, fellowships and scholarships: things you apply for by a date. */
export const LEARNING = /bootcamp|graduate|trainee|scholarship|internship|fellowship|masterclass|course|academy|bursary/
/** An election day: nobody books it, so there is no price, RSVP or pass. People find their polling unit instead. */
export const isVote = (e) => String(e?.category || '').toLowerCase() === 'election'
export const POLLING_UNIT = 'https://cvr.inecnigeria.org/pu'
export const isLearning = (e) => LEARNING.test(String(e?.category || '').toLowerCase())

/** For a query's .or(): events that aren't over, counting a long one until its last day (nights
    that run past midnight get some slack; eventStatus then decides exactly). */
export const notOver = (now = Date.now()) => {
  const t = new Date(now - 36 * 36e5).toISOString()
  return `end_date.gte.${t},and(end_date.is.null,start_date.gte.${t})`
}

/** An event at several venues ("X", "X: Ikeja", "X: Epe") is one card in a list; its page has them all. */
export const onePerSeries = (e, _, all) => !all.some((x) => x !== e && String(e.title).startsWith(`${x.title}: `))

/** Sort for "Coming up": what starts today or next leads, what has been running for days follows. */
export const soonFirst = (now = Date.now()) => {
  const running = (e) => new Date(e.start_date).getTime() < now - 2 * 864e5
  return (a, b) => Number(running(a)) - Number(running(b)) || new Date(a.start_date) - new Date(b.start_date)
}

function rawStatus(e, now) {
  const { start, end } = eventWindow(e)
  if (!start) return { label: '', live: false, ended: false, ongoing: false }
  if (end && now > end) return { label: 'Ended', live: false, ended: true, ongoing: false }
  if (now >= start) {
    const long = end && end - start > 2 * 864e5
    if (long) {
      const until = end.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: end.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric' })
      return { label: `Ongoing · until ${until}`, live: false, ended: false, ongoing: true }
    }
    return { label: 'Happening now', live: true, ended: false, ongoing: false }
  }
  const days = Math.round((new Date(start).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5)
  return { label: days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days < 7 ? `In ${days} days` : '', live: false, ended: false, ongoing: false }
}

const SYMBOL = { USD: '$', GBP: '£', EUR: '€' }
export const naira = (n) => `₦${Math.round(Number(n) || 0).toLocaleString('en-NG')}`
/** The ticket price right now: a scheduled change (early bird ends / late price) applies from its date. */
export function currentPrice(e) {
  const c = e?.price_change
  return c && Date.parse(c.from) <= Date.now() ? Number(c.price) : Number(e?.price)
}
/** "₦8,000 from 1 Dec" when the price is going to change, else null. */
export function priceNote(e) {
  const c = e?.price_change
  if (!c || !(Date.parse(c.from) > Date.now())) return null
  const when = new Date(c.from).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })
  return `${SYMBOL[e.currency] || '₦'}${Number(c.price).toLocaleString('en-NG')} from ${when}`
}
export function money(event) {
  if (isVote(event)) return ''
  const p = currentPrice(event)
  if (event?.is_free) return 'Free'
  const tiers = tiersLabel(event)
  if (tiers) return tiers
  if (!p) return event?.curated ? (/movie|film|cinema/i.test(`${event.category} ${event.title}`) ? 'Prices vary by cinema' : 'Price TBA') : 'Price TBA'
  return `${SYMBOL[event.currency] || '₦'}${p.toLocaleString('en-NG')}`
}
/** Tickets are bought inside Wanda, not arranged with the organiser. */
export const paysInApp = (e) => !!e?.pay_in_app && !e.is_free && Number(e.price) > 0

/** An event's ticket types (Regular, VIP…), when it has more than one price. */
export const ticketTypes = (e) => (Array.isArray(e?.ticket_types) ? e.ticket_types.filter((t) => t && t.id && t.name) : [])
/** The colour tags a ticket type can wear: [background, ink]. */
export const TICKET_TAGS = {
  gold: ['#F5C518', '#0f1419'], black: ['#0f1419', '#ffffff'], green: ['#1f9d63', '#ffffff'],
  blue: ['#3b6fe0', '#ffffff'], pink: ['#e0457b', '#ffffff'], purple: ['#7b4ae2', '#ffffff'],
}
export const tagColours = (tag) => TICKET_TAGS[tag] || TICKET_TAGS.black
/** "₦5,000 to ₦50,000" or "Free to ₦20,000" for an event with ticket types. */
export function tiersLabel(e) {
  const all = ticketTypes(e).filter((t) => t.price != null) // a listed event's tier can be priced only at the seller's checkout
  const open = all.filter((t) => !t.sold_out) // a sold-out early bird isn't the price anyone pays now
  const prices = (open.length ? open : all).map((t) => Number(t.price) || 0)
  if (!prices.length) return null
  const lo = Math.min(...prices), hi = Math.max(...prices)
  const f = (n) => (n === 0 ? 'Free' : naira(n))
  if (open.some((t) => t.from)) return `From ${f(lo)}` // tiers that are themselves ranges (a night with seats from ₦80,000)
  return lo === hi ? f(lo) : `${f(lo)} to ${naira(hi)}`
}
/** The total for a ticket type, how many and a promo code, worked out by the server (the app never sets the price). */
export async function quoteTickets({ eventId, ticket = null, qty = 1, code = null }) {
  const { data, error } = await supabase.rpc('event_quote', { p_event: eventId, p_ticket: ticket, p_qty: qty, p_code: code || null })
  if (error) throw new Error('Couldn’t check that. Try again.')
  return data
}
/** A refusal from event_quote, in words. */
export function quoteProblem(q) {
  if (!q || q.ok) return null
  return {
    pick_ticket: 'Pick a ticket type',
    sold_out: q.left > 0 ? `Only ${q.left} left of ${q.ticket || 'this ticket'}` : `${q.ticket || 'This ticket'} is sold out`,
    bad_code: 'That code isn’t valid for this event',
    code_expired: 'That code has expired',
    code_not_for_ticket: 'That code doesn’t work on this ticket type',
    code_used_up: q.left > 0 ? `That code has ${q.left} ${q.left === 1 ? 'use' : 'uses'} left` : 'That code has been used up',
    not_found: 'This event isn’t taking registrations',
  }[q.reason] || 'That isn’t available'
}
/** The organiser sends someone a pass (committee, speakers, press…): nothing for them to fill in, no payment. */
const SEND_ERRORS = { name_required: 'Enter their name', bad_email: 'Check the email address', contact_required: 'Add their email or phone number', not_allowed: 'Only the organiser or a co-admin can send passes', not_published: 'Publish the event first' }
export async function sendPass(eventId, { name, email, phone, label, tag, qty }) {
  const { data, error } = await supabase.rpc('event_send_pass', { p_event: eventId, p_name: name, p_email: email || null, p_phone: phone || null, p_label: label, p_tag: tag, p_qty: qty })
  if (error) throw new Error(/function|schema/i.test(error.message) ? 'Sending passes is being switched on. Try again shortly.' : 'That didn’t send. Try again.')
  if (!data?.success) throw new Error(SEND_ERRORS[data?.reason] || 'That didn’t send. Try again.')
  return data
}
/** Email a sent pass (the host's session is checked on the server; it can be sent again). */
export async function emailSentPass(rsvpId) {
  const token = (await supabase.auth.getSession()).data?.session?.access_token
  const r = await fetch('/api/send-email', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ type: 'rsvp_sent', to: 'guest', rsvpId }) })
  const j = await r.json().catch(() => ({}))
  return r.ok && j.success !== false
}
export async function cancelPass(rsvpId) {
  const { data, error } = await supabase.rpc('event_cancel_pass', { p_rsvp: rsvpId })
  if (error || !data?.success) throw new Error('That didn’t change. Try again.')
}

/** How many of each ticket type are left: { vip: 12 } (types without a limit aren't listed). */
export async function typesLeft(eventId) {
  const { data } = await supabase.rpc('event_types_left', { p_event: eventId })
  return data || {}
}

/** A calendar file people can add to their phone's calendar. */
export function downloadIcs(e) {
  const { start, end } = eventWindow(e)
  if (!start) return
  const f = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const esc = (s) => String(s || '').replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wanda//Events//EN', 'BEGIN:VEVENT',
    `UID:${e.id}@visitnaija.online`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(end || start)}`,
    `SUMMARY:${esc(e.title)}`, `LOCATION:${esc([e.venue_name, e.venue_address].filter(Boolean).join(', ') || e.meeting_link || '')}`,
    ...(e.slug ? [`URL:${eventLink(e.slug)}`, `DESCRIPTION:${esc(eventLink(e.slug))}`] : e.note ? [`DESCRIPTION:${esc(e.note)}`] : []),
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${e.slug || 'event'}.ics` })
  document.body.appendChild(a); a.click(); a.remove()
  URL.revokeObjectURL(url)
}

// ── Registration questions (the organiser's own form) ──

// the question types, like Google Forms ("section" starts a new page of the form)
export const FIELD_TYPES = [
  ['text', 'Short answer'], ['long', 'Paragraph'], ['choice', 'Multiple choice'], ['multi', 'Checkboxes'], ['select', 'Dropdown'],
  ['scale', 'Linear scale'], ['rating', 'Rating (stars)'], ['email', 'Email'], ['phone', 'Phone number'], ['number', 'Number'],
  ['date', 'Date'], ['time', 'Time'], ['file', 'File upload (photo or PDF)'], ['section', 'Section (new page)'],
]
export const OPTION_TYPES = ['choice', 'multi', 'select']
/** Questions whose answers are numbers (they take "at least / at most" rules and averages). */
export const NUMERIC_TYPES = ['number', 'scale', 'rating']
export const MAX_FIELDS = 40
/** The settings each type starts with. */
export function typeDefaults(type, f = {}) {
  if (OPTION_TYPES.includes(type)) return { options: f.options?.length ? f.options : ['', ''] }
  if (type === 'scale') return { min: f.min ?? 1, max: f.max ?? 5, minLabel: f.minLabel || '', maxLabel: f.maxLabel || '' }
  if (type === 'rating') return { max: f.max && f.max <= 10 ? f.max : 5 }
  return {}
}
export const newField = (type = 'text') => ({ id: `q${Math.random().toString(36).slice(2, 8)}`, label: '', type, required: false, ...typeDefaults(type) })
/** "Other: their words" answers to multiple choice or checkboxes. */
export const OTHER_PREFIX = 'Other: '
export const isOther = (v) => typeof v === 'string' && v.startsWith(OTHER_PREFIX)

/** Questions ready to save: labelled, with at least two options where needed, plus their rules. */
export function cleanFields(fields) {
  const out = (fields || []).map((f) => {
    const options = OPTION_TYPES.includes(f.type) ? [...new Set((f.options || []).map((o) => o.trim().slice(0, 80)).filter(Boolean))].slice(0, f.type === 'select' ? 60 : 20) : undefined
    const rule = cleanRule(f, options)
    const section = f.type === 'section'
    const lo = Math.max(0, Math.min(1, Math.round(Number(f.min ?? 1)))), hi = Math.max(lo + 1, Math.min(10, Math.round(Number(f.max ?? 5))))
    return {
      id: f.id, label: f.label.trim().slice(0, 160), type: f.type, required: !section && !!f.required,
      ...(f.help?.trim() ? { help: f.help.trim().slice(0, 400) } : {}),
      ...(options ? { options } : {}), ...(rule && !section ? { rule } : {}),
      ...((f.type === 'choice' || f.type === 'multi') && f.other ? { other: true } : {}),
      ...(f.type === 'scale' ? { min: lo, max: hi, ...(f.minLabel?.trim() ? { minLabel: f.minLabel.trim().slice(0, 40) } : {}), ...(f.maxLabel?.trim() ? { maxLabel: f.maxLabel.trim().slice(0, 40) } : {}) } : {}),
      ...(f.type === 'rating' ? { max: Math.max(3, Math.min(10, Math.round(Number(f.max) || 5))) } : {}),
      ...(f.show_if?.id && f.show_if.in?.length ? { show_if: { id: f.show_if.id, in: f.show_if.in.filter(Boolean) } } : {}),
    }
  }).filter((f) => f.label && (!f.options || f.options.length >= 2)).slice(0, MAX_FIELDS)
  // a condition can only point at an earlier question that still exists
  return out.map((f, i) => (f.show_if && !out.slice(0, i).some((p) => p.id === f.show_if.id) ? (({ show_if, ...rest }) => rest)(f) : f)) // eslint-disable-line no-unused-vars
}

/**
 * Eligibility rules: { op: 'gte'|'lte' (numbers) | 'age_gte'|'age_lte' (date of birth) | 'in' (choices), value, values, message }.
 * The default message is kind but clear.
 */
export const DEFAULT_RULE_MESSAGE = 'Sorry, this event isn’t open to you.'
function cleanRule(f, options) {
  const r = f.rule
  if (!r?.op) return null
  const message = (r.message || '').trim().slice(0, 200) || DEFAULT_RULE_MESSAGE
  if ((r.op === 'gte' || r.op === 'lte') && NUMERIC_TYPES.includes(f.type) && Number.isFinite(Number(r.value)) && r.value !== '') return { op: r.op, value: Number(r.value), message }
  if ((r.op === 'age_gte' || r.op === 'age_lte') && f.type === 'date' && Number(r.value) > 0) return { op: r.op, value: Math.round(Number(r.value)), message }
  if (r.op === 'in' && options && r.values?.length) { const values = r.values.filter((v) => options.includes(v)); return values.length ? { op: 'in', values, message } : null }
  return null
}

const asList = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [String(v)])
/** The questions a guest sees, given their answers so far ("show only if…"). Sections included. */
export function visibleFields(fields, answers) {
  return (fields || []).filter((f) => !f.show_if?.id || asList(answers?.[f.show_if.id]).some((a) => f.show_if.in?.includes(a)))
}
/** Only the questions that take an answer (no section headers). */
export const answerable = (fields) => (fields || []).filter((f) => f.type !== 'section')

/** The form as pages: a new page starts at each section, like Google Forms. */
export function pagesOf(fields) {
  const pages = [{ title: null, help: null, fields: [] }]
  for (const f of fields || []) {
    if (f.type === 'section') pages.push({ id: f.id, title: f.label, help: f.help || null, fields: [] })
    else pages[pages.length - 1].fields.push(f)
  }
  // a section right at the start names the first page instead of adding an empty one
  if (pages.length > 1 && !pages[0].fields.length) pages.shift()
  return pages
}

/** The organiser's "sorry" message if an answer rules the guest out, else null. */
export function ruleProblem(field, value) {
  const r = field.rule
  if (!r?.op || value == null || value === '' || (Array.isArray(value) && !value.length)) return null
  let ok = true
  if (r.op === 'gte' || r.op === 'lte') { const n = Number(value); ok = Number.isFinite(n) && (r.op === 'gte' ? n >= r.value : n <= r.value) }
  else if (r.op === 'age_gte' || r.op === 'age_lte') {
    const d = new Date(value), now = new Date()
    let age = now.getFullYear() - d.getFullYear()
    if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age--
    ok = Number.isFinite(age) && (r.op === 'age_gte' ? age >= r.value : age <= r.value)
  } else if (r.op === 'in') ok = asList(value).some((a) => r.values?.includes(a))
  return ok ? null : r.message || DEFAULT_RULE_MESSAGE
}
export const eligibilityProblem = (fields, answers) => {
  for (const f of visibleFields(fields, answers)) { const m = ruleProblem(f, answers?.[f.id]); if (m) return m }
  return null
}

const filled = (v) => (Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== '')
/** The first problem with the answers, as a message, or null. */
export function checkAnswers(fields, answers) {
  for (const f of answerable(visibleFields(fields, answers))) {
    const v = answers?.[f.id]
    if (!filled(v) || (isOther(v) && !v.slice(OTHER_PREFIX.length).trim())) { if (f.required) return `Answer “${f.label}”`; continue }
    if (f.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v).trim())) return `Check the email in “${f.label}”`
    if (f.type === 'phone' && String(v).replace(/\D/g, '').length < 7) return `Check the phone number in “${f.label}”`
    if (f.type === 'number' && !Number.isFinite(Number(v))) return `“${f.label}” needs a number`
  }
  return null
}

/** An uploaded file answer: "documents/forms/<event or booking page>/<random>/<name>". */
export const isFileAnswer = (v) => typeof v === 'string' && v.startsWith('documents/forms/')
/** An answer as text, for the organiser's guest list and exports. */
export const answerText = (v) => (Array.isArray(v) ? v.join(', ') : isFileAnswer(v) ? 'File uploaded (open it in Wanda)' : v == null ? '' : String(v))
/** A file answer's name ("documents/forms/…/id-card.jpg" → "id-card.jpg"). */
export const fileName = (v) => decodeURIComponent(String(v).split('/').pop() || 'file')

export const FORM_FILE_MAX = 10 * 1024 * 1024
const FORM_FILE_TYPES = /^(image\/(jpe?g|png|webp|heic|heif)|application\/pdf)$/
/**
 * Upload a respondent's file (ID, certificate, photo) to the private bucket, under the event or
 * booking page it's for. Only that organiser or host (and the person who sent it) can open it.
 * Works for guests without an account. Resolves the answer to save.
 */
export async function uploadFormFile(scopeId, file) {
  if (!supabase) throw new Error('Wanda is not connected right now.')
  if (!FORM_FILE_TYPES.test(file.type)) throw new Error('Upload a photo (JPG, PNG, HEIC) or a PDF.')
  if (file.size > FORM_FILE_MAX) throw new Error('That file is over 10 MB. Try a smaller photo or PDF.')
  const name = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '').slice(-60) || 'file'
  const path = `forms/${scopeId}/${uuid()}/${name}`
  const { error } = await supabase.storage.from('documents').upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw new Error(/policy|row-level|unauthori/i.test(error.message) ? 'File uploads aren’t switched on for this form yet. Ask the organiser.' : 'The file didn’t upload. Check your connection and try again.')
  return `documents/${path}`
}

// ── RSVPs ──

const missingFn = (e) => /PGRST202|42883|does not exist|schema cache/i.test(`${e?.code} ${e?.message}`)
const REASONS = {
  full: 'This event is full.',
  ended: 'This event has ended.',
  not_found: 'This event is not taking RSVPs.',
  name_required: 'Enter your name.',
  bad_email: 'Check your email address.',
  payment_required: 'Get a ticket to say you’re going.',
  email_required: 'The organiser needs your email.',
  phone_required: 'The organiser needs your phone number.',
}
const reasonError = (data) => (data?.reason === 'ineligible'
  ? Object.assign(new Error(data.message || 'Sorry, this event isn’t open to you.'), { ineligible: true })
  : new Error(data?.reason === 'missing_answer' ? `Answer “${data.field}”` : REASONS[data?.reason] || 'That didn’t save. Try again.'))

/**
 * Say you're going (or maybe / can't). Signed-in people and guests alike; answers to the
 * organiser's questions are checked on the server. Returns { id, status }.
 */
export async function rsvpEvent(event, status, { answers = {}, guest = null, userId = null } = {}) {
  const { data, error } = await supabase.rpc('event_register', { p_event: event.id, p_status: status, p_answers: answers, p_guest: guest })
  if (error && !missingFn(error)) throw new Error(/full/i.test(error.message) ? REASONS.full : 'That didn’t save. Check your connection and try again.')
  if (!error) {
    if (!data?.success) throw reasonError(data)
    return { id: data.id, status: data.status, waitlist: !!data.waitlist }
  }
  // before the 13 October database update: write the RSVP directly
  if (userId) {
    const { data: row, error: e2 } = await supabase.from('event_rsvps')
      .upsert({ event_id: event.id, user_id: userId, status, updated_at: new Date().toISOString() }, { onConflict: 'event_id,user_id' }).select().single()
    if (e2) throw new Error('That didn’t save. Try again.')
    return { id: row.id, status: row.status }
  }
  const { error: e3 } = await supabase.from('event_rsvps').insert({
    event_id: event.id, guest_name: guest?.name || null, guest_phone: guest?.phone || null, guest_email: guest?.email || null, status,
  })
  if (e3) throw new Error('That didn’t save. Try again.')
  return { id: null, status }
}

/** Going / maybe counts, places left and a few faces, without anyone's contact details. */
export async function eventStats(eventId) {
  const { data, error } = await supabase.rpc('event_public_stats', { p_event: eventId })
  if (error) return null
  return data
}

/** A pass by its id (guests open theirs from a link). */
export async function getTicket(id) {
  const { data, error } = await supabase.rpc('event_ticket', { p_rsvp: id })
  if (error) return null
  return data
}

/** The organiser checks a guest in at the door (or undoes it). */
export async function checkInGuest(id, undo = false) {
  const { data, error } = await supabase.rpc('event_check_in', { p_rsvp: id, p_undo: undo })
  if (data?.reason === 'not_approved') throw new Error(data.approval_status === 'declined' ? 'This guest’s request was declined' : 'Approve this guest before checking them in')
  if (error || !data?.success) throw new Error('Could not check this guest in')
  return data
}

// Guests' passes are remembered on this device so they can open them again.
const PASSES = 'wanda_passes'
export function rememberPass(slug, id) {
  try { const all = JSON.parse(localStorage.getItem(PASSES) || '{}'); all[slug] = id; localStorage.setItem(PASSES, JSON.stringify(all)) } catch { /* storage blocked */ }
}
export function savedPass(slug) {
  try { return JSON.parse(localStorage.getItem(PASSES) || '{}')[slug] || null } catch { return null }
}

// ── Paid tickets (Flutterwave straight to the organiser; Wanda keeps a commission) ──

const PAY_API = '/api/event-payments'
async function accessToken() {
  const { data } = (await supabase?.auth.getSession()) || { data: {} }
  return data?.session?.access_token || null
}
async function payCall(action, body, { auth = true } = {}) {
  const t = auth ? await accessToken() : null
  const r = await fetch(`${PAY_API}?action=${action}`, body
    ? { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify(body) }
    : undefined)
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Something went wrong')
  return j
}

let statusPromise = null
/** { enabled, commission }: whether tickets can be sold in the app right now. */
export function ticketSales() {
  if (!PAY_PUBLIC_KEY) return Promise.resolve({ enabled: false, commission: 5 })
  if (!statusPromise) statusPromise = payCall('status').catch(() => ({ enabled: false, commission: 5 }))
  return statusPromise
}
// a reply without a list (an error page, a network hiccup) must never reach the bank picker as undefined
export const getPayoutBanks = () => payCall('banks').then((j) => {
  if (!Array.isArray(j?.banks) || !j.banks.length) throw new Error('Banks didn’t load. Try again in a moment.')
  return j.banks
})
export const checkPayoutAccount = (bankCode, accountNumber) => payCall('resolve', { bank_code: bankCode, account_number: accountNumber })
export const connectEventPayout = (bankCode, accountNumber) => payCall('connect', { bank_code: bankCode, account_number: accountNumber })
export async function myEventPayout() {
  const { data } = await supabase.from('event_payouts').select('bank_name, account_last4, account_name, percentage_charge').maybeSingle()
  return data || null
}

/**
 * Buy tickets: reserves the places, opens the checkout, then has our server confirm the charge.
 * Resolves with { rsvpId }; rejects with { cancelled: true } if the buyer closes the checkout.
 */
export async function buyTickets({ eventId, qty, answers, guest, ticket = null, code = null }) {
  const start = await payCall('checkout', { event_id: eventId, qty, answers, guest, ticket, code })
  // a free ticket type, or a promo code that covers it all: issued straight away, nothing to pay
  if (start.free) return { rsvpId: start.rsvp_id, free: true }
  // an earlier payment of theirs already went through, or is still on its way: no second payment
  // their own earlier payment: show the pass, or wait for the transfer. Someone else's (matched by
  // email only): just the message, the form stays as it is.
  if ((start.already_paid || start.pending) && !start.rsvp_id) throw new Error(start.message || 'There’s already a ticket for this email.')
  if (start.already_paid) return { rsvpId: start.rsvp_id, already: true }
  if (start.pending) return { rsvpId: start.rsvp_id, pending: true, reference: start.reference }
  const { checkout, reference, rsvp_id } = start
  await openCheckout(checkout)
  // cards confirm in seconds; a bank transfer can take minutes. If it hasn't landed yet the ticket
  // is "pending" and the form keeps checking (the webhook confirms it too, even if they leave).
  for (let i = 0; i < 3; i++) {
    const r = await checkTicketPayment(reference)
    if (r) return { rsvpId: r || rsvp_id }
    await new Promise((res) => setTimeout(res, 1500))
  }
  return { rsvpId: rsvp_id, pending: true, reference }
}

/** Has this ticket's payment landed? The ticket's id when it has, null while it hasn't. */
export async function checkTicketPayment(reference) {
  try { const r = await payCall('confirm', { reference }, { auth: false }); return r.rsvp_id || true } catch { return null }
}

/** Email the access card for a fresh RSVP or ticket (the server checks it's new and sends once). */
export function emailPass(rsvpId) {
  if (!rsvpId) return
  fetch('/api/send-email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'rsvp_pass', to: 'guest', rsvpId }) }).catch(() => {})
}

/** Pay for a booking (Flutterwave checkout), then confirm it. Resolves { bookingId }. */
export async function payBooking({ pageId, start, answers, guest, note }) {
  const { checkout, reference, booking_id } = await payCall('book_checkout', { page_id: pageId, start: start.toISOString(), answers, guest, note })
  await openCheckout(checkout)
  for (let i = 0; i < 3; i++) {
    try { const r = await payCall('book_confirm', { reference }, { auth: false }); return { bookingId: r.booking_id || booking_id } } catch (e) {
      if (i === 2) throw new Error(`${e.message}. If you were charged, your booking is confirmed shortly.`, { cause: e })
      await new Promise((r) => setTimeout(r, 1500))
    }
  }
  return { bookingId: booking_id }
}

// ═══ GUEST SCREENING ═══

/** Screening applies to free events and events paid outside the app. */
export const canScreen = (ev) => !(ev?.pay_in_app && !ev?.is_free)
export const declined = (r) => r?.approval_status === 'declined'

/**
 * The host approves, declines or resets a request. Approved guests are emailed their access card
 * (the server looks up who they are; nothing personal is sent from here).
 */
export async function reviewRsvp(rsvpId, decision) {
  const { data, error } = await supabase.rpc('event_review_rsvp', { p_rsvp: rsvpId, p_decision: decision })
  if (error) throw new Error(/function|does not exist/i.test(error.message) ? 'Guest screening is switching on soon.' : 'That didn’t save. Try again.')
  if (!data?.success) throw new Error(data?.reason === 'full' ? 'The event is full. Raise the capacity to approve more guests.' : 'Only the host can do that.')
  if (decision === 'approved') {
    const token = (await supabase.auth.getSession()).data?.session?.access_token
    fetch('/api/send-email', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ type: 'rsvp_approved', to: 'guest', rsvpId }),
    }).catch(() => {})
  }
  return data
}
