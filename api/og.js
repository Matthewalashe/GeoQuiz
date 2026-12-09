// GET /api/og?path=/business/123  Link previews for WhatsApp, X, Facebook and other crawlers.
// middleware.js sends bots here; people get the app. Pages without their own picture use the
// image set in the CMS (SEO / OG Images), falling back to the Wanda logo.

import { GUIDES } from '../src/data/guides.js'
import { readHandler } from './_read.js'

const SITE_URL = 'https://visitnaija.online'
const SITE_NAME = 'Wanda'
const PREVIEW = `${SITE_URL}/og/wanda-preview.jpg` // 1200×630 card showing the app (public/og)
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://xyfqpnveymkpizltwsdo.supabase.co'
// the public anon key (safe to ship; row security protects data)
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_ZUVjfpO9kPvpzjng_XUwYw_Ov6lcoSA'

// CMS keys (see AdminDashboard SEO section) for each static page
const STATIC_ROUTES = {
  '/': { key: 'home', title: 'Wanda (VisitNaija): Discover Nigeria', description: 'Places to visit in every state, festivals and getaways, events, Nigerian-made shops and games, in one free app.' },
  '/explore': { key: 'explore', title: 'Explore Nigeria | Wanda', description: 'Places to visit across Nigeria: sights, museums, waterfalls, parks, beaches, hotels, food and nightlife, from Lagos and Abuja to Calabar and Kano.' },
  '/getaways': { key: 'explore', title: 'Getaways in Nigeria: festivals, seasons and trips | Wanda', description: 'Plan a family trip, a getaway with friends or a private tour, around festivals like Osun-Osogbo, Ojude Oba, Argungu and the Calabar Carnival. Wanda works out the cost and each person’s share.' },
  '/play': { key: 'play', title: 'Play on Wanda | Games and Wanda World', description: 'Quizzes, word games, trivia and Wanda World: real Lagos in 3D. Earn Wanda Coins as you play.' },
  '/world': { key: 'play', title: 'Wanda World | Real Lagos in 3D', description: 'Walk, drive a danfo or fly over 170,000 real buildings. Quiz stations, postcards and real businesses on every street.' },
  '/guide': { key: 'pass', title: 'Guides to Nigeria | Wanda', description: 'Things to do and places to visit across Nigeria: Lagos, Abuja, Ibadan, waterfalls, beaches, history, concerts, Nollywood and Detty December.' },
  '/guide/detty-december-lagos': { key: 'pass', title: 'Detty December in Lagos | Wanda', description: 'Concerts, festivals, films and things to do in Lagos this December, with dates and where to get tickets.' },
  '/guide/things-to-do-in-lagos-this-weekend': { key: 'pass', title: 'Things to do in Lagos this weekend | Wanda', description: 'What’s on in Lagos this weekend, plus beaches, galleries, nature and live music.' },
  '/guide/beaches-and-the-water-in-lagos': { key: 'pass', title: 'Beaches and the water in Lagos | Wanda', description: 'Lagos beaches and things to do on the water: how to get there and what it costs.' },
  '/guide/culture-and-history-in-lagos': { key: 'pass', title: 'Art, culture and history in Lagos | Wanda', description: 'Museums, galleries, theatre and history in Lagos.' },
  '/guide/free-and-cheap-things-to-do-in-lagos': { key: 'pass', title: 'Free and cheap things to do in Lagos | Wanda', description: 'Free events and low-cost places to visit in Lagos.' },
  '/sports': { key: 'pass', title: 'Nigerian football: NPFL fixtures, results and table | Wanda', description: 'NPFL fixtures with kick-off times in Lagos, results and the table. Ikorodu City, Inter Lagos and Sporting Lagos at Onikan Stadium.' },
  '/movies': { key: 'pass', title: 'Nollywood movies | Wanda', description: 'Nigerian films in cinemas and on streaming: who’s in them, when they’re out, where to watch in Lagos and what people think.' },
  '/experiences': { key: 'pass', title: 'Experiences in Lagos | Wanda', description: 'Beach days, tours, art, live music and adventures in Lagos: what each costs, when it is open and how to go.' },
  '/learn': { key: 'pass', title: 'Scholarships, fellowships and training | Wanda', description: 'Open scholarships, fellowships, bootcamps and graduate training for Nigerians, with closing dates and the official application form.' },
  '/pass': { key: 'pass', title: 'Events in Nigeria | Wanda', description: 'Concerts, festivals, food fairs and meetups across Nigeria. Create events and sell tickets.' },
  '/list-your-business': { key: 'listBusiness', title: 'Open a shop on Wanda', description: 'Get found by people exploring Lagos, chat with customers and get paid on Wanda.' },
  '/handymen': { key: 'handymen', title: 'Artisans in Lagos | Wanda', description: 'Plumbers, electricians, tailors and more. Message them on Wanda.' },
  '/about': { key: 'about', title: 'About Wanda', description: "Wanda is Nigeria's city experience app, built by WhiteArts Technologies." },
  '/privacy': { key: 'about', title: 'Privacy policy | Wanda', description: 'What Wanda collects when you use it, why, who handles it, and how to get it changed or removed.' },
  '/updates': { key: 'home', title: 'Updates | Wanda', description: 'New stock, promos and news from shops and people around Lagos.' },
  '/leaderboard': { key: 'leaderboard', title: 'Leaderboard | Wanda', description: 'Top explorers on Wanda this week and all time.' },
}

// every guide gets its own preview: its title and description
for (const g of GUIDES) STATIC_ROUTES[`/guide/${g.slug}`] = { key: 'pass', title: `${g.title} | Wanda`, description: g.description }

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#39;')
const clip = (s, n = 160) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t }
const firstPhoto = (p) => {
  if (Array.isArray(p)) return p[0]
  if (typeof p === 'string' && p.trim().startsWith('[')) { try { return JSON.parse(p)[0] } catch { return null } }
  if (typeof p === 'string' && p.startsWith('{')) return p.slice(1, -1).split(',')[0]?.replace(/^"|"$/g, '')
  return p || null
}
// a light JPEG copy so previews load (WhatsApp skips images over about 300KB)
/** Plain text for previews: no WhatsApp _*formatting*_ marks. */
const plain = (s) => String(s || '').replace(/(^|\s)[*_~]+(?=\S)|(?<=\S)[*_~]+(?=\s|$|[.,!?])/g, '$1').replace(/\s+/g, ' ').trim()
const previewImage = (url) => {
  if (!url || !/^(https?:\/\/|\/)/.test(url)) return null // some profiles store an emoji, not a picture
  const abs = url.startsWith('http') ? url : `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`
  if (abs.includes('/storage/v1/object/public/') || abs.startsWith(`${SITE_URL}/images/`)) return `${SITE_URL}/api/img?f=jpg&w=960&u=${encodeURIComponent(abs)}`
  return abs
}

async function rest(path) {
  if (!SUPABASE_KEY) return null
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } })
    return r.ok ? r.json() : null
  } catch { return null }
}
const one = async (path) => (await rest(path))?.[0] || null

async function cmsImage(key) {
  const row = await one('cms_config?key=eq.seo_og_images&select=value')
  const img = row?.value?.[key]
  return img && !/\/og\/og-/.test(img) ? img : null // the old generated banners are retired
}

async function dynamicRoute(path, query) {
  // invite links: /i/CODE and /auth?ref=CODE
  const short = path.match(/^\/i\/([a-z0-9]{4,16})$/i)
  if (path === '/auth' || short) {
    const ref = short ? short[1].toUpperCase() : /^[a-z0-9-]{4,40}$/i.test(query.get('ref') || '') ? query.get('ref').toUpperCase() : null
    const rc = ref ? await one(`referral_codes?code=eq.${encodeURIComponent(ref)}&select=user_id`) : null
    const u = rc ? await one(`profiles?id=eq.${rc.user_id}&select=full_name,username`) : null
    const name = u ? (u.full_name || u.username || '').trim().split(/\s+/)[0] : ''
    return {
      title: name ? `${name} invited you to Wanda` : 'Join Wanda',
      description: 'Discover Lagos: places, shops, events and games. Join free and you both earn rewards.',
      image: await cmsImage('home'),
      keepQuery: !!ref,
    }
  }
  let m = path.match(/^\/business\/([a-f0-9-]{36})$/i)
  if (m) {
    const b = await one(`business_listings?id=eq.${m[1]}&select=name,description,logo_url,photos,trade,category,subcategory,area`)
    if (b) return { title: `${b.name} | Wanda`, description: clip(b.description || `${b.subcategory || b.trade || b.category || 'Business'}${b.area ? ` in ${b.area}` : ''}. Message and pay on Wanda.`), image: firstPhoto(b.photos) || b.logo_url, large: true }
  }
  m = path.match(/^\/brand\/([a-z0-9-]+)$/i)
  if (m) {
    const b = await one(`business_listings?brand_slug=eq.${encodeURIComponent(m[1])}&verified_brand=eq.true&select=name,description,logo_url,cover_url,photos,area`)
    if (b) return { title: `${b.name} | Official on Wanda`, description: clip(b.description || `${b.name} on Wanda.`), image: b.cover_url || firstPhoto(b.photos) || b.logo_url, large: true }
  }
  m = path.match(/^\/explore\/([a-z0-9_-]+)$/i)
  if (m) {
    const l = await one(`cms_listings?id=eq.${encodeURIComponent(m[1])}&select=name,description,photos,area,subcategory,state`)
    const st = !l?.state || l.state === 'Lagos' ? 'Lagos' : l.state === 'FCT' ? 'Abuja' : `${l.state} State`
    if (l) return { title: `${l.name}, ${l.area && l.area !== l.name ? `${l.area}, ` : ''}${st} | Wanda`, description: clip(l.description || `${l.subcategory || 'Place'} in ${l.area ? `${l.area}, ` : ''}${st}`), image: firstPhoto(l.photos), large: true }
  }
  m = path.match(/^\/updates\/([a-f0-9-]{36})$/i)
  if (m) {
    const p = await one(`seller_posts?id=eq.${m[1]}&select=body,image_url,user_id,listing_id`)
    if (p) {
      const [u, shop] = await Promise.all([
        p.user_id ? one(`profiles?id=eq.${p.user_id}&select=username,full_name,avatar_url`) : null,
        p.listing_id ? one(`business_listings?id=eq.${p.listing_id}&select=name,logo_url`) : null,
      ])
      const name = (shop?.name || u?.full_name || u?.username || 'Someone').trim()
      return { title: `${name} on Wanda`, description: clip(p.body || `An update from ${name}.`), image: p.image_url || shop?.logo_url || u?.avatar_url, large: !!p.image_url }
    }
  }
  m = path.match(/^\/profile\/([a-f0-9-]{36})$/i)
  if (m) {
    const u = await one(`profiles?id=eq.${m[1]}&select=username,full_name,avatar_url,bio`)
    if (u) {
      const name = (u.full_name || u.username || 'Explorer').trim()
      return { title: `${name} on Wanda`, description: clip(u.bio || `Updates and shops from ${name} on Wanda.`), image: u.avatar_url }
    }
  }
  m = path.match(/^\/movies\/people\/([a-z0-9-]{2,80})$/)
  if (m) {
    const p = await one(`movie_people?slug=eq.${encodeURIComponent(m[1])}&select=name,about,photo`)
    if (p) return { title: `${p.name} | Nollywood on Wanda`, description: clip(`${p.about ? `${p.about}. ` : ''}Films, roles and where to watch them.`), image: p.photo ? `${SITE_URL}${p.photo}` : undefined }
  }
  m = path.match(/^\/movies\/([a-z0-9-]{2,80})$/)
  if (m) {
    const f = await one(`movies?slug=eq.${encodeURIComponent(m[1])}&status=eq.published&select=title,synopsis,tagline,poster,release_date,release_type,platform,cast_list`)
    if (f) {
      const cast = (Array.isArray(f.cast_list) ? f.cast_list : []).slice(0, 3).map((c) => c.name).join(', ')
      const when = f.release_date ? new Date(`${f.release_date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''
      const where = f.release_type === 'streaming' ? `On ${f.platform || 'streaming'}` : 'In cinemas'
      return { title: `${f.title} | Nollywood on Wanda`, description: clip(`${[when && `${where} ${when}`, cast && `Starring ${cast}`].filter(Boolean).join('. ')}. ${f.synopsis || f.tagline || 'Ratings, reviews and where to watch in Lagos.'}`), image: f.poster ? (f.poster.startsWith('/') ? `${SITE_URL}${f.poster}` : f.poster) : undefined, large: true }
    }
  }
  m = path.match(/^\/experiences\/([a-z0-9-]{3,80})$/)
  if (m && m[1] !== 'new') {
    const x = await one(`experiences?slug=eq.${encodeURIComponent(m[1])}&status=eq.published&select=title,summary,description,photos,area,price,curated`)
    if (x) return { title: `${x.title} | ${x.curated ? 'Wanda' : 'Book on Wanda'}`, description: clip(`${x.price ? `₦${Number(x.price).toLocaleString('en-NG')} per person · ` : ''}${x.area ? `${x.area}. ` : ''}${x.summary || x.description || ''}`), image: firstPhoto(x.photos), large: true }
  }
  // link-up invites: what the group is going to, with the host's name (never the list of who's in)
  m = path.match(/^\/linkup\/([a-z0-9]{6,16})$/)
  if (m && SUPABASE_KEY) {
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/linkup_preview`, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_code: m[1] }) })
      const l = r.ok ? await r.json() : null
      if (l?.title) {
        const when = l.when ? new Date(l.when).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' }) : ''
        const others = Math.max(0, Number(l.count || 1) - 1)
        return { title: `${l.host ? `${l.host} invited you: ` : ''}${l.title} | Link up on Wanda`, description: clip(`${[l.target, when].filter(Boolean).join(' · ')}. ${others ? `${others + 1} people are in so far. ` : ''}Tap to join, see the plan and chat with the group.`), image: l.image ? (l.image.startsWith('/') ? `${SITE_URL}${l.image}` : l.image) : undefined, large: true }
      }
    } catch { /* fall through to the default page */ }
  }
  // short links open the same preview as the event
  m = path.match(/^\/e\/([a-z0-9-]+)$/i)
  if (m) {
    const s = await one(`events?short_code=eq.${encodeURIComponent(m[1].toLowerCase())}&select=slug`)
    if (s) path = `/pass/${s.slug}`
  }
  // events, and their pass, team-invite and "I'm going" links
  m = path.match(/^\/pass\/([a-zA-Z0-9_-]+)(?:\/(ticket|team|dp|manage))?$/)
  if (m && m[1] !== 'create' && m[1] !== 'calendar') {
    const e = await one(`events?slug=eq.${encodeURIComponent(m[1])}&select=title,description,image_url,venue_name,start_date`)
    if (e) {
      const when = e.start_date ? new Date(e.start_date).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' }) : ''
      const lead = m[2] === 'team' ? 'You’re invited to help run this event. ' : m[2] === 'ticket' ? 'Your pass. ' : ''
      return { title: `${m[2] === 'team' ? 'Join the team: ' : ''}${e.title} | Wanda`, description: clip(lead + [when, e.venue_name].filter(Boolean).join(' · ') + (e.description ? `. ${e.description}` : '')), image: e.image_url, large: true }
    }
  }
  // scholarships, fellowships and training
  m = path.match(/^\/learn\/([a-zA-Z0-9_-]+)$/)
  if (m) {
    const e = await one(`events?slug=eq.${encodeURIComponent(m[1])}&select=title,description,image_url,organizer_name,start_date`)
    if (e) {
      const by = e.start_date ? new Date(e.start_date).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' }) : ''
      return { title: `${e.title} | Wanda`, description: clip([e.organizer_name, by && `Apply by ${by}`].filter(Boolean).join(' · ') + (e.description ? `. ${e.description}` : '')), image: e.image_url, large: true }
    }
  }
  // bookable appointments
  m = path.match(/^\/book\/([a-z0-9-]+)$/)
  if (m) {
    const b = await one(`booking_pages?slug=eq.${encodeURIComponent(m[1])}&active=eq.true&select=title,description,duration_min,owner_id`)
    if (b) {
      const host = await one(`profiles?id=eq.${b.owner_id}&select=full_name,username,avatar_url`)
      const name = (host?.full_name || host?.username || '').trim()
      return { title: `${b.title}${name ? ` with ${name}` : ''} | Book on Wanda`, description: clip(b.description || `${b.duration_min} minutes. Pick a free time and book it in seconds.`), image: host?.avatar_url }
    }
  }
  // "Own this business?" claim links
  m = path.match(/^\/explore\/([a-z0-9_-]+)\/claim$/i)
  if (m) {
    const l = await one(`cms_listings?id=eq.${encodeURIComponent(m[1])}&select=name,photos`)
    if (l) return { title: `Claim ${l.name} on Wanda`, description: 'Run this place? Claim it to update its details, reply to customers and take payments.', image: firstPhoto(l.photos), large: true }
  }
  return null
}

function page({ title, description, image, url, large }) {
  const card = large && image ? 'summary_large_image' : 'summary'
  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="UTF-8" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${esc(url)}" />
<meta property="og:site_name" content="${SITE_NAME}" />
<meta property="og:type" content="website" />
<meta property="og:locale" content="en_NG" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:url" content="${esc(url)}" />
<meta property="og:image" content="${esc(image)}" />
<meta property="og:image:secure_url" content="${esc(image)}" />
<meta property="og:image:type" content="image/jpeg" />${image === PREVIEW ? '\n<meta property="og:image:width" content="1200" />\n<meta property="og:image:height" content="630" />' : ''}
<meta property="og:image:alt" content="${esc(title)}" />
<meta name="twitter:card" content="${card}" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(description)}" />
<meta name="twitter:image" content="${esc(image)}" />
</head><body><h1>${esc(title)}</h1><p>${esc(description)}</p><a href="${esc(url)}">Open on Wanda</a></body></html>`
}

export default async function handler(req, res) {
  // AI assistants and answer engines get the whole page (see _read.js)
  if (req.query.read === '1') return readHandler(req, res)
  const [rawPath, rawQuery = ''] = String(req.query.path || '/').split('?')
  // always a path on our own site: "@evil.com" or ".evil.com" here used to turn the page's links
  // into https://visitnaija.online@evil.com (someone else's site with our name in front)
  const clean = /^\/[A-Za-z0-9\-._~%!$&'()*+,;=:@/]*$/.test(rawPath) && !rawPath.includes('//') ? rawPath : '/'
  const path = clean.replace(/\/+$/, '') || '/'
  const query = new URLSearchParams(rawQuery)
  let meta = await dynamicRoute(path, query)
  const url = `${SITE_URL}${path === '/' ? '' : path}${meta?.keepQuery ? `?${query}` : ''}`
  if (!meta) {
    const s = STATIC_ROUTES[path] || STATIC_ROUTES['/']
    // the home page always shows the app preview card; other pages may have their own CMS image
    meta = { ...s, image: path === '/' ? null : await cmsImage(s.key) }
  }
  const image = previewImage(meta.image) || PREVIEW
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=600, s-maxage=600, stale-while-revalidate=86400')
  res.status(200).send(page({ ...meta, description: plain(meta.description), image, url, large: image === PREVIEW || !!meta.large }))
}
