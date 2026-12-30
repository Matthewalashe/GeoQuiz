// Every public page search engines should know about, built live from the database. Used by /sitemap.xml
// (api/sitemap.js) and by the daily job that tells Bing and others about new pages (IndexNow, api/cron.js).
import { GUIDES } from '../src/data/guides.js'
import { STORIES } from '../src/data/stories.js'

const SITE = 'https://visitnaija.online'
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
const KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''

export const SITE_URL = SITE
const STATIC = [
  ['/', 'daily', '1.0'], ['/explore', 'daily', '0.9'], ['/pass', 'daily', '0.9'], ['/experiences', 'daily', '0.9'], ['/movies', 'daily', '0.8'], ['/sports', 'daily', '0.8'],['/guide', 'weekly', '0.8'], ...GUIDES.map((g) => [`/guide/${g.slug}`, 'daily', '0.9']), ...STORIES.map((x) => [`/things-to-do/${x.slug}`, 'weekly', '0.9']), ['/pass/calendar', 'weekly', '0.7'],
  ['/play', 'weekly', '0.8'], ['/updates', 'hourly', '0.8'],
  ['/list-your-business', 'monthly', '0.6'], ['/about', 'monthly', '0.5'], ['/privacy', 'yearly', '0.3'], ['/guidelines', 'yearly', '0.3'],
  ['/postcards', 'monthly', '0.5'], ['/trivia', 'monthly', '0.5'], ['/pindrop', 'monthly', '0.5'],
  ['/market', 'daily', '0.8'],
  // Explore's groups are landing pages for what people search ("fun places in Lagos", "food in Lagos")
  ...['fun', 'see', 'food', 'stay', 'night', 'shop', 'beauty', 'health', 'learn', 'services'].map((g) => [`/explore?category=${g}`, 'weekly', '0.7']),
  // a page per state ("things to do in Oyo"), and the getaways: festivals, seasons and trips to plan
  ['/getaways', 'daily', '0.9'], ['/magazine', 'weekly', '0.8'],
  ...['lagos', 'fct', 'ogun', 'oyo', 'osun', 'taraba', 'niger', 'cross river', 'benue', 'kano', 'edo', 'plateau', 'kwara', 'anambra', 'adamawa', 'abia', 'akwa ibom', 'ondo', 'kaduna', 'kogi', 'bauchi', 'ekiti', 'enugu', 'kebbi', 'nasarawa', 'imo', 'katsina', 'delta', 'rivers', 'bayelsa', 'ebonyi', 'sokoto', 'gombe', 'borno', 'yobe', 'jigawa', 'zamfara'].map((st) => [`/explore?state=${encodeURIComponent(st)}`, 'weekly', '0.8']),
]

async function rows(path) {
  if (!SUPABASE_URL || !KEY) return []
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } })
    if (r.ok) return await r.json()
    console.error('sitemap', path.split('?')[0], r.status)
  } catch (e) { console.error('sitemap', path.split('?')[0], e?.message) }
  failed = true
  return []
}

let failed = false // a table didn't answer: that sitemap is used once and not kept
export const sitemapIncomplete = () => failed
const day = (d) => (d ? String(d).slice(0, 10) : null)

/** [{ loc, mod?, freq, pri }] for every public page. */
export async function sitemapUrls() {
  failed = false
  const [shops, events, posts, places, bookings, experiences, movies, moviePeople, teams, fixtures] = await Promise.all([
    rows('business_listings?status=eq.approved&select=id,brand_slug,updated_at,created_at&order=created_at.desc&limit=5000'),
    rows('events?status=eq.published&visibility=eq.public&select=slug,category,updated_at,created_at,start_date,end_date&order=start_date.desc&limit=2000'),
    rows('seller_posts?select=id,body,created_at&order=created_at.desc&limit=500'),
    rows('cms_listings?status=eq.published&select=id,updated_at&limit=3000'),
    rows('booking_pages?active=eq.true&select=slug&limit=1000'),
    rows('experiences?status=eq.published&select=slug,updated_at&limit=2000'),
    rows('movies?status=eq.published&select=slug,updated_at&limit=2000'),
    rows('movie_people?select=slug,updated_at&limit=2000'),
    rows('sport_teams?select=slug,updated_at&limit=200'),
    rows('sport_fixtures?select=id,kickoff,home_score&order=kickoff.desc&limit=600'),
  ])
  const today = new Date().toISOString().slice(0, 10)
  return [
    ...STATIC.map(([path, freq, pri]) => ({ loc: `${SITE}${path}`, freq, pri })),
    ...(shops || []).flatMap((b) => [
      { loc: `${SITE}/business/${b.id}`, mod: day(b.updated_at || b.created_at), freq: 'weekly', pri: '0.7' },
      ...(b.brand_slug ? [{ loc: `${SITE}/brand/${b.brand_slug}`, mod: day(b.updated_at || b.created_at), freq: 'weekly', pri: '0.7' }] : []),
    ]),
    ...(Array.isArray(experiences) ? experiences : []).map((x) => ({ loc: `${SITE}/experiences/${x.slug}`, mod: day(x.updated_at), freq: 'daily', pri: '0.8' })),
    ...(Array.isArray(moviePeople) ? moviePeople : []).map((p) => ({ loc: `${SITE}/movies/people/${p.slug}`, mod: day(p.updated_at), freq: 'monthly', pri: '0.5' })),
    ...(Array.isArray(movies) ? movies : []).map((f) => ({ loc: `${SITE}/movies/${f.slug}`, mod: day(f.updated_at), freq: 'weekly', pri: '0.7' })),
    // upcoming events first and often; past ones stay findable but quieter
    // scholarships and training aren't on Wanda any more: only events
    ...(events || []).filter((e) => e.slug && !/bootcamp|graduate|trainee|scholarship|internship|fellowship|masterclass|course|academy|bursary/.test(String(e.category || '').toLowerCase())).map((e) => {
      const past = String(e.end_date || e.start_date || '9999').slice(0, 10) < today
      return { loc: `${SITE}/pass/${e.slug}`, mod: day(e.updated_at || e.created_at), freq: past ? 'monthly' : 'daily', pri: past ? '0.4' : '0.8' }
    }),
    // football: every club, and this season's matches
    ...(Array.isArray(teams) ? teams : []).filter((t) => t.slug).map((t) => ({ loc: `${SITE}/sports/team/${t.slug}`, mod: day(t.updated_at), freq: 'weekly', pri: '0.6' })),
    ...(Array.isArray(fixtures) ? fixtures : []).map((f) => ({ loc: `${SITE}/sports/match/${f.id}`, mod: f.kickoff && f.kickoff.slice(0, 10) <= today ? day(f.kickoff) : null, freq: f.home_score === null || f.home_score === undefined ? 'daily' : 'monthly', pri: '0.5' })),
    // only updates with something to read: one-line posts and people's profiles make thin search results
    ...(posts || []).filter((p) => String(p.body || '').trim().length >= 140).map((p) => ({ loc: `${SITE}/updates/${p.id}`, mod: day(p.created_at), freq: 'monthly', pri: '0.4' })),
    ...(places || []).map((l) => ({ loc: `${SITE}/explore/${encodeURIComponent(l.id)}`, mod: day(l.updated_at), freq: 'weekly', pri: '0.7' })),
    ...(bookings || []).map((b) => ({ loc: `${SITE}/book/${encodeURIComponent(b.slug)}`, freq: 'monthly', pri: '0.4' })),
  ]
}

// IndexNow (Bing, Yandex, Seznam, Naver…): tell search engines the moment pages are added or changed, instead of
// waiting for them to crawl. The key is public by design: it is served at /7d17f32ffd41da16e6a545f4465247d2.txt to prove the site is ours.
const INDEXNOW_KEY = '7d17f32ffd41da16e6a545f4465247d2'

/** Send pages changed in the last two days, plus the busy hubs (Home, Events, Movies…), to IndexNow. */
export async function pingIndexNow() {
  const since = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10)
  const urls = (await sitemapUrls()).filter((u) => (u.mod && u.mod >= since) || ['hourly', 'daily'].includes(u.freq) && !u.mod).map((u) => u.loc)
  const list = [...new Set(urls)].slice(0, 10000)
  if (!list.length) return { sent: 0 }
  const r = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: 'visitnaija.online', key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList: list }),
  })
  return { sent: list.length, status: r.status }
}
