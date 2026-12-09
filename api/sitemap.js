// GET /sitemap.xml (rewritten here in vercel.json): every public page search engines should
// know about, built live from the database so new shops, events and updates are found quickly.
import { GUIDES } from '../src/data/guides.js'

const SITE = 'https://visitnaija.online'
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
const KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''

const STATIC = [
  ['/', 'daily', '1.0'], ['/explore', 'daily', '0.9'], ['/pass', 'daily', '0.9'], ['/experiences', 'daily', '0.9'], ['/movies', 'daily', '0.8'], ['/learn', 'daily', '0.8'], ['/sports', 'daily', '0.8'],['/guide', 'weekly', '0.8'], ...GUIDES.map((g) => [`/guide/${g.slug}`, 'daily', '0.9']), ['/pass/calendar', 'weekly', '0.7'],
  ['/play', 'weekly', '0.8'], ['/world', 'monthly', '0.8'], ['/updates', 'hourly', '0.8'], ['/handymen', 'weekly', '0.7'],
  ['/list-your-business', 'monthly', '0.6'], ['/leaderboard', 'daily', '0.5'], ['/about', 'monthly', '0.5'], ['/privacy', 'yearly', '0.3'],
  ['/postcards', 'monthly', '0.5'], ['/trivia', 'monthly', '0.5'], ['/pindrop', 'monthly', '0.5'],
  ['/market', 'daily', '0.8'], ['/invite', 'weekly', '0.6'], ['/search', 'weekly', '0.5'],
  // Explore's groups are landing pages for what people search ("fun places in Lagos", "food in Lagos")
  ...['fun', 'see', 'food', 'stay', 'night', 'shop', 'beauty', 'health', 'artisans', 'learn', 'services'].map((g) => [`/explore?category=${g}`, 'weekly', '0.7']),
  // a page per state ("things to do in Oyo"), and the getaways: festivals, seasons and trips to plan
  ['/getaways', 'daily', '0.9'],
  ...['lagos', 'fct', 'ogun', 'oyo', 'osun', 'taraba', 'niger', 'cross river', 'benue', 'kano', 'edo', 'plateau', 'kwara', 'anambra', 'adamawa', 'abia', 'akwa ibom', 'ondo', 'kaduna', 'kogi', 'bauchi', 'ekiti', 'enugu', 'kebbi', 'nasarawa', 'imo', 'katsina', 'delta', 'rivers', 'bayelsa', 'ebonyi', 'sokoto', 'gombe', 'borno', 'yobe', 'jigawa', 'zamfara'].map((st) => [`/explore?state=${encodeURIComponent(st)}`, 'weekly', '0.8']),
]

async function rows(path) {
  if (!SUPABASE_URL || !KEY) return []
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } })
    return r.ok ? r.json() : []
  } catch { return [] }
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null)

export default async function handler(req, res) {
  const [shops, events, posts, places, people, bookings, experiences, movies, moviePeople] = await Promise.all([
    rows('business_listings?status=eq.approved&select=id,brand_slug,updated_at,created_at&order=created_at.desc&limit=5000'),
    rows('events?status=eq.published&visibility=eq.public&select=slug,category,updated_at,created_at&order=start_date.desc&limit=2000'),
    rows('seller_posts?select=id,created_at&order=created_at.desc&limit=500'),
    rows('cms_listings?status=eq.published&select=id,updated_at&limit=3000'),
    rows('profiles?username=not.is.null&select=username&limit=3000'),
    rows('booking_pages?active=eq.true&select=slug&limit=1000'),
    rows('experiences?status=eq.published&select=slug,updated_at&limit=2000'),
    rows('movies?status=eq.published&select=slug,updated_at&limit=2000'),
    rows('movie_people?select=slug,updated_at&limit=2000'),
  ])
  const urls = [
    ...STATIC.map(([path, freq, pri]) => ({ loc: `${SITE}${path}`, freq, pri })),
    ...(shops || []).flatMap((b) => [
      { loc: `${SITE}/business/${b.id}`, mod: day(b.updated_at || b.created_at), freq: 'weekly', pri: '0.7' },
      ...(b.brand_slug ? [{ loc: `${SITE}/brand/${b.brand_slug}`, mod: day(b.updated_at || b.created_at), freq: 'weekly', pri: '0.7' }] : []),
    ]),
    ...(Array.isArray(experiences) ? experiences : []).map((x) => ({ loc: `${SITE}/experiences/${x.slug}`, mod: day(x.updated_at), freq: 'daily', pri: '0.8' })),
    ...(Array.isArray(moviePeople) ? moviePeople : []).map((p) => ({ loc: `${SITE}/movies/people/${p.slug}`, mod: day(p.updated_at), freq: 'monthly', pri: '0.5' })),
    ...(Array.isArray(movies) ? movies : []).map((f) => ({ loc: `${SITE}/movies/${f.slug}`, mod: day(f.updated_at), freq: 'weekly', pri: '0.7' })),
    ...(events || []).filter((e) => e.slug).map((e) => ({ loc: `${SITE}/${/bootcamp|graduate|trainee|scholarship|internship|fellowship|masterclass|course|academy|bursary/.test(String(e.category || '').toLowerCase()) ? 'learn' : 'pass'}/${e.slug}`, mod: day(e.updated_at || e.created_at), freq: 'daily', pri: '0.7' })),
    ...(posts || []).map((p) => ({ loc: `${SITE}/updates/${p.id}`, mod: day(p.created_at), freq: 'monthly', pri: '0.4' })),
    ...(places || []).map((l) => ({ loc: `${SITE}/explore/${encodeURIComponent(l.id)}`, mod: day(l.updated_at), freq: 'weekly', pri: '0.7' })),
    ...(people || []).filter((u) => /^[A-Za-z0-9_.]{3,20}$/.test(u.username || '')).map((u) => ({ loc: `${SITE}/u/${u.username}`, freq: 'weekly', pri: '0.3' })),
    ...(bookings || []).map((b) => ({ loc: `${SITE}/book/${encodeURIComponent(b.slug)}`, freq: 'monthly', pri: '0.4' })),
  ]
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ''}<changefreq>${u.freq}</changefreq><priority>${u.pri}</priority></url>`).join('\n')}
</urlset>
`
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400')
  res.status(200).send(xml)
}
