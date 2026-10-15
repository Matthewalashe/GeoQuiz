// GET /sitemap.xml (rewritten here in vercel.json): every public page search engines should
// know about, built live from the database so new shops, events and updates are found quickly.
const SITE = 'https://visitnaija.online'
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
const KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''

const STATIC = [
  ['/', 'daily', '1.0'], ['/explore', 'daily', '0.9'], ['/pass', 'daily', '0.9'], ['/pass/calendar', 'weekly', '0.7'],
  ['/play', 'weekly', '0.8'], ['/world', 'monthly', '0.8'], ['/updates', 'hourly', '0.8'], ['/handymen', 'weekly', '0.7'],
  ['/list-your-business', 'monthly', '0.6'], ['/leaderboard', 'daily', '0.5'], ['/about', 'monthly', '0.5'],
  ['/postcards', 'monthly', '0.5'], ['/trivia', 'monthly', '0.5'], ['/pindrop', 'monthly', '0.5'],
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
  const [shops, events, posts] = await Promise.all([
    rows('business_listings?status=eq.approved&select=id,brand_slug,updated_at,created_at&order=created_at.desc&limit=5000'),
    rows('events?status=eq.published&visibility=eq.public&select=slug,updated_at,created_at&order=start_date.desc&limit=2000'),
    rows('seller_posts?select=id,created_at&order=created_at.desc&limit=500'),
  ])
  const urls = [
    ...STATIC.map(([path, freq, pri]) => ({ loc: `${SITE}${path}`, freq, pri })),
    ...(shops || []).flatMap((b) => [
      { loc: `${SITE}/business/${b.id}`, mod: day(b.updated_at || b.created_at), freq: 'weekly', pri: '0.7' },
      ...(b.brand_slug ? [{ loc: `${SITE}/brand/${b.brand_slug}`, mod: day(b.updated_at || b.created_at), freq: 'weekly', pri: '0.7' }] : []),
    ]),
    ...(events || []).filter((e) => e.slug).map((e) => ({ loc: `${SITE}/pass/${e.slug}`, mod: day(e.updated_at || e.created_at), freq: 'daily', pri: '0.7' })),
    ...(posts || []).map((p) => ({ loc: `${SITE}/updates/${p.id}`, mod: day(p.created_at), freq: 'monthly', pri: '0.4' })),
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
