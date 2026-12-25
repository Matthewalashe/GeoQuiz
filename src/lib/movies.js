// Nollywood films: a page each (starring, crew, release, premiere, awards, where to watch) and
// ratings and reviews from Wanda members. See supabase/update-2026-11-19-movies.sql.
import { supabase } from './supabase.js'

const list = (v) => (Array.isArray(v) ? v : [])
const tidy = (m) => (m ? { ...m, genres: list(m.genres), directors: list(m.directors), writers: list(m.writers), producers: list(m.producers), cast_list: list(m.cast_list), awards: list(m.awards), source_urls: list(m.source_urls) } : null)
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** Out yet? A film rates only once it's out. */
export const isOut = (m) => !!m?.release_date && m.release_date <= today()
// a film known only by its year (old classics) shows just the year
export const releaseLabel = (m, opts = {}) => (/^\d{4}$/.test(m?.release_window || '') ? m.release_window : m?.release_date ? new Date(`${m.release_date}T12:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric', ...opts }) : m?.release_window || 'Date to be announced')

/** For films with only a month or a season ('March 2027', 'April to June 2027'): where it sorts among dated films. */
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
export function releaseKey(m) {
  if (m?.release_date) return m.release_date
  const w = String(m?.release_window || '').toLowerCase()
  const year = (w.match(/\b(20\d\d)\b/) || [])[1]
  const month = MONTHS.findIndex((n) => w.includes(n))
  return year ? `${year}-${String(month < 0 ? 12 : month + 1).padStart(2, '0')}-99` : '9999'
}
/** The year to show beside the title. */
export const releaseYear = (m) => m?.release_date?.slice(0, 4) || (String(m?.release_window || '').match(/\b20\d\d\b/) || [])[0] || ''

/** Where it is now, in a few words. */
export function statusLabel(m) {
  if (m.watch_url) return 'Free on Wanda'
  if (!m.release_date) return m.release_window ? `${m.release_type === 'streaming' ? `On ${m.platform || 'streaming'}` : 'In cinemas'} ${m.release_window}` : 'Coming soon'
  const d = new Date(`${m.release_date}T12:00:00`)
  const short = d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
  const where = m.release_type === 'streaming' ? `on ${m.platform || 'streaming'}` : 'in cinemas'
  return isOut(m) ? `Out now ${where}` : `${m.release_type === 'streaming' ? `On ${m.platform || 'streaming'}` : 'In cinemas'} ${short}`
}

/** A film is listed only with a release date or month, a poster, and a teaser or trailer (or the full film free). */
export const ready = (m) => !!(m && (m.release_date || m.release_window) && m.poster && (m.trailer_url || m.watch_url))

export async function listMovies() {
  if (!supabase) return []
  const [{ data, error }, { data: stats }] = await Promise.all([
    supabase.from('movies').select('*').eq('status', 'published').order('release_date', { ascending: false }).limit(200),
    supabase.rpc('movie_stats', { p_movie: null }),
  ])
  if (error) return []
  const byId = Object.fromEntries((stats || []).map((s) => [s.movie_id, s]))
  return (data || []).filter(ready).map((m) => ({ ...tidy(m), stats: byId[m.id] || null }))
}

export async function getMovie(slug) {
  if (!supabase || !slug) return null
  const { data: m } = await supabase.from('movies').select('*').eq('slug', slug).maybeSingle()
  if (!m) return null
  const [{ data: stats }, reviews] = await Promise.all([supabase.rpc('movie_stats', { p_movie: m.id }), movieReviews(m.id)])
  return { ...tidy(m), stats: stats?.[0] || null, reviews }
}

export async function movieReviews(movieId) {
  const { data } = await supabase.from('movie_reviews').select('id, user_id, rating, body, spoiler, created_at')
    .eq('movie_id', movieId).order('created_at', { ascending: false }).limit(100)
  const ids = [...new Set((data || []).map((r) => r.user_id))]
  const { data: people } = ids.length ? await supabase.from('profiles').select('id, username, full_name, avatar_url').in('id', ids) : { data: [] }
  const byId = Object.fromEntries((people || []).map((p) => [p.id, p]))
  return (data || []).map((r) => ({ ...r, profiles: byId[r.user_id] || null }))
}

/** Rate (and optionally review) a film; a second time replaces your review. */
export async function saveReview(movieId, userId, { rating, body, spoiler }) {
  const row = { movie_id: movieId, user_id: userId, rating, body: String(body || '').trim().slice(0, 1000) || null, spoiler: !!spoiler, updated_at: new Date().toISOString() }
  const { error } = await supabase.from('movie_reviews').upsert(row, { onConflict: 'movie_id,user_id' })
  if (error) throw new Error(/policy|row-level/i.test(error.message) ? 'You can rate a film once it’s out.' : 'Your review didn’t save. Try again.')
}

export async function deleteReview(id) {
  const { error } = await supabase.from('movie_reviews').delete().eq('id', id)
  if (error) throw new Error('That didn’t delete. Try again.')
}

/** A person's page address from their name: "Taiwo Hassan (Ogogo)" → taiwo-hassan. */
export const personSlug = (name) => String(name || '').replace(/\(.*?\)/g, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** A person's photo address; the version makes phones fetch new crops instead of old cached ones. */
export const personPhoto = (u) => (u && u.startsWith('/people/') ? `${u}?v=2` : u)

/** Two letters for someone without a photo. */
export const initials = (n) => String(n || '?').replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

/** Photos and details for these people, by slug (only the ones we have). */
export async function peopleFor(names) {
  const slugs = [...new Set(names.map(personSlug).filter(Boolean))]
  if (!supabase || !slugs.length) return {}
  const { data } = await supabase.from('movie_people').select('*').in('slug', slugs)
  return Object.fromEntries((data || []).map((p) => [p.slug, p]))
}

/** A person's page: who they are and the films on Wanda they're in or made. */
export async function getPerson(slug) {
  if (!supabase || !slug) return null
  const [{ data: p }, films] = await Promise.all([supabase.from('movie_people').select('*').eq('slug', slug).maybeSingle(), listMovies()])
  const credits = films.map((m) => {
    const cast = m.cast_list.find((c) => personSlug(c.name) === slug)
    const jobs = [['Director', m.directors], ['Writer', m.writers], ['Producer', m.producers]].filter(([, l]) => l.some((n) => personSlug(n) === slug)).map(([j]) => j)
    if (!cast && !jobs.length) return null
    return { movie: m, as: cast ? (cast.role ? `as ${cast.role}` : 'Cast') : jobs.join(', '), name: cast?.name || [...m.directors, ...m.writers, ...m.producers].find((n) => personSlug(n) === slug) }
  }).filter(Boolean)
  if (!p && !credits.length) return null
  return { ...(p || {}), slug, name: p?.name || credits[0].name.replace(/\s*\(executive producer\)/i, ''), credits }
}

/** Cinemas Wanda lists in Lagos (from the places directory), for "where to watch". */
export async function lagosCinemas() {
  if (!supabase) return []
  const { data } = await supabase.from('cms_listings').select('id, name, area, address, website, lat, lng, subcategory, category, photos')
    .eq('status', 'published').ilike('subcategory', '%cinema%').order('name').limit(60)
  return data || []
}

/** A streaming service's own logo, when we have it (otherwise the name is shown). */
const PLATFORM_LOGOS = { netflix: '/images/brands/netflix.svg' }
export const platformLogo = (name) => PLATFORM_LOGOS[String(name || '').trim().toLowerCase()] || null

/** Cinemas grouped by chain (Genesis, Filmhouse, Silverbird…): one entry per chain with its branches. */
const CHAINS = [['genesis', 'Genesis Cinemas'], ['filmhouse', 'Filmhouse Cinemas'], ['silverbird', 'Silverbird Cinemas'], ['ebonylife', 'EbonyLife Cinemas'], ['viva', 'Viva Cinemas'], ['blue pictures', 'Blue Pictures'], ['film one', 'FilmOne']]
export function cinemaChains(list) {
  const groups = new Map()
  for (const c of list || []) {
    const hit = CHAINS.find(([k]) => c.name.toLowerCase().replace(/\s+/g, ' ').includes(k))
    const key = hit ? hit[0] : c.id
    const name = hit ? hit[1] : c.name
    // the branch: whatever the name adds to the chain's ("IMAX, Leisure Mall Surulere"), or the area
    const rest = hit ? c.name.replace(new RegExp(`^.*?${hit[0].split(' ')[0]}\\w*(\\s+cinemas?)?[\\s,:-]*`, 'i'), '').trim() : ''
    const g = groups.get(key) || { key, name, logo: null, website: null, branches: [] }
    const pic = Array.isArray(c.photos) ? c.photos[0] : null
    if (!g.logo && pic) g.logo = pic
    if (!g.website && c.website) g.website = c.website
    g.branches.push({ id: c.id, label: rest || c.area || c.name, area: c.area })
    groups.set(key, g)
  }
  return [...groups.values()].sort((a, b) => b.branches.length - a.branches.length || a.name.localeCompare(b.name))
}
