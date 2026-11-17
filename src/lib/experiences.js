// Experiences: bookable things to do (boat cruises, beach days, tours, classes).
// The page people see is a row in `experiences`; each date it runs is an ordinary ticketed event
// linked to it (events.experience_id, visibility 'private' so it stays off the Events lists).
// Booking a date is buying a ticket: the same payment, pass and check-in as any event.
// See supabase/update-2026-11-16-experiences.sql.
import { supabase } from './supabase.js'

export const CATEGORIES = [
  ['boat', 'Boats and cruises'], ['beach', 'Beach days'], ['tour', 'City tours'], ['food', 'Food and drink'], ['class', 'Classes'],
  ['culture', 'Art and culture'], ['nightlife', 'Nightlife'], ['wellness', 'Wellness'], ['adventure', 'Adventure'], ['other', 'Something else'],
]
export const categoryLabel = (k) => CATEGORIES.find(([key]) => key === k)?.[1] || 'Experience'
export const MAX_PHOTOS = 6
export const MAX_DATES = 60

export const naira = (n) => `₦${Math.round(Number(n) || 0).toLocaleString('en-NG')}`

/** "2 hours", "45 minutes", "1 hour 30 minutes", "2 days". */
export function durationLabel(min) {
  const m = Number(min)
  if (!m) return ''
  if (m >= 1440) { const d = Math.round(m / 1440); return `${d} ${d === 1 ? 'day' : 'days'}` }
  const h = Math.floor(m / 60), r = m % 60
  return [h ? `${h} ${h === 1 ? 'hour' : 'hours'}` : '', r ? `${r} minutes` : ''].filter(Boolean).join(' ')
}

export const dayLabel = (d, opts = {}) => new Date(d).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', ...opts })
export const timeLabel = (d) => new Date(d).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })

export const slugify = (title) => String(title || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)

const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()) : [])
const tidy = (x) => (x ? { ...x, photos: list(x.photos), includes: list(x.includes), bring: list(x.bring) } : null)
const missing = (error) => /experience|schema cache|does not exist|PGRST20[25]/i.test(`${error?.message || ''} ${error?.code || ''}`)

/** Published experiences, soonest date first. Empty until the SQL update has run. */
export async function listExperiences(category = null) {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('experiences_list', { p_category: category, p_limit: 60 })
  if (error) { if (!missing(error)) console.warn('experiences:', error.message); return [] }
  return (data || []).map(tidy)
}

/** One experience with its bookable dates and its host. Null when it doesn't exist (or isn't yours to see). */
export async function getExperience(slug) {
  if (!supabase || !slug) return null
  const { data: x, error } = await supabase.from('experiences').select('*').eq('slug', slug).maybeSingle()
  if (error || !x) return null
  const [{ data: sessions }, { data: host }] = await Promise.all([
    supabase.rpc('experience_sessions', { p_experience: x.id }),
    supabase.from('profiles').select('id, username, full_name, avatar_url, verified').eq('id', x.operator_id).maybeSingle(),
  ])
  return { ...tidy(x), sessions: sessions || [], host: host || null }
}

export async function myExperiences(userId) {
  if (!supabase || !userId) return []
  const { data, error } = await supabase.from('experiences').select('*').eq('operator_id', userId).order('created_at', { ascending: false })
  if (error) return []
  return (data || []).map(tidy)
}

/** What the operator typed, checked. Returns the first problem as a sentence, or null. */
export function experienceProblem(f) {
  if (String(f.title || '').trim().length < 4) return 'Give it a name people will search for, like “Sunset boat cruise”.'
  if (!f.photos?.length) return 'Add at least one photo. Real photos get far more bookings.'
  if (String(f.description || '').trim().length < 40) return 'Describe what happens, in a few sentences.'
  if (!(Number(f.price) >= 500)) return 'Set the price per person (₦500 or more).'
  if (!(Number(f.group_size) >= 1)) return 'Say how many people you can take each time.'
  if (!Number(f.duration_min)) return 'Say how long it lasts.'
  if (String(f.meeting_point || '').trim().length < 4) return 'Say where guests should meet you.'
  return null
}

const cleanRow = (f) => ({
  title: f.title.trim().replace(/\s+/g, ' ').slice(0, 80),
  summary: String(f.summary || '').trim().slice(0, 140) || null,
  description: String(f.description || '').trim().slice(0, 4000),
  category: f.category || 'tour',
  photos: list(f.photos).slice(0, MAX_PHOTOS),
  duration_min: Math.round(Number(f.duration_min)) || null,
  area: String(f.area || '').trim().slice(0, 60) || null,
  meeting_point: String(f.meeting_point || '').trim().slice(0, 200) || null,
  includes: list(f.includes).map((s) => s.trim().slice(0, 80)).slice(0, 12),
  bring: list(f.bring).map((s) => s.trim().slice(0, 80)).slice(0, 12),
  price: Math.round(Number(f.price)),
  group_size: Math.round(Number(f.group_size)),
})

/** Create (waits for review) or update an experience. Resolves the saved row. */
export async function saveExperience(userId, form, existing = null) {
  const row = cleanRow(form)
  if (existing) {
    // a declined one that's been changed goes back to the team
    const { data, error } = await supabase.from('experiences').update({ ...row, ...(existing.status === 'rejected' ? { status: 'pending' } : {}) }).eq('id', existing.id).select().single()
    if (error) throw new Error(missing(error) ? 'Experiences are being switched on. Try again shortly.' : error.message)
    // dates not yet booked follow the new price, size and photo
    await supabase.from('events').update({ title: row.title, price: row.price, max_capacity: row.group_size, image_url: row.photos[0] || null, venue_name: row.meeting_point || row.area })
      .eq('experience_id', existing.id).gt('start_date', new Date().toISOString())
    return tidy(data)
  }
  const base = slugify(row.title) || 'experience'
  for (let i = 0; i < 4; i++) {
    const slug = i === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`
    const { data, error } = await supabase.from('experiences').insert({ ...row, slug, operator_id: userId }).select().single()
    if (!error) return tidy(data)
    if (error.code !== '23505') throw new Error(missing(error) ? 'Experiences are being switched on. Try again shortly.' : error.message)
  }
  throw new Error('That name is taken. Change it a little and try again.')
}

/** Add dates (each a Date) to an experience: one ticketed event per date. Resolves how many were added. */
export async function addSessions(x, dates) {
  const now = Date.now()
  const rows = dates.filter((d) => d instanceof Date && d.getTime() > now).slice(0, MAX_DATES).map((d) => {
    const end = new Date(d.getTime() + (x.duration_min || 120) * 60000)
    const hhmm = (t) => `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
    return {
      slug: `${x.slug.slice(0, 44)}-${stamp}-${Math.random().toString(36).slice(2, 6)}`,
      experience_id: x.id, organizer_id: x.operator_id, title: x.title, description: x.summary || x.description?.slice(0, 300) || null,
      image_url: x.photos?.[0] || null, venue_type: 'physical', venue_name: x.meeting_point || x.area || 'Lagos', lat: x.lat || null, lng: x.lng || null,
      start_date: d.toISOString(), start_time: hhmm(d), end_date: end.toISOString(), end_time: hhmm(end),
      is_free: false, price: x.price, currency: 'NGN', pay_in_app: true, max_capacity: x.group_size,
      visibility: 'private', status: 'published', collect: { email: true, phone: true },
    }
  })
  if (!rows.length) return 0
  const { error } = await supabase.from('events').insert(rows)
  if (error) throw new Error(/experience_id|column/i.test(error.message) ? 'Experiences are being switched on. Try again shortly.' : error.message)
  return rows.length
}

/** The operator's own view of the dates: every one, with how many places are booked. */
export async function operatorSessions(experienceId) {
  const { data } = await supabase.from('events').select('id, slug, start_date, start_time, max_capacity, price, status, event_rsvps(qty, status, payment_status)')
    .eq('experience_id', experienceId).order('start_date')
  return (data || []).map((e) => ({
    ...e,
    booked: (e.event_rsvps || []).filter((r) => r.status === 'interested' && r.payment_status === 'paid').reduce((s, r) => s + (r.qty || 1), 0),
  }))
}

/** Remove a date nobody has booked. */
export async function removeSession(session) {
  if (session.booked > 0) throw new Error('People have booked this date. Message them before you cancel it.')
  const { error } = await supabase.from('events').delete().eq('id', session.id)
  if (error) throw new Error('That date wasn’t removed. Try again.')
}

export async function setExperienceStatus(id, status) {
  const { data, error } = await supabase.from('experiences').update({ status }).eq('id', id).select('status').single()
  if (error) throw new Error(error.message)
  return data.status
}

// ── Wanda team ──
export async function experiencesToReview() {
  const { data } = await supabase.from('experiences').select('*').in('status', ['pending', 'rejected', 'published', 'paused']).order('created_at', { ascending: false }).limit(200)
  return (data || []).map(tidy)
}
export async function reviewExperience(id, approve, note = '') {
  const { error } = await supabase.from('experiences').update({ status: approve ? 'published' : 'rejected', review_note: approve ? null : note.trim().slice(0, 300) || null }).eq('id', id)
  if (error) throw new Error(error.message)
}

/** Dates from a simple repeat: every chosen weekday at one time, for a number of weeks from a start day. */
export function repeatDates({ from, weekdays, time, weeks }) {
  const [h, m] = String(time || '10:00').split(':').map(Number)
  const start = new Date(`${from}T00:00`)
  if (!Number.isFinite(start.getTime()) || !weekdays?.length) return []
  const out = []
  for (let i = 0; i < Math.min(Number(weeks) || 1, 12) * 7; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); d.setHours(h || 0, m || 0, 0, 0)
    if (weekdays.includes(d.getDay()) && d.getTime() > Date.now()) out.push(d)
  }
  return out.slice(0, MAX_DATES)
}
