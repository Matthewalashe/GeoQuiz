const SITE = 'https://visitnaija.online'
/** A full address on Wanda for a path (or an outside address as it is). */
export const absoluteUrl = (u) => (!u ? undefined : /^https?:\/\//.test(u) ? u : `${SITE}${u.startsWith('/') ? '' : '/'}${u}`)
const abs = absoluteUrl

/** schema.org ItemList of pages: items are { url, name, image? } (url may be a path on Wanda). */
export function itemList(name, items, max = 30) {
  const list = (items || []).filter((x) => x?.url && x?.name).slice(0, max)
  if (!list.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: list.length,
    itemListElement: list.map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(x.url), name: x.name, ...(x.image ? { image: abs(x.image) } : {}) })),
  }
}


/** schema.org SportsEvent for one league match (f: a fixture; teams: by slug). */
export function matchLd(f, teams, league) {
  if (!f?.id || !f.kickoff) return null
  const side = (slug) => ({ '@type': 'SportsTeam', name: teams?.[slug]?.name || slug, url: `${SITE}/sports/team/${slug}`, sport: 'Football' })
  const played = f.home_score !== null && f.home_score !== undefined
  const name = `${teams?.[f.home]?.name || f.home} v ${teams?.[f.away]?.name || f.away}`
  return {
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    name,
    sport: 'Football',
    url: `${SITE}/sports/match/${f.id}`,
    startDate: f.kickoff,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    homeTeam: side(f.home),
    awayTeam: side(f.away),
    competitor: [side(f.home), side(f.away)],
    ...(f.venue ? { location: { '@type': 'Place', name: f.venue, address: { '@type': 'PostalAddress', addressCountry: 'NG' } } } : {}),
    ...(league?.name ? { superEvent: { '@type': 'SportsEvent', name: `${league.name} ${league.season || ''}`.trim(), url: `${SITE}/sports` } } : {}),
    ...(played ? { description: `Full time: ${f.home_score}-${f.away_score}.` } : {}),
  }
}
