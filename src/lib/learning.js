// Learning: scholarships, fellowships, bootcamps and graduate training. Not events: each is a programme you apply
// to by a closing date. They're stored as rows in the events table (start_date = the closing date), shown on their
// own pages (/learn, /learn/:slug) and kept out of every events list.
import { supabase } from './supabase.js'
import { eventStatus, eventWindow, isLearning, LEARNING } from './events.js'

export { isLearning }

export const KINDS = [
  ['all', 'All'],
  ['scholarship', 'Scholarships', /scholarship|bursary/],
  ['fellowship', 'Fellowships', /fellowship|internship/],
  ['bootcamp', 'Bootcamps', /bootcamp|masterclass|course|academy/],
  ['graduate', 'Graduate training', /graduate|trainee/],
]
export const kindOf = (e) => (KINDS.slice(1).find(([, , re]) => re.test(String(e?.category || '').toLowerCase())) || ['other'])[0]

const COLS = 'id, slug, title, category, description, start_date, end_date, start_time, end_time, venue_type, venue_name, venue_address, image_url, is_free, price, currency, organizer_name, organizer_logo_url, links, source_url, status, visibility'
// one ilike per word in LEARNING, so the database returns only programmes
const OR = LEARNING.source.split('|').map((w) => `category.ilike.*${w}*`).join(',')

/** Open programmes first (closing soonest), then a few that closed recently. */
export async function listLearning() {
  if (!supabase) return []
  const since = new Date(Date.now() - 60 * 864e5).toISOString()
  const { data, error } = await supabase.from('events').select(COLS).eq('visibility', 'public').eq('status', 'published')
    .or(OR).gte('start_date', since).order('start_date').limit(200)
  if (error) throw error
  return (data || []).filter(isLearning)
}

export async function getLearning(slug) {
  if (!supabase) return null
  const { data, error } = await supabase.from('events').select(COLS).eq('slug', slug).maybeSingle()
  if (error) throw error
  return data && isLearning(data) ? data : data ? { ...data, notLearning: true } : null
}

/** Where to apply: the form itself. Some programmes have more than one (one per region). */
export function applyLinks(e) {
  const l = e?.links || {}
  if (Array.isArray(l.apply) && l.apply.length) return l.apply.filter((a) => a?.url)
  return l.register ? [{ label: 'Apply now', url: l.register }] : []
}

/** "Closes in 12 days", "Closes today", "Closed". */
export const deadline = (e, now = new Date()) => eventStatus(e, now)

export function closesOn(e) {
  const { start } = eventWindow(e)
  if (!start) return ''
  const date = start.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
  return e.start_time ? `${date}, ${start.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', hour12: true })}` : date
}

export const learnPath = (slug) => `/learn/${slug}`
