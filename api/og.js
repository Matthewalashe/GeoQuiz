// Vercel Serverless Function — OG Meta Tag Server
// Returns crawler-friendly HTML with OG tags for social sharing.
// Called by proxy.js when a bot is detected.

const SITE_URL = 'https://visitnaija.online'
const SITE_NAME = 'Wanda \u00b7 Discover Nigeria'
const DEFAULT_IMAGE = `${SITE_URL}/wanda-logo.png`

const SUPABASE_URL = 'https://xyfqpnveymkpizltwsdo.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5ZnFwbnZleW1rcGl6bHR3c2RvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDQ2NjAxNjIsImV4cCI6MjA2MDIzNjE2Mn0.aB2XJXvIouqU-0h0GZ0JHaYO25PPkzYG1BzFjnJFdFk'

const BOT_REGEX = /facebookexternalhit|Twitterbot|WhatsApp|LinkedInBot|Slackbot|TelegramBot|Discordbot|Pinterest|bingbot|Applebot|redditbot|Facebot|vkShare|embedly|Quora|outbrain|Googlebot|Google-InspectionTool/i

const STATIC_ROUTES = {
  '/': {
    title: 'Wanda \u00b7 Discover Nigeria',
    description: "Discover the best of Nigeria. Attractions, restaurants, hotels, events, handymen, and experiences. Play geography games and explore Lagos.",
    image: DEFAULT_IMAGE,
  },
  '/explore': {
    title: 'Explore Lagos \u2014 Attractions, Restaurants, Hotels | Wanda',
    description: "Browse restaurants, hotels, nightlife, parks, beaches, and attractions across Lagos.",
    image: DEFAULT_IMAGE,
  },
  '/play': {
    title: 'Play Nigerian Geography Games \u2014 560+ Questions | Wanda',
    description: "Play fun geography quiz games about Nigeria. Guess locations, unscramble words, solve trivia, earn XP.",
    image: DEFAULT_IMAGE,
  },
  '/pass': {
    title: 'Wanda Pass \u2014 Events in Lagos | Wanda',
    description: "Discover events in Lagos and Nigeria. Create events, get tickets, and access exclusive experiences.",
    image: DEFAULT_IMAGE,
  },
  '/list-your-business': {
    title: "List Your Business Free on Wanda",
    description: "Get your Nigerian business discovered by thousands. List your restaurant, hotel, service, or experience on Wanda for free.",
    image: DEFAULT_IMAGE,
  },
  '/handymen': {
    title: 'Find Trusted Handymen in Lagos | Wanda',
    description: "Find trusted handymen, electricians, plumbers, painters, and service professionals in Lagos.",
    image: DEFAULT_IMAGE,
  },
  '/about': {
    title: 'About Wanda \u00b7 Discover Nigeria',
    description: "Learn about Wanda, Nigeria's city experience platform built by WhiteArts Technologies.",
    image: DEFAULT_IMAGE,
  },
  '/leaderboard': {
    title: 'Leaderboard \u2014 Top Players | Wanda',
    description: "See who's the top geography champion! View global and weekly leaderboards.",
    image: DEFAULT_IMAGE,
  },
  '/discovery': {
    title: 'Discovery \u2014 Hidden Gems in Lagos | Wanda',
    description: "Discover curated places, hidden gems, and sponsored experiences across Lagos.",
    image: DEFAULT_IMAGE,
  },
}

function escapeHtml(str) {
  if (!str) return ''
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/'/g, '&#39;')
}

async function supabaseFetch(table, column, value, select) {
  const url = `${SUPABASE_URL}/rest/v1/${table}?${column}=eq.${encodeURIComponent(value)}&select=${encodeURIComponent(select)}&limit=1`
  try {
    const res = await fetch(url, {
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
      },
    })
    if (!res.ok) return null
    const data = await res.json()
    return data?.[0] || null
  } catch {
    return null
  }
}

async function getDynamicOG(path) {
  // /business/:id
  const bizMatch = path.match(/^\/business\/([a-f0-9-]+)$/i)
  if (bizMatch) {
    const biz = await supabaseFetch('business_listings', 'id', bizMatch[1], 'name,description,logo_url,photos,trade,area')
    if (biz) {
      const image = biz.logo_url || (Array.isArray(biz.photos) && biz.photos[0]) || DEFAULT_IMAGE
      return {
        title: `${biz.name || 'Business'} | Wanda`,
        description: biz.description ? biz.description.slice(0, 160) : `${biz.name || 'Business'}${biz.trade ? ' \u2014 ' + biz.trade : ''}${biz.area ? ' in ' + biz.area : ''} on Wanda`,
        image,
      }
    }
  }

  // /profile/:userId
  const profileMatch = path.match(/^\/profile\/([a-f0-9-]+)$/i)
  if (profileMatch) {
    const user = await supabaseFetch('profiles', 'id', profileMatch[1], 'username,full_name,avatar_url,bio')
    if (user) {
      const name = user.full_name || user.username || 'Explorer'
      return {
        title: `${name} on Wanda`,
        description: user.bio ? user.bio.slice(0, 160) : `Check out ${name}'s profile on Wanda. Discover Nigeria together.`,
        image: user.avatar_url || DEFAULT_IMAGE,
      }
    }
  }

  // /pass/:slug
  const passMatch = path.match(/^\/pass\/([a-zA-Z0-9_-]+)$/i)
  if (passMatch && passMatch[1] !== 'create') {
    const event = await supabaseFetch('events', 'slug', passMatch[1], 'title,description,cover_image,venue')
    if (event) {
      return {
        title: `${event.title || 'Event'} | Wanda`,
        description: event.description ? event.description.slice(0, 160) : `${event.title || 'Event'}${event.venue ? ' at ' + event.venue : ''} on Wanda`,
        image: event.cover_image || DEFAULT_IMAGE,
      }
    }
  }

  // /post/:postId
  const postMatch = path.match(/^\/post\/([a-f0-9-]+)$/i)
  if (postMatch) {
    const post = await supabaseFetch('seller_posts', 'id', postMatch[1], 'body,image_url')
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

function buildOgHtml({ title, description, image, canonicalUrl }) {
  const t = escapeHtml(title)
  const d = escapeHtml(description)
  const img = escapeHtml(image)
  const url = escapeHtml(canonicalUrl)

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
  <meta property="og:image:width" content="1024" />
  <meta property="og:image:height" content="1024" />
  <meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />
  <meta property="og:locale" content="en_NG" />
  <meta name="twitter:card" content="summary" />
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

export default async function handler(req, res) {
  const reqPath = req.query.path || '/'

  // Try static routes first
  const staticRoute = STATIC_ROUTES[reqPath]
  if (staticRoute) {
    const canonicalUrl = reqPath === '/' ? SITE_URL : `${SITE_URL}${reqPath}`
    const html = buildOgHtml({ ...staticRoute, canonicalUrl })
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600')
    return res.status(200).send(html)
  }

  // Try dynamic routes
  const dynamicOG = await getDynamicOG(reqPath)
  if (dynamicOG) {
    const canonicalUrl = `${SITE_URL}${reqPath}`
    const html = buildOgHtml({ ...dynamicOG, canonicalUrl })
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Cache-Control', 'public, max-age=600, s-maxage=600')
    return res.status(200).send(html)
  }

  // Fallback: default OG for any unknown path
  const canonicalUrl = `${SITE_URL}${reqPath}`
  const html = buildOgHtml({ ...STATIC_ROUTES['/'], canonicalUrl })
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600')
  return res.status(200).send(html)
}
