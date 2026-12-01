// GET /api/img?u=<image url>&w=<width> resized WebP copies of uploaded images.
// Uploads in Supabase storage are often several MB; phones on mobile data gave up on them.
// The first request resizes with sharp; the CDN then serves the copy for a year.
// Only our own storage bucket and site images are allowed, at a fixed set of widths.
import sharp from 'sharp'

const WIDTHS = [96, 160, 320, 480, 640, 960, 1280, 1600]
const MAX_BYTES = 30 * 1024 * 1024
const storageHost = (() => {
  try { return new URL(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').host } catch { return '' }
})()

// Wanda's own addresses: the Host header comes from the caller, so it isn't trusted on its own
const SITE_HOSTS = new Set(['visitnaija.online', 'www.visitnaija.online', 'geoquiz-lagos.vercel.app', process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL].filter(Boolean))

function allowed(u, req) {
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return false
  if (u.host === storageHost && u.pathname.startsWith('/storage/v1/object/public/')) return true
  return SITE_HOSTS.has(u.host) && u.host === req.headers.host && u.pathname.startsWith('/images/')
}

export default async function handler(req, res) {
  const raw = String(req.query.u || '')
  const w = WIDTHS.find((x) => x >= Number(req.query.w || 640)) || 1600
  const jpeg = req.query.f === 'jpg' // link previews: some apps (WhatsApp) prefer JPEG
  let src
  try { src = new URL(raw, `https://${req.headers.host}`) } catch { res.status(400).end(); return }
  if (!allowed(src, req)) { res.status(400).end(); return }

  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 15000)
    const r = await fetch(src.href, { signal: ctrl.signal })
    clearTimeout(timer)
    if (!r.ok) { res.status(r.status === 404 ? 404 : 502).end(); return }
    if (Number(r.headers.get('content-length') || 0) > MAX_BYTES) throw new Error('too large')
    const type = r.headers.get('content-type') || ''
    if (!type.startsWith('image/') || type.includes('svg')) {
      res.redirect(302, src.href) // not something we resize (e.g. SVG, video)
      return
    }
    const input = Buffer.from(await r.arrayBuffer())
    if (input.length > MAX_BYTES) throw new Error('too large')
    let pipe = sharp(input, { failOn: 'none', animated: false }).rotate().resize({ width: w, withoutEnlargement: true })
    pipe = jpeg ? pipe.flatten({ background: '#ffffff' }).jpeg({ quality: 80, mozjpeg: true }) : pipe.webp({ quality: w <= 160 ? 70 : 76 })
    const out = await pipe.toBuffer()
    res.setHeader('Content-Type', jpeg ? 'image/jpeg' : 'image/webp')
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable')
    res.setHeader('Vary', 'Accept')
    res.status(200).send(out)
  } catch (e) {
    console.error('img', src.href, e.message)
    res.setHeader('Cache-Control', 'no-store')
    res.redirect(302, src.href) // fall back to the original rather than a broken image
  }
}
