const CACHE = 'wanda-v26'

self.addEventListener('install', e => {
  self.skipWaiting()
})

self.addEventListener('activate', e => {
  e.waitUntil(
    // Delete ALL caches (not just old ones) to guarantee fresh assets
    caches.keys().then(keys => Promise.all(
      keys.map(k => caches.delete(k))
    ))
    .then(() => self.clients.claim())
    .then(() => {
      // Pre-cache fresh index.html AFTER clearing
      return caches.open(CACHE).then(cache =>
        cache.add('/index.html?_=' + Date.now()).catch(() => {})
      )
    })
    .then(() => {
      // Force-reload ALL open tabs so they get the new version
      return self.clients.matchAll({ type: 'window' }).then(clients => {
        clients.forEach(client => {
          client.postMessage({ type: 'SW_UPDATED' })
        })
      })
    })
  )
})

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return

  const url = e.request.url
  // Skip non-HTTP(S) schemes (chrome-extension://, etc.)
  if (!url.startsWith('http')) return
  if (url.includes('supabase')) return
  if (url.includes('accounts.google.com')) return
  if (url.includes('googleapis.com')) return
  if (url.includes('gstatic.com')) return
  if (url.includes('/@vite')) return
  if (url.includes('node_modules')) return
  if (url.includes('version.json')) return

  // HTML navigation (SPA): network-first, fallback to cached index.html, then offline page
  if (e.request.mode === 'navigate' || e.request.destination === 'document') {
    e.respondWith(
      fetch(e.request, { cache: 'no-store' })
        .then(res => {
          // Cache a fresh copy of index.html for offline fallback
          if (res.ok) {
            const clone = res.clone()
            caches.open(CACHE).then(c => c.put('/index.html', clone)).catch(() => {})
          }
          return res
        })
        .catch(() =>
          caches.match('/index.html').then(cached =>
            cached || new Response(
              '<html><body style="background:#FFFFFF;color:#0F1419;font-family:sans-serif;text-align:center;padding:4rem"><h2 style="color:#0F1419">You are offline</h2><p style="color:#536471">Please check your connection and try again.</p><button onclick="location.reload()" style="padding:12px 32px;border-radius:25px;background:#0F1419;color:#fff;border:none;font-size:16px;cursor:pointer;margin-top:1rem">Retry</button></body></html>',
              { status: 503, headers: { 'Content-Type': 'text/html' } }
            )
          )
        )
    )
    return
  }

  // Hashed static assets (e.g. /assets/index-DQMFPl0Z.js) — cache-first (immutable)
  // Wanda World city data is versioned by content hash (?v=) and is just as immutable
  const isHashedAsset = (url.includes('/assets/') && /[-_][A-Za-z0-9]{6,}\.(js|css|woff2?|png|jpg|svg|webp)/.test(url)) ||
    /\/world\/lagos\.bin\.gz\?v=/.test(url)
  if (isHashedAsset) {
    e.respondWith(
      caches.match(e.request).then(cached => {
        if (cached) return cached
        return fetch(e.request).then(res => {
          if (res.ok) {
            const clone = res.clone()
            caches.open(CACHE).then(c => {
              c.put(e.request, clone)
              trimCache(c, 80)
            }).catch(() => {})
          }
          return res
        }).catch(() => new Response('', { status: 404 }))
      })
    )
    return
  }

  // Other assets: network-first with cache fallback
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res.ok) {
          const clone = res.clone()
          caches.open(CACHE).then(c => {
            c.put(e.request, clone)
            trimCache(c, 80)
          }).catch(() => {})
        }
        return res
      })
      .catch(() =>
        caches.match(e.request).then(cached =>
          cached || new Response('', { status: 404 })
        )
      )
  )
})

// Limit cache size to prevent storage bloat
function trimCache(cache, max) {
  cache.keys().then(keys => {
    if (keys.length > max) {
      cache.delete(keys[0]).then(() => { if (keys.length > max + 1) trimCache(cache, max) })
    }
  })
}

// Push Notifications
self.addEventListener('push', e => {
  const data = e.data ? e.data.json() : {}
  e.waitUntil(self.registration.showNotification(
    data.title || 'Wanda',
    {
      body: data.body || 'Something new on Wanda!',
      icon: data.icon || '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag || 'wanda',
      vibrate: [100, 50, 100],
      data: { url: data.url || '/' },
    }
  ))
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = e.notification.data?.url || '/'
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus()
        }
      }
      return clients.openWindow(url)
    })
  )
})
