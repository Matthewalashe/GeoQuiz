/**
 * Cloudflare Worker — OG Meta Tag Proxy for Wanda
 * 
 * Deploy this as a Cloudflare Worker on your domain (visitnaija.online).
 * It intercepts bot/crawler requests and serves proper OG meta tags,
 * while passing normal users through to Vercel unchanged.
 * 
 * SETUP:
 * 1. Go to https://dash.cloudflare.com → Workers & Pages → Create Worker
 * 2. Paste this entire script
 * 3. Deploy
 * 4. Go to your domain settings → Workers Routes
 * 5. Add route: visitnaija.online/* → this worker
 * 6. Make sure your domain DNS is proxied through Cloudflare (orange cloud)
 */

const SITE_URL = 'https://visitnaija.online'
const SITE_NAME = 'Wanda · Discover Nigeria'
const DEFAULT_IMAGE = `${SITE_URL}/wanda-logo.png`

const SUPABASE_URL = 'https://xyfqpnveymkpizltwsdo.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5ZnFwbnZleW1rcGl6bHR3c2RvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDQ2NjAxNjIsImV4cCI6MjA2MDIzNjE2Mn0.aB2XJXvIouqU-0h0GZ0JHaYO25PPkzYG1BzFjnJFdFk'

const BOT_UA = /facebookexternalhit|Twitterbot|WhatsApp|LinkedInBot|Slackbot|TelegramBot|Discordbot|Pinterest|bingbot|Applebot|redditbot|Facebot|vkShare|embedly|Quora|outbrain|Google-InspectionTool/i

// Static route OG data
const STATIC_ROUTES = {
  '/': {
    title: 'Wanda — Nigeria\'s #1 City Experience App',
    description: 'Discover the best of Nigeria. Attractions, restaurants, hotels, events, handymen, and experiences. Play geography games and explore Lagos.',
  },
  '/explore': {
    title: 'Explore Lagos — Attractions, Restaurants, Hotels | Wanda',
    description: 'Browse restaurants, hotels, nightlife, parks, beaches, and attractions across Lagos.',
  },
  '/play': {
    title: 'Play Nigerian Geography Games — 560+ Questions | Wanda',
    description: 'Play fun geography quiz games about Nigeria. Guess locations, unscramble words, solve trivia, earn XP.',
  },
  '/pass': {
    title: 'Events in Lagos — Calendar & Happenings | Wanda',
    description: 'Discover events in Lagos and Nigeria. Browse the calendar, create events, get tickets, and access exclusive experiences.',
  },
  '/list-your-business': {
    title: 'List Your Business Free on Wanda',
    description: 'Get your Nigerian business discovered by thousands. List your restaurant, hotel, service, or experience on Wanda for free.',
  },
  '/handymen': {
    title: 'Find Trusted Handymen in Lagos | Wanda',
    description: 'Find trusted handymen, electricians, plumbers, painters, and service professionals in Lagos.',
  },
  '/about': {
    title: 'About Wanda · Discover Nigeria',
    description: 'Learn about Wanda, Nigeria\'s city experience platform built by WhiteArts Technologies.',
  },
  '/updates': {
    title: 'Updates — What\'s Happening | Wanda',
    description: 'See what people are sharing on Wanda. Status updates, photos, and stories from the community.',
  },
}

// Fetch from Supabase
async function supabaseFetch(table, column, value, select) {
  const url = `${SUPABASE_URL}/rest/v1/${table}?${column}=eq.${encodeURIComponent(value)}&select=${encodeURIComponent(select)}&limit=1`
  try {
    const res = await fetch(url, {
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` },
    })
    if (!res.ok) return null
    const data = await res.json()
    return data?.[0] || null
  } catch { return null }
}

// Get dynamic OG data for specific routes
async function getDynamicOG(path) {
  // /business/:id
  let match = path.match(/^\/business\/([a-f0-9-]+)$/i)
  if (match) {
    const biz = await supabaseFetch('business_listings', 'id', match[1], 'name,description,logo_url,photos,trade,area')
    if (biz) {
      const image = biz.logo_url || (Array.isArray(biz.photos) && biz.photos[0]) || DEFAULT_IMAGE
      return {
        title: `${biz.name || 'Business'} | Wanda`,
        description: biz.description ? biz.description.slice(0, 160) : `${biz.name || 'Business'}${biz.trade ? ' — ' + biz.trade : ''}${biz.area ? ' in ' + biz.area : ''} on Wanda`,
        image,
      }
    }
  }

  // /profile/:userId
  match = path.match(/^\/profile\/([a-f0-9-]+)$/i)
  if (match) {
    const user = await supabaseFetch('profiles', 'id', match[1], 'username,full_name,avatar_url,bio')
    if (user) {
      const name = user.full_name || user.username || 'Explorer'
      return {
        title: `${name} on Wanda`,
        description: user.bio ? user.bio.slice(0, 160) : `Check out ${name}'s profile on Wanda. Discover Nigeria together.`,
        image: user.avatar_url || DEFAULT_IMAGE,
      }
    }
  }

  // /pass/:slug (event)
  match = path.match(/^\/pass\/([a-zA-Z0-9_-]+)$/i)
  if (match && match[1] !== 'create') {
    const event = await supabaseFetch('events', 'slug', match[1], 'title,description,cover_image,venue_name,image_url')
    if (event) {
      return {
        title: `${event.title || 'Event'} | Wanda`,
        description: event.description ? event.description.slice(0, 160) : `${event.title || 'Event'}${event.venue_name ? ' at ' + event.venue_name : ''} on Wanda`,
        image: event.cover_image || event.image_url || DEFAULT_IMAGE,
      }
    }
  }

  // /post/:postId
  match = path.match(/^\/post\/([a-f0-9-]+)$/i)
  if (match) {
    const post = await supabaseFetch('seller_posts', 'id', match[1], 'body,image_url')
    if (post) {
      return {
        title: 'Status Update | Wanda',
        description: post.body ? post.body.slice(0, 160) : 'Check out this update on Wanda',
        image: post.image_url || DEFAULT_IMAGE,
      }
    }
  }

  return null
}

function escapeHtml(str) {
  if (!str) return ''
  return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function buildOgHtml({ title, description, image, canonicalUrl }) {
  const t = escapeHtml(title)
  const d = escapeHtml(description)
  const img = escapeHtml(image || DEFAULT_IMAGE)
  const url = escapeHtml(canonicalUrl)
  const siteName = escapeHtml(SITE_NAME)

  // Detect image dimensions — logo is 1024x1024, external images assume 1200x630
  const isLogo = img.includes('wanda-logo.png')
  const w = isLogo ? 1024 : 1200
  const h = isLogo ? 1024 : 630
  const card = isLogo ? 'summary' : 'summary_large_image'

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${t}</title>
  <meta name="description" content="${d}" />
  <link rel="canonical" href="${url}" />
  <meta property="og:title" content="${t}" />
  <meta property="og:description" content="${d}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${img}" />
  <meta property="og:image:width" content="${w}" />
  <meta property="og:image:height" content="${h}" />
  <meta property="og:site_name" content="${siteName}" />
  <meta property="og:locale" content="en_NG" />
  <meta name="twitter:card" content="${card}" />
  <meta name="twitter:title" content="${t}" />
  <meta name="twitter:description" content="${d}" />
  <meta name="twitter:image" content="${img}" />
  <meta http-equiv="refresh" content="0;url=${url}" />
</head>
<body>
  <h1>${t}</h1>
  <p>${d}</p>
  <a href="${url}">Visit page</a>
</body>
</html>`
}

// Main Worker handler
export default {
  async fetch(request) {
    const url = new URL(request.url)
    const path = url.pathname
    const ua = request.headers.get('user-agent') || ''

    // Skip static assets — let origin handle them
    if (
      path.startsWith('/assets/') ||
      path.startsWith('/api/') ||
      path.startsWith('/images/') ||
      path.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|webp|woff2|woff|ttf|json|xml|txt|webmanifest|map)$/)
    ) {
      return fetch(request)
    }

    // Not a bot → pass through to Vercel origin
    if (!BOT_UA.test(ua)) {
      return fetch(request)
    }

    // ═══ Bot detected — serve OG HTML ═══

    const canonicalUrl = path === '/' ? SITE_URL : `${SITE_URL}${path}`

    // Check static routes
    const staticRoute = STATIC_ROUTES[path]
    if (staticRoute) {
      const html = buildOgHtml({ ...staticRoute, image: DEFAULT_IMAGE, canonicalUrl })
      return new Response(html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'public, max-age=3600, s-maxage=3600',
        },
      })
    }

    // Check dynamic routes (fetch from Supabase)
    const dynamicOG = await getDynamicOG(path)
    if (dynamicOG) {
      const html = buildOgHtml({ ...dynamicOG, canonicalUrl })
      return new Response(html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'public, max-age=600, s-maxage=600',
        },
      })
    }

    // Fallback — serve default OG for unknown paths
    const html = buildOgHtml({ ...STATIC_ROUTES['/'], image: DEFAULT_IMAGE, canonicalUrl })
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      },
    })
  },
}
