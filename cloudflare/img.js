// GET /api/img?u=<image url>: uploaded pictures from our own storage, kept in Cloudflare's cache for a year so storage is
// asked once per place. (Uploads are already shrunk to 1600px in the app before they're saved.)
const SITE_HOSTS = new Set(['visitnaija.online', 'www.visitnaija.online'])
const MAX_BYTES = 30 * 1024 * 1024

export async function image(request, url, env, ctx) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 })
  let src
  try { src = new URL(String(url.searchParams.get('u') || ''), url.origin) } catch { return new Response(null, { status: 400 }) }
  // the site's own pictures (link previews ask for these): straight from the files
  if ((SITE_HOSTS.has(src.host) || src.host === url.host) && src.pathname.startsWith('/images/')) return env.ASSETS.fetch(new URL(src.pathname, url.origin))
  if (src.protocol !== 'https:' || src.host !== new URL(env.SUPABASE_URL).host || !src.pathname.startsWith('/storage/v1/object/public/')) return new Response(null, { status: 400 })

  return original(request, url, src, ctx)
}

/** /pic/<width>/<bucket>/<file>.webp (and /pic/og/….jpg): made by pictures.mjs at each deploy. One uploaded since then lands here. */
export function upload(request, url, env, ctx) {
  const m = /^\/pic\/(?:\d+|og)\/(.+)\.(?:webp|jpg)$/.exec(url.pathname)
  if (!m || m[1].includes('..')) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })
  return original(request, url, new URL(`${env.SUPABASE_URL}/storage/v1/object/public/${m[1]}`), ctx)
}

async function original(request, url, src, ctx) {
  // one saved copy per picture, whatever width was asked for
  const key = new Request(`${url.origin}/api/img?u=${encodeURIComponent(src.href)}`)
  const hit = await caches.default.match(key)
  if (hit) return hit
  const r = await fetch(src.href)
  if (!r.ok) return new Response(null, { status: r.status === 404 || r.status === 400 ? 404 : 502, headers: { 'cache-control': 'no-store' } })
  const type = r.headers.get('content-type') || ''
  if (!type.startsWith('image/') || type.includes('svg') || Number(r.headers.get('content-length') || 0) > MAX_BYTES) return Response.redirect(src.href, 302)
  const out = new Response(r.body, { headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } })
  if (request.method === 'GET') ctx.waitUntil(caches.default.put(key, out.clone()))
  return out
}
