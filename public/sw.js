// Wanda service worker — light and update-friendly.
// shell:  index.html, network-first (a deploy is picked up on the next navigation)
// static: hashed /assets/* files, cache-first, kept across deploys (their names change when they change)
// media:  /images, /data, icons — stale-while-revalidate
// world:  Lagos city data (?v=content hash) — cache-first, only the newest version kept
const SHELL = 'wanda-shell-v32'
const STATIC = 'wanda-static'
const MEDIA = 'wanda-media-v2'
const WORLD = 'wanda-world'
const KEEP = [SHELL, STATIC, MEDIA, WORLD]

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('message', (e) => {
  if (e.data?.type === 'SKIP_WAITING') self.skipWaiting()
  if (e.data?.type === 'CLEAR_SHELL') caches.delete(SHELL)
})

const OFFLINE = '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:system-ui,sans-serif;background:#000;color:#fff;text-align:center;padding:24px"><img src="/wanda-logo.png?v=2" alt="" width="64" height="64" style="border-radius:14px;margin-bottom:20px"><h2 style="margin:0 0 8px">You are offline</h2><p style="color:#8b98a5;margin:0 0 20px">Check your connection and try again.</p><button onclick="location.reload()" style="padding:12px 28px;border-radius:999px;background:#F5C518;color:#0F1419;border:0;font-weight:800;font-size:16px">Retry</button></body>'

function put(cacheName, req, res, max) {
  const copy = res.clone()
  caches.open(cacheName).then((c) => c.put(req, copy).then(() => max && trim(c, max))).catch(() => {})
}

function trim(cache, max) {
  cache.keys().then((keys) => {
    if (keys.length > max) Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)))
  })
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return // Supabase, Flutterwave, fonts, maps: browser default
  // resized images: immutable per URL, so cache-first and keep them
  if (url.pathname === '/api/img') {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok && res.type === 'basic') put(MEDIA, req, res, 400); return res })))
    return
  }
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/@') || url.pathname.includes('node_modules') || url.pathname === '/version.json') return

  // App shell
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => { if (res.ok) put(SHELL, '/index.html', res); return res })
        .catch(() => caches.match('/index.html').then((c) => c || new Response(OFFLINE, { status: 503, headers: { 'Content-Type': 'text/html' } })))
    )
    return
  }

  // Lagos city data, versioned by content hash
  if (url.pathname === '/world/lagos.bin.gz' && url.searchParams.has('v')) {
    e.respondWith(caches.open(WORLD).then(async (c) => {
      const hit = await c.match(req)
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok) {
        for (const k of await c.keys()) await c.delete(k) // keep only the newest bake
        await c.put(req, res.clone())
      }
      return res
    }))
    return
  }

  // Hashed build output
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) put(STATIC, req, res, 300); return res })))
    return
  }

  // Images, map data, icons: answer from cache at once, refresh in the background
  if (/^\/(images|data|og)\//.test(url.pathname) || /^\/(icon-|favicon|apple-touch-icon|wanda-logo)/.test(url.pathname)) {
    e.respondWith(caches.open(MEDIA).then(async (c) => {
      const hit = await c.match(req)
      const fresh = fetch(req).then((res) => { if (res.ok) put(MEDIA, req, res, 250); return res }).catch(() => hit)
      return hit || fresh
    }))
  }
})

// Push notifications
self.addEventListener('push', (e) => {
  let data = {}
  try { data = e.data ? e.data.json() : {} } catch { data = { body: e.data && e.data.text() } }
  const jobs = [self.registration.showNotification(data.title || 'Wanda', {
    body: data.body || 'Something new on Wanda!',
    icon: data.icon || '/icon-192.png?v=3',
    badge: '/icon-192.png?v=3',
    tag: data.tag || 'wanda',
    renotify: !!data.tag, // a refreshed chat still buzzes
    // a voice call stays on screen and rings like a phone until it's tapped or dismissed
    requireInteraction: String(data.tag || '').startsWith('call:'),
    vibrate: String(data.tag || '').startsWith('call:') ? [400, 200, 400, 200, 400, 200, 400] : [100, 50, 100],
    data: { url: data.url || '/notifications' },
  })]
  // the red count on the app icon (Android, iPhone Home Screen apps, desktop)
  if (typeof data.badge === 'number' && self.navigator.setAppBadge) jobs.push(self.navigator.setAppBadge(data.badge).catch(() => {}))
  e.waitUntil(Promise.all(jobs))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = e.notification.data?.url || '/'
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      // an open Wanda window goes to the notification's page; otherwise open one there
      for (const w of wins) {
        if (w.url.startsWith(self.location.origin) && 'focus' in w) {
          return (w.navigate ? w.navigate(url).catch(() => w) : Promise.resolve(w)).then((c) => (c || w).focus())
        }
      }
      return self.clients.openWindow(url)
    })
  )
})
