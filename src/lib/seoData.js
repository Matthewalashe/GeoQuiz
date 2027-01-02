// Structured data (schema.org JSON-LD) for shop, place and event pages, so search engines show
// names, addresses, dates, prices and photos in results ("rich results"), and a page title and
// description written the way people search ("Dupsil Catering, caterer in Magboro").
import { stateOf, addressState } from './states.js'
import { performerLd } from './performers.js'

const SITE = 'https://visitnaija.online'
const abs = (u) => (!u ? undefined : /^https?:/.test(u) ? u : `${SITE}${u.startsWith('/') ? '' : '/'}${u}`)
const clip = (s, n = 155) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).replace(/[\s,.;:]+\S*$/, '')}…` : t }
const cap = (s) => String(s || '').replace(/^\w/, (m) => m.toUpperCase())
const geo = (l) => (Number.isFinite(+l.lat) && +l.lat ? { '@type': 'GeoCoordinates', latitude: +l.lat, longitude: +l.lng } : undefined)
// the place's own state (Oyo, Abuja (FCT), Taraba…), not always Lagos
const address = (l) => ({ '@type': 'PostalAddress', ...(l.address ? { streetAddress: l.address } : {}), addressLocality: l.area || addressState(l), addressRegion: stateOf(l) === 'FCT' ? 'Federal Capital Territory' : stateOf(l), addressCountry: 'NG' })
const whereIn = (l) => (l.area ? ` in ${l.area}, ${addressState(l)}` : ` in ${addressState(l)}`)
const breadcrumb = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${path}` })) })

/** A shop or business on Wanda. */
export function shopSeo(l, photos = []) {
  const kind = cap(l.subcategory || l.trade || l.category || 'Business')
  const where = whereIn(l)
  const url = l.verified_brand && l.brand_slug ? `${SITE}/brand/${l.brand_slug}` : `${SITE}/business/${l.id}`
  const images = [...photos, l.logo_url].filter(Boolean).map(abs).slice(0, 6)
  return {
    title: `${l.name}: ${kind}${where}`,
    description: clip(l.description ? `${l.description}` : `${l.name} is a ${kind.toLowerCase()}${where}. See what they offer, message them and pay on Wanda.`),
    image: images[0],
    jsonLd: [{
      '@context': 'https://schema.org', '@type': l.listing_type === 'handyman' ? 'HomeAndConstructionBusiness' : 'LocalBusiness',
      name: l.name, url, description: clip(l.description, 300) || undefined, image: images.length ? images : undefined, logo: abs(l.logo_url),
      telephone: l.phone || undefined, address: address(l), geo: geo(l), areaServed: addressState(l),
      sameAs: [l.website, l.instagram && `https://instagram.com/${String(l.instagram).replace(/^@/, '')}`].filter(Boolean),
    }, breadcrumb([['Wanda', '/'], ['Explore', '/explore'], [l.name, url.replace(SITE, '')]])],
  }
}

/** A place to visit (a researched or imported listing). */
export function placeSeo(l, photos = []) {
  const kind = cap(l.subcategory || l.category || 'Place')
  const where = whereIn(l)
  const images = photos.map(abs).filter(Boolean).slice(0, 6)
  const type = /cinema/i.test(kind) ? 'MovieTheater' : /spa/i.test(kind) ? 'DaySpa' : /comedy/i.test(kind) ? 'ComedyClub' : /hotel/i.test(l.category) ? 'Hotel' : /restaurant/i.test(l.category) ? 'Restaurant'
    : /museum/i.test(kind) ? 'Museum' : /park|beach|attraction|museum|gallery|culture|heritage|art|waterfall|reserve|farm/i.test(`${l.category} ${kind}`) ? 'TouristAttraction' : 'LocalBusiness'
  return {
    title: `${l.name}: ${kind}${where}`,
    description: clip(l.description || `${l.name}, ${kind.toLowerCase()}${where}. What it offers, prices, opening hours and directions on Wanda.`),
    image: images[0],
    jsonLd: [{
      '@context': 'https://schema.org', '@type': type, name: l.name, url: `${SITE}/explore/${l.id}`,
      description: clip(l.description, 300) || undefined, image: images.length ? images : undefined, address: address(l), geo: geo(l),
      telephone: l.phone || undefined, sameAs: [l.website].filter(Boolean), isAccessibleForFree: l.price_min === 0 ? true : undefined,
    }, breadcrumb([['Wanda', '/'], ['Explore', '/explore'], [l.name, `/explore/${l.id}`]])],
  }
}

/** An event, film showing or festival. */
export function eventSeo(e, { start, end, organizer } = {}) {
  const online = e.venue_type === 'virtual'
  const when = start ? start.toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' }) : ''
  const where = online ? (e.venue_name || 'Online') : [e.venue_name, e.venue_address].filter(Boolean).join(', ')
  return {
    title: `${e.title}${when ? `, ${when}` : ''}${where && !online && e.venue_name ? ` at ${e.venue_name}` : ''}`,
    description: clip(`${[when, where].filter(Boolean).join(' · ')}. ${e.description || ''}${/^election$/i.test(e.category || '') ? '' : ' RSVP and get your pass on Wanda.'}`),
    image: abs(e.image_url),
    type: 'article',
    jsonLd: [{
      '@context': 'https://schema.org', '@type': /movie|film/i.test(e.category || '') ? 'ScreeningEvent' : /music|festival|concert/i.test(e.category || '') ? 'MusicEvent' : /comedy/i.test(e.category || '') ? 'ComedyEvent' : 'Event',
      name: e.title, url: `${SITE}/pass/${e.slug}`, description: clip(e.description, 300) || undefined, image: e.image_url ? [abs(e.image_url)] : undefined,
      startDate: start ? start.toISOString() : e.start_date, endDate: end ? end.toISOString() : (e.end_date || (start ? start.toISOString() : e.start_date)),
      eventStatus: e.status === 'cancelled' ? 'https://schema.org/EventCancelled' : 'https://schema.org/EventScheduled',
      eventAttendanceMode: online ? 'https://schema.org/OnlineEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode',
      location: online ? { '@type': 'VirtualLocation', url: e.meeting_link || `${SITE}/pass/${e.slug}` } : { '@type': 'Place', name: e.venue_name || e.venue_address || 'Lagos', address: { '@type': 'PostalAddress', streetAddress: e.venue_address || undefined, addressLocality: 'Lagos', addressCountry: 'NG' } },
      organizer: { '@type': 'Organization', name: (e.curated ? e.organizer_name : organizer || e.organizer_name) || 'Wanda', url: e.curated ? (e.links?.website || undefined) : SITE },
      performer: /comedy|movie|film/i.test(e.category || '') ? undefined : performerLd(e.description),
      offers: /^election$/i.test(e.category || '') ? undefined : { '@type': 'Offer', url: `${SITE}/pass/${e.slug}`, price: e.is_free ? 0 : (Number(e.price) || undefined), priceCurrency: e.currency || 'NGN', availability: 'https://schema.org/InStock' },
    }, breadcrumb([['Wanda', '/'], ['Events', '/pass'], [e.title, `/pass/${e.slug}`]])],
  }
}
