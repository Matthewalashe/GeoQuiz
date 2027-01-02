// GET /api/og?read=1&path=/explore/abi-arochukwu (served by og.js; a helper file, so it isn't a function of its own on
// the Hobby plan's 12). The full page, as plain HTML, for AI assistants and answer engines
// (ChatGPT, Perplexity, Claude, Apple, Amazon…) that read the web without running the app. middleware.js sends
// them here; Google and Bing render the app itself, and link previews still come from /api/og.
// Same facts as the app: what each place, event, film and guide says on Wanda, with links between them.
import { performerLd } from '../src/lib/performers.js'
import { GUIDES, guideBySlug } from '../src/data/guides.js'
import { STORIES, storyBySlug } from '../src/data/stories.js'
import { stateOf, stateInfo, STATES } from '../src/lib/states.js'
import { allGetaways, rangeLabel } from '../src/lib/getaways.js'
import { inGroup } from '../src/lib/categories.js'
import { categorySeo } from '../src/lib/exploreSeo.js'

const SITE = 'https://visitnaija.online'
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
const KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''

async function rest(path) {
  if (!SUPABASE_URL || !KEY) return []
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } })
    if (r.ok) return await r.json()
    throw new Error(`${path.split('?')[0]} ${r.status}`)
  } catch (e) { throw new Error(`data: ${e?.message}`, { cause: e }) } // never mistaken for "this page doesn't exist"
}
const one = async (path) => (await rest(path))?.[0] || null
// kept ready: making one of these takes longer than everything else on a page
const LONG_DATE = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const LAGOS_TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const arr = (v) => {
  if (Array.isArray(v)) return v
  if (typeof v === 'string' && v.trim().startsWith('[')) { try { return JSON.parse(v.replace(/'/g, '"')) } catch { return [] } }
  return []
}
const abs = (u) => (!u ? null : /^https?:/.test(u) ? u : `${SITE}${u.startsWith('/') ? '' : '/'}${u}`)
const naira = (n) => `₦${String(Math.round(Number(n))).replace(/\B(?=(\d{3})+$)/g, ',')}`
const stateName = (id) => (id === 'FCT' ? 'Abuja (FCT)' : id === 'Lagos' ? 'Lagos' : `${stateInfo(id)?.label || id} State`)
const fmtDate = (d) => (d ? LONG_DATE.format(new Date(`${String(d).slice(0, 10)}T12:00:00Z`)) : '')
const today = () => new Date().toISOString().slice(0, 10)

/** Wanda's descriptions as HTML: blank lines make paragraphs, "• " lines make lists, short label lines make headings. */
function prose(text) {
  return String(text || '').trim().split(/\n\s*\n/).map((block) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
    let head = ''
    if (lines.length > 1 && lines[0].length < 40 && !/[.!?:]$/.test(lines[0])) head = `<h2>${esc(lines.shift())}</h2>`
    const bullets = lines.filter((l) => /^[•\-–] /.test(l))
    if (bullets.length === lines.length) return `${head}<ul>${lines.map((l) => `<li>${esc(l.replace(/^[•\-–] /, ''))}</li>`).join('')}</ul>`
    return `${head}${lines.map((l) => (/^[•\-–] /.test(l) ? `<ul><li>${esc(l.slice(2))}</li></ul>` : `<p>${esc(l)}</p>`)).join('')}`
  }).join('\n')
}
const facts = (rows) => {
  const r = rows.filter(([, v]) => v)
  return r.length ? `<dl>${r.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>` : ''
}
const link = (href, text) => `<a href="${esc(abs(href))}">${esc(text)}</a>`
const list = (items) => (items.length ? `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>` : '')
const placeLine = (l) => `${link(`/explore/${l.id}`, l.name)}${[l.subcategory, l.area, stateName(stateOf(l))].filter(Boolean).length ? `: ${esc([l.subcategory, l.area !== l.name ? l.area : null, stateName(stateOf(l))].filter(Boolean).join(', '))}` : ''}`
const eventLine = (e) => `${link(`/pass/${e.slug}`, e.title)}: ${esc([fmtDate(e.start_date), e.venue_name].filter(Boolean).join(', '))}`
const breadcrumb = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(path) })) })

const NAV = [['/', 'Wanda'], ['/explore', 'Places to visit in Nigeria'], ['/getaways', 'Getaways and festivals'], ['/pass', 'Events'], ['/experiences', 'Experiences'], ['/movies', 'Nollywood movies'], ['/magazine', 'Magazine'], ['/guide', 'Guides'], ['/sports', 'Nigerian football'], ['/market', 'Nigerian-made shops']]

// the same on every page, so made once
const HEADER = `<header><nav>${NAV.map(([h, t]) => link(h, t)).join(' · ')}</nav></header>`
const FOOTER = `<footer>
<p>Wanda (VisitNaija) is the free app for things to do across Nigeria: places to visit in every state, festivals and getaways, events and tickets, Nollywood films, Nigerian-made shops, services and games. Made in Lagos by WhiteArts Technologies and Services Limited. ${link('/about', 'About Wanda')}.</p>
<p>Magazine: ${STORIES.map((x) => link(`/things-to-do/${x.slug}`, x.title)).join(' · ')}</p>
<p>Guides: ${GUIDES.map((g) => link(`/guide/${g.slug}`, g.title)).join(' · ')}</p>
<p>By state: ${STATES.map((s) => link(`/explore?state=${encodeURIComponent(s.id.toLowerCase())}`, s.id === 'FCT' ? 'Abuja (FCT)' : s.label)).join(' · ')}</p>
</footer>`

function page({ path, title, description, body, jsonLd = [], image }) {
  const url = `${SITE}${path === '/' ? '' : path}`
  return `<!DOCTYPE html>
<html lang="en-NG"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:site_name" content="Wanda"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(url)}">${image ? `<meta property="og:image" content="${esc(abs(image))}">` : ''}
${[].concat(jsonLd).filter(Boolean).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head><body>
${HEADER}
<main>
${body}
</main>
${FOOTER}
</body></html>`
}

// ── data ──
const PLACE_COLS = 'id,name,category,subcategory,area,state,address,lat,lng,description,photos,website,phone,hours,price_min'
// scholarships, fellowships and training: programmes, not events (same words as src/lib/events.js LEARNING)
const LEARN = /bootcamp|graduate|trainee|scholarship|internship|fellowship|masterclass|course|academy|bursary/
const isLearn = (e) => LEARN.test(String(e?.category || '').toLowerCase())
const upcomingEvents = async (limit = 60) => (await rest(`events?select=slug,title,category,start_date,end_date,start_time,venue_name,venue_address,price,is_free,description,image_url,links,curated,organizer_name&status=eq.published&visibility=eq.public&kind=eq.event&or=(end_date.gte.${today()},and(end_date.is.null,start_date.gte.${today()}))&order=start_date&limit=${limit}`)).filter((e) => !isLearn(e))
const allPlaces = () => rest(`cms_listings?select=${PLACE_COLS}&status=eq.published&order=name&limit=2000`)
// enough for a list of places, without every description
const placeNames = () => rest('cms_listings?select=id,name,category,subcategory,area,state,address,photos,tags&status=eq.published&order=name&limit=2000')
const allExperiences = () => rest('experiences?select=slug,title,summary,description,category,area,price,price_note,hours,photos,website,meeting_point,lat,lng&status=eq.published&order=title')
const filmReady = (m) => (m.release_date || m.release_window) && m.poster && (m.trailer_url || m.watch_url)
const allMovies = async () => { const r = await rest('movies?select=*&status=eq.published&order=release_date.desc&limit=300'); return Array.isArray(r) ? r.filter(filmReady) : r }

// ── pages ──
async function home() {
  const [events, places] = await Promise.all([upcomingEvents(20), placeNames()])
  const outside = places.filter((l) => stateOf(l) !== 'Lagos' && arr(l.photos).length).slice(0, 20)
  return {
    title: 'Wanda | VisitNaija: Things to Do in Nigeria, Events, Movies, Getaways & Games',
    description: 'Wanda is the free app for things to do across Nigeria: places to visit in every state, festivals and getaways, events and tickets, Nollywood films, Nigerian-made shops, services and games.',
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Wanda', alternateName: ['VisitNaija', 'Wanda Nigeria', 'Visit Naija'], url: SITE, potentialAction: { '@type': 'SearchAction', target: `${SITE}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
      { '@context': 'https://schema.org', '@type': 'Organization', name: 'Wanda', legalName: 'WhiteArts Technologies and Services Limited', url: SITE, logo: `${SITE}/icon-512.png`, sameAs: ['https://www.instagram.com/wanda_official_ng/', 'https://www.tiktok.com/@wanda_official_ng'] }],
    body: `<h1>Wanda: discover Nigeria</h1>
<p>Wanda (visitnaija.online) helps you find things to do across Nigeria: ${places.length} places to visit in all 36 states and the FCT, events with official ticket links, festivals and getaways, new Nollywood films, Nigerian-made shops and services. It is free, on the web and as an app.</p>
<h2>What’s on</h2>${list(events.map(eventLine))}
<h2>Places to visit outside Lagos</h2>${list(outside.map(placeLine))}
<h2>Guides</h2>${list(GUIDES.map((g) => `${link(`/guide/${g.slug}`, g.title)}: ${esc(g.description)}`))}`,
  }
}

/** /explore?category=food, and in one state: the places and the shops and services listed on Wanda. */
async function category(id, query) {
  const sid = stateInfo(query.get('state'))?.id
  const where = sid ? (sid === 'FCT' ? 'Abuja' : stateInfo(sid).label) : 'Nigeria'
  const seo = categorySeo(id, where)
  if (!seo) return undefined
  const [places, shops] = await Promise.all([placeNames(), sid && sid !== 'Lagos' ? [] : rest('business_listings?select=id,name,category,subcategory,area,trade,listing_type&status=eq.approved&order=name&limit=500')])
  const shown = places.filter((l) => (!sid || stateOf(l) === sid) && inGroup(l, id)), biz = shops.filter((l) => inGroup(l, id))
  if (!shown.length && !biz.length) return undefined
  const at = sid ? `?state=${encodeURIComponent(query.get('state').toLowerCase())}&category=${id}` : `?category=${id}`
  return {
    path: `/explore${at}`,
    title: `${seo.title} | Wanda`,
    description: seo.description,
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: seo.title, numberOfItems: shown.length + biz.length, itemListElement: shown.slice(0, 60).map((l, i) => ({ '@type': 'ListItem', position: i + 1, name: l.name, url: `${SITE}/explore/${l.id}` })) }],
    body: `<h1>${esc(seo.title)}</h1><p>${esc(seo.description)}</p>${list(shown.slice(0, 300).map(placeLine))}
${biz.length ? `<h2>On Wanda</h2>${list(biz.map((b) => `${link(`/business/${b.id}`, b.name)}${b.area ? `: ${esc([b.subcategory || b.trade, b.area].filter(Boolean).join(', '))}` : ''}`))}` : ''}`,
  }
}

async function market() {
  const shops = await rest('business_listings?select=id,name,subcategory,trade,area,description,brand_slug,verified_brand,made_in_nigeria,listing_type&status=eq.approved&order=name&limit=500')
  const line = (b) => `${link(b.verified_brand && b.brand_slug ? `/brand/${b.brand_slug}` : `/business/${b.id}`, b.name)}: ${esc([b.subcategory || b.trade, b.area].filter(Boolean).join(', '))}. ${esc(String(b.description || '').split('\n')[0].slice(0, 160))}`
  const made = shops.filter((b) => b.made_in_nigeria), rest_ = shops.filter((b) => !b.made_in_nigeria)
  return {
    title: 'Made in Nigeria: shop Nigerian brands, makers and services | Wanda',
    description: 'Shop products made in Nigeria and by Nigerians: fashion, leather, food, gadgets, art and more, plus services near you. Message the shop and pay on Wanda.',
    body: `<h1>Market: Nigerian-made shops and services</h1>${made.length ? `<h2>Made in Nigeria</h2>${list(made.map(line))}` : ''}${rest_.length ? `<h2>Shops and services</h2>${list(rest_.map(line))}` : ''}`,
  }
}

async function explore(query) {
  const places = await placeNames()
  const sid = stateInfo(query.get('state'))?.id
  const shown = sid ? places.filter((l) => stateOf(l) === sid) : places
  const where = sid ? stateName(sid) : 'Nigeria'
  const byState = sid ? null : STATES.map((s) => [s, places.filter((l) => stateOf(l) === s.id).length]).filter(([, n]) => n)
  return {
    path: sid ? `/explore?state=${encodeURIComponent(query.get('state').toLowerCase())}` : '/explore',
    title: `Things to Do in ${where}: Places to Visit | Wanda`,
    description: `Places to visit in ${where}: sights, museums, parks, ${sid ? '' : 'waterfalls, beaches, '}hotels, food and more, with what each offers and how to get there.`,
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: `Places to visit in ${where}`, numberOfItems: shown.length, itemListElement: shown.slice(0, 100).map((l, i) => ({ '@type': 'ListItem', position: i + 1, name: l.name, url: `${SITE}/explore/${l.id}` })) }],
    body: `<h1>Things to do in ${esc(where)}</h1>
<p>${shown.length} places to visit in ${esc(where)} on Wanda, each with what it offers, opening times, prices where known and how to get there.</p>
${byState ? `<h2>By state</h2>${list(byState.map(([s, n]) => `${link(`/explore?state=${encodeURIComponent(s.id.toLowerCase())}`, s.id === 'FCT' ? 'Abuja (FCT)' : `${s.label} State`)} (${n})`))}` : ''}
<h2>Places</h2>${list(shown.slice(0, 400).map(placeLine))}`,
  }
}

async function place(id) {
  const l = await one(`cms_listings?select=${PLACE_COLS},tags&id=eq.${encodeURIComponent(id)}&status=eq.published`)
  if (!l) return null
  const st = stateOf(l)
  const nearby = (await rest(`cms_listings?select=id,name,subcategory,area,state,lat,lng&status=eq.published&state=eq.${encodeURIComponent(l.state || 'Lagos')}&id=neq.${encodeURIComponent(id)}&limit=12`))
  const photos = arr(l.photos)
  const type = ['hotel'].includes(l.category) ? 'LodgingBusiness' : ['restaurant'].includes(l.category) ? 'Restaurant' : ['park', 'beach', 'attraction', 'heritage', 'culture'].includes(l.category) ? 'TouristAttraction' : 'Place'
  return {
    title: `${l.name}, ${l.area && l.area !== l.name ? `${l.area}, ` : ''}${stateName(st)}: what to know before you go | Wanda`,
    description: String(l.description || '').split('\n')[0].slice(0, 300),
    image: photos[0],
    jsonLd: [{ '@context': 'https://schema.org', '@type': type, name: l.name, description: String(l.description || '').split('\n\n')[0], url: `${SITE}/explore/${l.id}`, image: photos.slice(0, 5).map(abs),
      address: { '@type': 'PostalAddress', streetAddress: l.address || undefined, addressLocality: l.area || undefined, addressRegion: stateName(st), addressCountry: 'NG' },
      ...(Number(l.lat) ? { geo: { '@type': 'GeoCoordinates', latitude: Number(l.lat), longitude: Number(l.lng) } } : {}), telephone: l.phone || undefined, sameAs: l.website || undefined },
    breadcrumb([['Explore', '/explore'], [stateName(st), `/explore?state=${encodeURIComponent(st.toLowerCase())}`], [l.name, `/explore/${l.id}`]])],
    body: `<h1>${esc(l.name)}</h1>
<p>${esc([l.subcategory, l.area, stateName(st)].filter(Boolean).join(' · '))}</p>
${facts([['Address', esc(l.address)], ['Area', esc(l.area)], ['State', esc(stateName(st))], ['Opening times', esc(l.hours)], ['Prices from', l.price_min ? esc(naira(l.price_min)) : ''], ['Phone', esc(l.phone)], ['Website', l.website ? link(l.website, l.website.replace(/^https?:\/\//, '')) : ''], ['Map', Number(l.lat) ? link(`https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`, 'Open in Google Maps') : '']])}
${prose(l.description)}
${nearby.length ? `<h2>More places in ${esc(stateName(st))}</h2>${list(nearby.map(placeLine))}` : ''}`,
  }
}

async function events() {
  const rows = await upcomingEvents(150)
  return {
    title: 'Events in Nigeria: Concerts, Festivals and What’s On | Wanda',
    description: 'Upcoming concerts, festivals, exhibitions and things to do across Nigeria, with dates, venues, prices and official ticket links.',
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Upcoming events in Nigeria', itemListElement: rows.slice(0, 100).map((e, i) => ({ '@type': 'ListItem', position: i + 1, name: e.title, url: `${SITE}/pass/${e.slug}` })) }],
    body: `<h1>Events in Nigeria</h1><p>Concerts, festivals, exhibitions and more, with the organiser’s official ticket link for each.</p>${list(rows.map(eventLine))}`,
  }
}

async function event(slug) {
  const e = await one(`events?select=slug,title,category,start_date,end_date,start_time,end_time,venue_name,venue_address,price,is_free,currency,description,image_url,links,curated,organizer_name,venue_type&slug=eq.${encodeURIComponent(slug)}&status=eq.published&visibility=eq.public`)
  if (!e) return null
  if (isLearn(e)) return undefined
  const over = String(e.end_date || e.start_date || '9999').slice(0, 10) < today()
  const tickets = e.links?.tickets || e.links?.register
  const startIso = `${String(e.start_date).slice(0, 10)}${e.start_time ? `T${String(e.start_time).slice(0, 5)}:00+01:00` : ''}`
  const near = await upcomingEvents(60)
  const series = String(e.title).split(': ')[0]
  const venues = series.length > 11 ? near.filter((x) => x.slug !== e.slug && (x.title === series || x.title.startsWith(`${series}: `))) : []
  const others = near.filter((x) => x.slug !== e.slug && !venues.includes(x)).slice(0, 8)
  return {
    title: `${e.title}: ${fmtDate(e.start_date)}${e.venue_name ? `, ${e.venue_name}` : ''} | Wanda`,
    description: String(e.description || '').split('\n')[0].slice(0, 300),
    image: e.image_url,
    jsonLd: [{ '@context': 'https://schema.org', '@type': /music|concert|festival/i.test(`${e.category} ${e.title}`) ? 'MusicEvent' : /comedy/i.test(e.category || '') ? 'ComedyEvent' : 'Event',
      name: e.title, startDate: startIso, endDate: e.end_date ? String(e.end_date).slice(0, 10) : startIso, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'Place', name: e.venue_name || e.venue_address || 'Lagos', address: { '@type': 'PostalAddress', streetAddress: e.venue_address || undefined, addressCountry: 'NG' } },
      image: e.image_url ? [abs(e.image_url)] : undefined, description: String(e.description || '').split('\n\n')[0], organizer: { '@type': 'Organization', name: e.organizer_name || 'Wanda', url: e.links?.website || undefined },
      performer: /comedy|movie|film/i.test(e.category || '') ? undefined : performerLd(e.description),
      offers: over || /^election$/i.test(e.category || '') ? undefined : { '@type': 'Offer', url: tickets || `${SITE}/pass/${e.slug}`, price: e.is_free ? 0 : (Number(e.price) || undefined), priceCurrency: 'NGN', availability: 'https://schema.org/InStock' } },
    breadcrumb([['Events', '/pass'], [e.title, `/pass/${e.slug}`]])],
    body: `<h1>${esc(e.title)}</h1>
${facts([['When', esc(`${fmtDate(e.start_date)}${e.end_date && String(e.end_date).slice(0, 10) !== String(e.start_date).slice(0, 10) ? ` to ${fmtDate(e.end_date)}` : ''}${e.start_time ? `, from ${e.start_time}` : ''}`)], ['Where', esc([e.venue_name, e.venue_address].filter(Boolean).join(', '))], ['Price', /^election$/i.test(e.category || '') ? '' : e.is_free ? 'Free' : e.price ? `From ${esc(naira(e.price))}` : 'To be announced'], ['Organiser', esc(e.organizer_name)], ['Official tickets', tickets ? link(tickets, tickets.replace(/^https?:\/\//, '')) : '']])}
${prose(e.description)}
${venues.length ? `<h2>Other venues</h2>${list(venues.map(eventLine))}` : ''}
${others.length ? `<h2>More events</h2>${list(others.map(eventLine))}` : ''}`,
  }
}


async function experiences() {
  const rows = await allExperiences()
  return {
    title: 'Experiences in Lagos: Beach Days, Tours, Art, Live Music and Adventures | Wanda',
    description: 'Things to do in Lagos: beach days, boat trips, tours, galleries, live music and nature, with what each costs, when it is open and how to go.',
    body: `<h1>Experiences in Lagos</h1>${list(rows.map((x) => `${link(`/experiences/${x.slug}`, x.title)}: ${esc(x.summary || '')}${x.price_note ? ` Cost: ${esc(x.price_note)}` : ''}`))}`,
  }
}

async function experience(slug) {
  const x = await one(`experiences?select=*&slug=eq.${encodeURIComponent(slug)}&status=eq.published`)
  if (!x) return null
  const photos = arr(x.photos)
  return {
    title: `${x.title}${x.area && !x.title.includes(x.area) ? ` in ${x.area}` : ''}: cost, opening times and how to go | Wanda`,
    description: x.summary || String(x.description || '').split('\n')[0].slice(0, 300),
    image: photos[0],
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'TouristAttraction', name: x.title, description: x.summary || undefined, url: `${SITE}/experiences/${x.slug}`, image: photos.slice(0, 5).map(abs),
      address: { '@type': 'PostalAddress', addressLocality: x.area || undefined, addressRegion: 'Lagos', addressCountry: 'NG' } }, breadcrumb([['Experiences', '/experiences'], [x.title, `/experiences/${x.slug}`]])],
    body: `<h1>${esc(x.title)}</h1>${x.summary ? `<p>${esc(x.summary)}</p>` : ''}
${facts([['Area', esc(x.area)], ['Cost', esc(x.price_note)], ['When', esc(x.hours)], ['Meeting point', esc(x.meeting_point)], ['Phone', esc(x.phone)], ['Website', x.website ? link(x.website, x.website.replace(/^https?:\/\//, '')) : '']])}
${prose(x.description)}
${arr(x.includes).length ? `<h2>Included</h2>${list(arr(x.includes).map(esc))}` : ''}${arr(x.bring).length ? `<h2>What to bring</h2>${list(arr(x.bring).map(esc))}` : ''}`,
  }
}

const castNames = (m) => (Array.isArray(m.cast_list) ? m.cast_list : []).map((c) => (typeof c === 'string' ? c : c?.name)).filter(Boolean)
const movieLine = (m) => `${link(`/movies/${m.slug}`, m.title)}: ${esc([m.release_type === 'streaming' ? `on ${m.platform || 'streaming'}` : 'in cinemas', m.release_date ? fmtDate(m.release_date) : m.release_window].filter(Boolean).join(m.release_date ? ' from ' : ' in '))}`

async function movies() {
  const rows = await allMovies()
  const t = today()
  const now = rows.filter((m) => m.release_date && m.release_date <= t).slice(0, 40)
  const soon = rows.filter((m) => (m.release_date && m.release_date > t) || (!m.release_date && m.release_window)).reverse()
  return {
    title: 'Nollywood Movies: In Cinemas, Coming Soon and Streaming | Wanda',
    description: 'Nigerian films in cinemas and on streaming: release dates, cast, trailers, reviews and where to watch.',
    body: `<h1>Nollywood movies</h1>${soon.length ? `<h2>Coming soon</h2>${list(soon.map(movieLine))}` : ''}<h2>Out now and recent</h2>${list(now.map(movieLine))}`,
  }
}

async function movie(slug) {
  const m = await one(`movies?select=*&slug=eq.${encodeURIComponent(slug)}&status=eq.published`)
  if (!m) return null
  const cast = castNames(m)
  return {
    title: `${m.title} (${String(m.release_date || '').slice(0, 4) || (String(m.release_window || '').match(/20\d\d/) || [])[0] || 'Nollywood'}): cast, release date, trailer and reviews | Wanda`,
    description: (m.synopsis || m.tagline || '').slice(0, 300),
    image: m.poster,
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'Movie', name: m.title, description: m.synopsis || undefined, image: m.poster ? abs(m.poster) : undefined, datePublished: m.release_date || undefined,
      director: arr(m.directors).map((n) => ({ '@type': 'Person', name: typeof n === 'string' ? n : n?.name })), actor: cast.slice(0, 15).map((n) => ({ '@type': 'Person', name: n })), genre: arr(m.genres), countryOfOrigin: { '@type': 'Country', name: 'Nigeria' } },
    breadcrumb([['Movies', '/movies'], [m.title, `/movies/${m.slug}`]])],
    body: `<h1>${esc(m.title)}</h1>${m.tagline ? `<p>${esc(m.tagline)}</p>` : ''}
${facts([['Release', esc(`${m.release_type === 'streaming' ? `On ${m.platform || 'streaming'}` : 'In cinemas'}${m.release_date ? ` from ${fmtDate(m.release_date)}` : m.release_window ? ` ${m.release_window}` : ''}`)], ['Directed by', esc(arr(m.directors).map((n) => (typeof n === 'string' ? n : n?.name)).join(', '))], ['Starring', esc(cast.slice(0, 12).join(', '))], ['Genre', esc(arr(m.genres).join(', '))], ['Running time', m.runtime_min ? `${m.runtime_min} minutes` : ''], ['Rated', esc(m.age_rating)], ['Studio', esc(m.studio)], ['Distributor', esc(m.distributor)], ['Trailer', m.trailer_url ? link(m.trailer_url, 'Watch the trailer') : '']])}
${prose(m.synopsis)}`,
  }
}

async function person(slug) {
  const p = await one(`movie_people?select=*&slug=eq.${encodeURIComponent(slug)}`)
  if (!p) return null
  const films = (await allMovies()).filter((m) => castNames(m).includes(p.name) || arr(m.directors).some((d) => (typeof d === 'string' ? d : d?.name) === p.name))
  return {
    title: `${p.name}: films, roles and where to watch | Wanda`,
    description: `${p.name}${p.about ? `, ${p.about}` : ''}. Films on Wanda: ${films.map((m) => m.title).join(', ')}.`.slice(0, 300),
    image: p.photo,
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'Person', name: p.name, description: p.about || undefined, image: p.photo ? abs(p.photo) : undefined, sameAs: p.wiki_url || undefined }],
    body: `<h1>${esc(p.name)}</h1>${p.about ? `<p>${esc(p.about)}</p>` : ''}<h2>Films</h2>${list(films.map(movieLine))}`,
  }
}

async function getaways() {
  const rows = allGetaways()
  return {
    title: 'Getaways in Nigeria: Festivals, Seasons and Trips to Plan | Wanda',
    description: 'Festivals and trips worth planning in Nigeria, with this year’s dates: Osun-Osogbo, Ojude Oba, Argungu, the Calabar Carnival and more.',
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Getaways in Nigeria', itemListElement: rows.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.title })) }],
    body: `<h1>Getaways in Nigeria</h1><p>Festivals, seasons and trips worth planning, with their dates worked out for this year.</p>${list(rows.map((g) => `<b>${esc(g.title)}</b>${g.where ? ` (${esc(g.where)})` : ''}${g.next ? `: ${esc(rangeLabel(g, g.next))}` : ''}. ${esc(g.note || '')}${(g.places || []).length ? ` ${g.places.map((id) => link(`/explore/${id}`, 'See the place')).join(' ')}` : ''}`))}`,
  }
}

async function magazine() {
  return {
    title: 'Wanda Magazine: Stories on Travel, Culture and Leisure in Nigeria',
    description: 'Stories on travel, culture and leisure in Nigeria: day trips, city walks, waterfalls, festivals, history and how to enjoy your time off.',
    image: STORIES[0].cover,
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Wanda Magazine', itemListElement: STORIES.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.title, url: abs(`/things-to-do/${s.slug}`) })) }],
    body: `<h1>Wanda Magazine</h1><p>Travel, culture and leisure in Nigeria.</p>${list(STORIES.map((s) => `${link(`/things-to-do/${s.slug}`, s.title)}: ${esc(s.dek)}`))}`,
  }
}

async function guidesIndex() {
  return {
    title: 'Guides to Nigeria: Things to Do, Places to Visit, Events and Films | Wanda',
    description: 'Guides to Nigeria built from real places and events: tourist attractions, things to do in Lagos and Abuja, waterfalls, beaches, history, hotels, restaurants, concerts and Nollywood.',
    body: `<h1>Guides to Nigeria</h1>${list(GUIDES.map((g) => `${link(`/guide/${g.slug}`, g.title)}: ${esc(g.description)}`))}`,
  }
}

async function guide(slug) {
  const g = guideBySlug(slug)
  if (!g) return null
  const r = g.range?.() || null
  const need = (k) => g.sections.some((s) => s[k])
  const [places, evs, exps, films] = await Promise.all([need('places') ? allPlaces() : [], need('events') ? upcomingEvents(150) : [], need('experiences') ? allExperiences() : [], need('movies') ? allMovies() : []])
  const withPhotos = places.map((l) => ({ ...l, photos: arr(l.photos) })).sort((a, b) => b.photos.length - a.photos.length)
  const inRange = (e) => !r || (new Date(e.start_date) < r.to && new Date(e.end_date || e.start_date) >= r.from)
  const sections = g.sections.filter((s) => !s.matches).map((s) => {
    const items = s.places ? withPhotos.filter(s.places).slice(0, s.limit || 24) : s.events ? evs.filter(inRange).filter(s.events) : s.movies ? films.filter((m) => s.movies(m, r)) : exps.filter(s.experiences).slice(0, s.limit || 40)
    const line = s.places ? placeLine : s.events ? eventLine : s.movies ? movieLine : (x) => `${link(`/experiences/${x.slug}`, x.title)}: ${esc(x.summary || '')}`
    return { s, items, html: items.length ? `<h2>${esc(s.title)}</h2>${list(items.map(line))}` : '' }
  })
  const all = sections.flatMap((x) => x.items)
  const faq = (g.faq || []).map(({ q, a }) => ({ q, a: typeof a === 'function' ? a(all) : a })).filter((f) => f.a && !/include \.$|: \.$/.test(f.a))
  return {
    title: `${g.seoTitle} | Wanda`,
    description: g.description,
    jsonLd: [breadcrumb([['Guides', '/guide'], [g.title, `/guide/${g.slug}`]]), ...(faq.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : [])],
    body: `<h1>${esc(g.title)}</h1><p>${esc(g.intro)}</p>
${sections.map((x) => x.html).join('\n')}
${g.tips?.length ? `<h2>Good to know</h2>${list(g.tips.map(esc))}` : ''}
${faq.length ? `<h2>Questions people ask</h2>${faq.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}` : ''}`,
  }
}

/** A Things to do story: the same words as the app, without photos credits or sources. */
async function story(slug) {
  const s = storyBySlug(slug)
  if (!s) return null
  const body = s.body.map((b) => b.h ? `<h2>${esc(b.h)}</h2>` : b.p ? `<p>${esc(b.p)}</p>`
    : b.img ? `<figure><img src="${esc(abs(b.img))}" alt="${esc(b.alt)}">${b.cap ? `<figcaption>${esc(b.cap)}</figcaption>` : ''}</figure>`
      : b.place ? `<p>${link(`/explore/${b.place}`, b.name)}: ${esc(b.meta)}</p>`
        : b.event ? `<p>${link(`/pass/${b.event}`, b.name)}: ${esc(b.meta)}</p>`
        : b.post ? `<blockquote><p>${esc(b.text)}</p><p>${esc(b.name)} (@${esc(b.handle)}) on X, ${esc(b.date)}</p></blockquote>`
        : b.voice ? `<blockquote><p>${esc(b.voice)}</p><p>${esc(b.who)}${b.role ? `, ${esc(b.role)}` : ''}</p></blockquote>`
        : b.plan ? `<h2>Plan it</h2>${facts(b.plan.map(([k, v]) => [k, esc(v)]))}` : '').join('\n')
  return {
    title: `${s.seo} | Wanda`,
    description: s.description,
    image: s.cover,
    jsonLd: [breadcrumb([['Magazine', '/magazine'], [s.title, `/things-to-do/${s.slug}`]]),
      { '@context': 'https://schema.org', '@type': 'Article', headline: s.title, description: s.description, image: [abs(s.cover)], datePublished: s.updated, dateModified: s.updated, author: { '@type': 'Organization', name: 'Wanda', url: SITE } }],
    body: `<article><p>${esc(s.kicker)}</p><h1>${esc(s.title)}</h1><p>${esc(s.dek)}</p>${body}</article>
<h2>More to read</h2>${list(STORIES.filter((x) => x.slug !== s.slug).map((x) => link(`/things-to-do/${x.slug}`, x.title)))}`,
  }
}

async function shop(path) {
  const m = path.match(/^\/business\/([a-f0-9-]{36})$/i) || path.match(/^\/brand\/([a-z0-9-]+)$/i)
  if (!m) return null
  const b = await one(`business_listings?select=id,name,category,subcategory,area,address,description,website,instagram,hours,logo_url,photos,trade,brand_slug,verified_brand,made_in_nigeria&status=eq.approved&${path.startsWith('/brand') ? `brand_slug=eq.${encodeURIComponent(m[1])}` : `id=eq.${m[1]}`}`)
  if (!b) return null
  return {
    title: `${b.name}${b.area ? `, ${b.area}` : ''} | Wanda`,
    description: String(b.description || `${b.subcategory || b.trade || b.category || 'Business'}${b.area ? ` in ${b.area}` : ''}. Message and pay on Wanda.`).slice(0, 300),
    image: b.logo_url || arr(b.photos)[0],
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'LocalBusiness', name: b.name, description: b.description || undefined, url: `${SITE}${path}`, image: b.logo_url ? abs(b.logo_url) : undefined, address: { '@type': 'PostalAddress', streetAddress: b.address || undefined, addressLocality: b.area || undefined, addressCountry: 'NG' } }],
    body: `<h1>${esc(b.name)}</h1><p>${esc([b.subcategory || b.trade || b.category, b.area, b.made_in_nigeria ? 'Made in Nigeria' : null].filter(Boolean).join(' · '))}</p>
${facts([['Address', esc(b.address)], ['Opening times', esc(b.hours)], ['Website', b.website ? link(b.website, b.website.replace(/^https?:\/\//, '')) : ''], ['Instagram', b.instagram ? esc(`@${String(b.instagram).replace(/^@/, '')}`) : '']])}
${prose(b.description)}<p>Message ${esc(b.name)} and pay securely on Wanda.</p>`,
  }
}

// ── football ──
const teamLine = (t) => link(`/sports/team/${t.slug}`, t.name)
const FIXTURE_COLS = 'id,home,away,kickoff,venue,home_score,away_score'
const matchLine = (f, teams) => `${link(`/sports/match/${f.id}`, `${teams[f.home]?.name || f.home} v ${teams[f.away]?.name || f.away}`)}: ${esc([fmtDate(f.kickoff), f.home_score === null ? LAGOS_TIME.format(new Date(f.kickoff)) : `${f.home_score}-${f.away_score}`, f.venue].filter(Boolean).join(', '))}`
const allTeams = async () => Object.fromEntries((await rest('sport_teams?select=slug,name,city,stadium,nickname,founded,story,logo&limit=200')).map((t) => [t.slug, t]))

async function match(id) {
  const [f, teams] = await Promise.all([one(`sport_fixtures?select=${FIXTURE_COLS},season&id=eq.${encodeURIComponent(id)}`), allTeams()])
  if (!f) return null
  const h = teams[f.home], a = teams[f.away]
  const name = `${h?.name || f.home} v ${a?.name || f.away}`
  const played = f.home_score !== null
  const more = await rest(`sport_fixtures?select=${FIXTURE_COLS}&or=(home.in.(${f.home},${f.away}),away.in.(${f.home},${f.away}))&id=neq.${encodeURIComponent(id)}&kickoff=gte.${today()}&order=kickoff&limit=8`)
  const when = `${fmtDate(f.kickoff)}, ${LAGOS_TIME.format(new Date(f.kickoff))}`
  return {
    title: `${name}: ${played ? 'result' : when} (NPFL) | Wanda`,
    description: `${name} in the Nigeria Premier Football League${f.venue ? ` at ${f.venue}` : ''}. ${played ? `Full time: ${f.home_score}-${f.away_score}.` : `Kick-off ${when} Nigerian time.`}`,
    image: h?.logo,
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'SportsEvent', name, startDate: f.kickoff, sport: 'Football', eventStatus: 'https://schema.org/EventScheduled', url: `${SITE}/sports/match/${f.id}`,
      location: { '@type': 'Place', name: f.venue || h?.stadium || h?.city || 'Nigeria', address: { '@type': 'PostalAddress', addressLocality: h?.city || undefined, addressCountry: 'NG' } },
      homeTeam: { '@type': 'SportsTeam', name: h?.name || f.home }, awayTeam: { '@type': 'SportsTeam', name: a?.name || f.away } },
    breadcrumb([['Nigerian football', '/sports'], [name, `/sports/match/${f.id}`]])],
    body: `<h1>${esc(name)}</h1>
${facts([['Competition', esc(`Nigeria Premier Football League ${f.season || ''}`.trim())], [played ? 'Played' : 'Kick-off', esc(when)], ['Ground', esc(f.venue)], ['Score', played ? esc(`${f.home_score}-${f.away_score}`) : '']])}
${[h, a].filter((t) => t?.story).map((t) => `<h2>${teamLine(t)}</h2><p>${esc(t.story)}</p>`).join('')}
${more.length ? `<h2>Next matches</h2>${list(more.map((x) => matchLine(x, teams)))}` : ''}`,
  }
}

async function team(slug) {
  const teams = await allTeams()
  const t = teams[slug]
  if (!t) return null
  const next = await rest(`sport_fixtures?select=${FIXTURE_COLS}&or=(home.eq.${slug},away.eq.${slug})&kickoff=gte.${today()}&order=kickoff&limit=12`)
  return {
    title: `${t.name}${t.nickname ? `, ${t.nickname}` : ''}: story, home ground and next matches | Wanda`,
    description: String(t.story || `${t.name}, ${t.city}. Next matches with kick-off times.`).slice(0, 160),
    image: t.logo,
    jsonLd: [breadcrumb([['Nigerian football', '/sports'], [t.name, `/sports/team/${slug}`]])],
    body: `<h1>${esc(t.name)}</h1>${facts([['Nickname', esc(t.nickname)], ['City', esc(t.city)], ['Home ground', esc(t.stadium)], ['Founded', esc(t.founded)]])}
${t.story ? `<p>${esc(t.story)}</p>` : ''}${next.length ? `<h2>Next matches</h2>${list(next.map((f) => matchLine(f, teams)))}` : ''}`,
  }
}

async function sports() {
  const [teams, next, last] = await Promise.all([allTeams(), rest(`sport_fixtures?select=${FIXTURE_COLS}&kickoff=gte.${today()}&order=kickoff&limit=40`), rest(`sport_fixtures?select=${FIXTURE_COLS}&home_score=not.is.null&order=kickoff.desc&limit=20`)])
  return {
    title: 'Nigerian Football: NPFL Fixtures, Results and Table | Wanda',
    description: 'NPFL fixtures with kick-off times in Lagos, results and the table, plus every club’s story and home ground.',
    body: `<h1>Nigerian football</h1><h2>Next matches</h2>${list(next.map((f) => matchLine(f, teams)))}<h2>Results</h2>${list(last.map((f) => matchLine(f, teams)))}<h2>Clubs</h2>${list(Object.values(teams).map(teamLine))}`,
  }
}

// addresses that are screens in the app, not a place, event or film
const SCREEN = /^\/(explore\/(map|new)|pass\/(create|calendar)|experiences\/new|movies\/people)$/

/** The page's words, null when that place, event or film doesn't exist, undefined when this file doesn't cover the address. */
async function route(path, query) {
  if (SCREEN.test(path)) return undefined
  if (path === '/') return home()
  if (path === '/explore') return query.get('tab') ? undefined : query.get('category') ? category(query.get('category'), query) : explore(query)
  if (path === '/market') return query.get('tab') ? undefined : market()
  let m
  if ((m = path.match(/^\/explore\/([a-z0-9_-]+)$/i))) return place(m[1])
  if (path === '/pass') return events()
  if ((m = path.match(/^\/pass\/([a-zA-Z0-9_-]+)$/))) return event(m[1])
  if (path === '/experiences') return experiences()
  if ((m = path.match(/^\/experiences\/([a-z0-9-]{3,80})$/))) return experience(m[1])
  if (path === '/movies') return movies()
  if ((m = path.match(/^\/movies\/people\/([a-z0-9-]{2,80})$/))) return person(m[1])
  if ((m = path.match(/^\/movies\/([a-z0-9-]{2,80})$/))) return movie(m[1])
  if (path === '/getaways') return getaways()
  if (path === '/magazine') return magazine()
  if ((m = path.match(/^\/things-to-do\/([a-z0-9-]{3,80})$/))) return story(m[1])
  if (path === '/guide') return guidesIndex()
  if ((m = path.match(/^\/guide\/([a-z0-9-]{3,80})$/))) return guide(m[1])
  if (/^\/(business\/[a-f0-9-]{36}|brand\/[a-z0-9-]+)$/i.test(path)) return shop(path)
  if (path === '/sports') return sports()
  if ((m = path.match(/^\/sports\/match\/([a-z0-9-]{3,120})$/))) return match(m[1])
  if ((m = path.match(/^\/sports\/team\/([a-z0-9-]{2,80})$/))) return team(m[1])
  return undefined
}

/** For cloudflare/search.js: the same page in pieces, to go inside the app. */
export async function readParts(path, query) {
  const out = await route(path, query)
  if (!out) return out
  const p = out.path || path
  const html = page({ path: p, ...out })
  return {
    title: esc(out.title), description: esc(out.description), url: esc(`${SITE}${p === '/' ? '' : p}`), image: out.image ? esc(abs(out.image)) : null,
    ld: html.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g) || [],
    body: html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>')),
  }
}

export async function readHandler(req, res) {
  const [rawPath, rawQuery = ''] = String(req.query.path || '/').split('?')
  const clean = /^\/[A-Za-z0-9\-._~%/]*$/.test(rawPath) && !rawPath.includes('//') ? rawPath : '/'
  const path = clean.replace(/\/+$/, '') || '/'
  let out
  try { out = await route(path, new URLSearchParams(rawQuery)) } catch (e) { console.error('read', path, e?.message); res.status(503).send('Try again'); return }
  if (!out) { res.status(404).send('Not found'); return }
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=900, s-maxage=900, stale-while-revalidate=86400')
  res.status(200).send(page({ path: out.path || path, ...out }))
}
