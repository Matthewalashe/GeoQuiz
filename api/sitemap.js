// GET /sitemap.xml (rewritten here in vercel.json): every public page search engines should
// know about, built live from the database so new shops, events and updates are found quickly.
import { sitemapUrls, sitemapIncomplete } from './_sitemap.js'

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')

export default async function handler(req, res) {
  const urls = await sitemapUrls()
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ''}<changefreq>${u.freq}</changefreq><priority>${u.pri}</priority></url>`).join('\n')}
</urlset>
`
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.setHeader('Cache-Control', sitemapIncomplete() ? 'no-store' : 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400')
  res.status(200).send(xml)
}
