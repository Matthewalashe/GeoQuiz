// Bookable appointments (like Calendly): a host's booking page, their weekly hours, and free slots.
// Times are Lagos time (UTC+1, no daylight saving).
import { supabase } from './supabase.js'

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const DURATIONS = [15, 30, 45, 60, 90, 120]
export const LOCATIONS = [['in_person', 'In person'], ['online', 'Online (video call)'], ['phone', 'Phone call']]
export const DEFAULT_HOURS = { 1: [['09:00', '17:00']], 2: [['09:00', '17:00']], 3: [['09:00', '17:00']], 4: [['09:00', '17:00']], 5: [['09:00', '17:00']] }

const LAGOS_MS = 60 * 60e3
/** A Date for a Lagos wall-clock day ("2026-10-21") and time ("14:30"). */
export const lagosTime = (day, hhmm) => new Date(Date.parse(`${day}T${hhmm}:00Z`) - LAGOS_MS)
/** "2026-10-21" for a Date, in Lagos. */
export const lagosDay = (d) => new Date(d.getTime() + LAGOS_MS).toISOString().slice(0, 10)
const toMin = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m }
const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

/** The next `n` Lagos days from today, with whether the host works that day. */
export function bookableDays(page, n = page?.days_ahead || 30) {
  const out = []
  const today = lagosDay(new Date())
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.parse(`${today}T12:00:00Z`) + i * 864e5)
    const key = d.toISOString().slice(0, 10)
    const dow = d.getUTCDay()
    out.push({ key, dow, open: (page?.availability?.[dow] || []).length > 0 })
  }
  return out
}

/** Free start times on a day: inside the host's hours, after the notice period, not clashing. */
export function freeSlots(page, day, busy = []) {
  const dow = new Date(`${day}T12:00:00Z`).getUTCDay()
  const ranges = page?.availability?.[dow] || []
  const dur = page.duration_min
  const step = dur <= 30 ? dur : 30 // long meetings can still start on the half hour
  const earliest = Date.now() + (page.notice_hours || 0) * 3600e3
  const taken = busy.map((b) => [Date.parse(b.s), Date.parse(b.e)])
  const slots = []
  for (const [a, b] of ranges) {
    for (let m = toMin(a); m + dur <= toMin(b); m += step) {
      const start = lagosTime(day, hhmm(m))
      const end = start.getTime() + dur * 60e3
      if (start.getTime() < earliest) continue
      if (taken.some(([s, e]) => s < end && e > start.getTime())) continue
      slots.push(start)
    }
  }
  return slots
}

export const fmtSlot = (d) => d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' })
export const fmtDay = (d) => d.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' })

export async function getBookingPage(slug) {
  const { data, error } = await supabase.from('booking_pages').select('*').eq('slug', slug).maybeSingle()
  if (error) throw new Error(/relation|does not exist/i.test(error.message) ? 'Bookings are switching on soon.' : 'This booking page didn’t load.')
  return data
}

export async function busyOn(pageId, day) {
  const from = lagosTime(day, '00:00'), to = new Date(from.getTime() + 864e5)
  const { data } = await supabase.rpc('booking_busy', { p_page: pageId, p_from: from.toISOString(), p_to: to.toISOString() })
  return Array.isArray(data) ? data : []
}

const REASONS = {
  taken: 'Someone just booked that time. Pick another.',
  too_soon: 'That time is too soon. Pick a later one.',
  too_far: 'That’s too far ahead. Pick an earlier day.',
  outside_hours: 'That time isn’t available.',
  name_required: 'Enter your name.',
  bad_email: 'Enter your email so we can send the confirmation.',
  own_page: 'This is your own booking page.',
  not_found: 'This booking page is closed.',
}
export async function bookSlot(pageId, start, { guest, answers, note } = {}) {
  const { data, error } = await supabase.rpc('book_slot', { p_page: pageId, p_start: start.toISOString(), p_guest: guest || null, p_answers: answers || {}, p_note: note || null })
  if (error) throw new Error('That didn’t book. Check your connection and try again.')
  if (!data?.success) {
    if (data?.reason === 'ineligible') throw Object.assign(new Error(data.message || 'Sorry, this isn’t open to you.'), { ineligible: true })
    throw new Error(data?.reason === 'missing_answer' ? `Answer “${data.field}”` : REASONS[data?.reason] || 'That didn’t book. Try again.')
  }
  return data
}

export async function getBooking(id) {
  const { data } = await supabase.rpc('booking_get', { p_id: id })
  return data || null
}
export async function cancelBooking(id) {
  const { data, error } = await supabase.rpc('booking_cancel', { p_id: id })
  if (error || !data?.success) throw new Error(data?.reason === 'past' ? 'This booking has already started.' : 'That didn’t cancel. Try again.')
}

/** A calendar file for a booking. */
export function bookingIcs({ id, title, starts_at, ends_at, location }) {
  const f = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const esc = (s) => String(s || '').replace(/[\\,;]/g, (c) => `\\${c}`)
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wanda//Bookings//EN', 'BEGIN:VEVENT', `UID:${id}@visitnaija.online`, `DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(starts_at)}`, `DTEND:${f(ends_at)}`, `SUMMARY:${esc(title)}`, `LOCATION:${esc(location)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: 'booking.ics' })
  document.body.appendChild(a); a.click(); a.remove()
  URL.revokeObjectURL(url)
}

export const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 50)
