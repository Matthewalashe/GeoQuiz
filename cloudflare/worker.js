// Wanda on Cloudflare. Does what vercel.json, middleware.js and the Vercel functions did:
// old addresses redirect, preview robots and AI readers get their own pages, /api runs, everything else is the app.
import preview, { config as previewConfig } from '../middleware.js'
import { runNode } from './node-adapter.js'
import { image, upload } from './img.js'
import { searchPage } from './search.js'
import * as webhook from '../api/flutterwave-webhook.js'
import * as eventPayments from '../api/event-payments.js'
import * as businessPayments from '../api/business-payments.js'
import * as walletVerify from '../api/wallet-verify.js'
import * as og from '../api/og.js'
import * as sitemap from '../api/sitemap.js'
import * as track from '../api/track.js'
import * as cron from '../api/cron.js'
import * as sendEmail from '../api/send-email.js'

// Loading a function's code counts towards a request's processing limit (10 ms) unless it is loaded here, as the Worker
// starts. The clock reads 1970 at that point, so never work out a date at the top of these files.
const API = {
  'admin-analytics': () => import('../api/admin-analytics.js'),
  'business-payments': () => businessPayments,
  cron: () => cron,
  'event-payments': () => eventPayments,
  'flutterwave-webhook': () => webhook,
  notify: () => import('../api/notify.js'),
  og: () => og,
  'send-email': () => sendEmail,
  sitemap: () => sitemap,
  track: () => track,
  'wallet-verify': () => walletVerify,
}
const REWRITES = {
  '/api/geo': ['track'],
  '/api/x/callback': ['send-email', 'x_callback', '1'],
  '/api/meta/callback': ['send-email', 'social_callback', 'meta'],
  '/api/threads/callback': ['send-email', 'social_callback', 'threads'],
  '/sitemap.xml': ['sitemap'],
}
const REDIRECTS = {
  '/handymen': '/market?tab=services', '/discovery': '/explore?tab=map', '/map': '/explore?tab=map', '/learn': '/pass',
  '/guide': '/explore?tab=guides', '/leaderboard': '/play#leaderboard',
}
const SAFE = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin' }

// middleware.js's own list of pages: '/a/:path*' covers /a and everything under it
const PAGES = previewConfig.matcher.map((m) => (m.endsWith('/:path*') ? m.slice(0, -7) : { only: m }))
const previewable = (p) => PAGES.some((m) => (typeof m === 'string' ? p === m || p.startsWith(`${m}/`) : p === m.only))

function safe(res) {
  const out = new Response(res.body, res)
  for (const [k, v] of Object.entries(SAFE)) out.headers.set(k, v)
  return out
}

/** Built once an hour in each place Cloudflare answers from; the rest of the time it's the saved copy. */
async function savedSitemap(request, url, env, ctx) {
  const key = new Request(`${url.origin}/sitemap.xml`)
  const hit = await caches.default.match(key)
  if (hit) return hit
  const res = await runNode(sitemap, request, url, ctx)
  // never keep a short one made while the database was away
  if (res.status === 200 && request.method === 'GET') ctx.waitUntil(caches.default.put(key, res.clone()))
  return res
}

async function api(request, url, env, ctx) {
  if (url.pathname === '/sitemap.xml') return safe(await savedSitemap(request, url, env, ctx))
  const target = new URL(url)
  let name = REWRITES[url.pathname]?.[0]
  if (name) { const [, k, v] = REWRITES[url.pathname]; if (k) target.searchParams.set(k, v) } else name = url.pathname.slice(5).replace(/\/$/, '')
  if (name === 'img') return image(request, url, env, ctx)
  if (!Object.hasOwn(API, name)) return Response.json({ error: 'Not found' }, { status: 404 })
  return safe(await runNode(await API[name](), request, target, ctx))
}

/** Films and clips: phones ask for them a piece at a time (iPhones won't play them otherwise), which static files don't do. */
async function media(request, url, env) {
  const file = await env.ASSETS.fetch(new Request(url.origin + url.pathname))
  if (file.status !== 200) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })
  const headers = new Headers(file.headers)
  headers.set('accept-ranges', 'bytes')
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '')
  if (!m || (!m[1] && !m[2])) return new Response(request.method === 'HEAD' ? null : file.body, { status: 200, headers })
  const all = await file.arrayBuffer()
  const size = all.byteLength
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]))
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } })
  headers.set('content-range', `bytes ${start}-${end}/${size}`)
  headers.set('content-length', String(end - start + 1))
  headers.delete('etag') // a piece isn't the whole file
  return new Response(request.method === 'HEAD' ? null : new Uint8Array(all, start, end - start + 1), { status: 206, headers })
}

async function handle(request, env, ctx) {
  const url = new URL(request.url)
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') || '/' : url.pathname
  if (path.startsWith('/api/') || path === '/sitemap.xml') return api(request, url, env, ctx)

  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 })
  if (path === '/sell') return Response.redirect(`${url.origin}/list-your-business`, 302)
  const to = Object.hasOwn(REDIRECTS, path) ? REDIRECTS[path] : path.startsWith('/learn/') ? '/pass' : null
  if (to) return Response.redirect(url.origin + to, 308)

  // a small copy of one of Wanda's own photos that wasn't made: its original
  const own = /^\/pic\/\d+\/own(\/(?:images|events)\/[\w\-./]+)\.webp$/.exec(path)
  if (own) return new Response(null, { status: 302, headers: { location: own[1], 'cache-control': 'no-store' } })
  if (path.startsWith('/pic/')) return upload(request, url, env, ctx)
  if (/\.(mp4|webm|mp3|m4a)$/i.test(path)) return media(request, url, env)

  // a missing picture, script or data file is a real 404, never the app page (or phones save the page as the picture)
  if (/\.[a-z0-9]{2,5}$/i.test(path)) {
    const file = await env.ASSETS.fetch(request)
    return file.status === 404 ? new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } }) : file
  }

  if (previewable(path)) {
    // middleware.js asks /api/og over the network; here it is the same Worker, so call it directly
    const page = await preview(request, (u) => api(new Request(u, { headers: { 'user-agent': 'wanda' } }), new URL(u), env, ctx))
    if (page) return safe(page)
  }
  // Google and Bing get the app with this page's own title, words and structured data already in it
  const found = await searchPage(request, url, env, path)
  if (found) return found
  const app = await env.ASSETS.fetch(new Request(new URL('/index.html', url.origin), { method: request.method, headers: request.headers }))
  const out = new Response(app.body, app)
  out.headers.set('cache-control', 'no-cache, must-revalidate')
  return out
}

// the daily jobs (UTC times in wrangler.jsonc), each its own run
const JOBS = { '30 4 * * *': '?job=questions', '0 6 * * *': '', '20 6 * * *': '?job=newsletter', '10,30,50 20 * * *': '?job=newsletter' }

export default {
  async scheduled(event, env, ctx) {
    if (!env.CRON_SECRET || !Object.hasOwn(JOBS, event.cron)) { console.warn('cron skipped', event.cron); return }
    const url = new URL(`https://visitnaija.online/api/cron${JOBS[event.cron]}`)
    const r = await runNode(await API.cron(), new Request(url, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } }), url, ctx)
    console.log('cron', event.cron, r.status, (await r.text()).slice(0, 1500))
  },
  async fetch(request, env, ctx) {
    try {
      const url = new URL(request.url)
      const live = url.hostname === 'visitnaija.online' || url.hostname === 'www.visitnaija.online'
      if (live && url.protocol === 'http:') { url.protocol = 'https:'; return Response.redirect(url.href, 308) }
      // www is never redirected: people installed Wanda from it, and a redirect shows them a browser bar and signs them out.
      // It was redirected for an hour on 29 December 2026; index.html asks for this once so phones forget that.
      if (url.pathname === '/api/forget-redirect') return new Response(null, { status: 204, headers: { 'clear-site-data': '"cache"', 'cache-control': 'no-store' } })
      const res = await handle(request, env, ctx)
      if (live) return res
      // the workers.dev copy (used for tests and by the database) stays out of search engines
      const out = new Response(res.body, res)
      out.headers.set('x-robots-tag', 'noindex')
      return out
    } catch (e) {
      console.error('worker', request.url, e?.stack || e)
      return new Response('Something went wrong. Try again.', { status: 500 })
    }
  },
}
