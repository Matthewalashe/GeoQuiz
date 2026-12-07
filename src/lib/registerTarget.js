/** Which provider a registration or ticket link is, and how (or whether) Wanda can show it inside the app. */
export function registerTarget(url) {
  let u
  try { u = new URL(url) } catch { return null }
  const host = u.hostname.replace(/^www\./, '')
  const eb = /(^|\.)eventbrite\.[a-z.]+$/.test(host) && (u.pathname.match(/-(\d{9,})\/?$/) || u.pathname.match(/\/e\/(\d{9,})/))
  if (eb) return { provider: 'Eventbrite', kind: 'eventbrite', eventId: eb[1], url }
  if (host === 'docs.google.com' && u.pathname.startsWith('/forms/')) {
    const embed = new URL(url); embed.searchParams.set('embedded', 'true')
    return { provider: 'Google Forms', kind: 'frame', src: embed.toString(), url }
  }
  if (host === 'forms.gle') return { provider: 'Google Forms', kind: 'frame', src: url, url }
  if (host === 'tally.so') {
    const id = u.pathname.match(/\/(?:r|embed)\/([\w-]+)/)?.[1]
    if (id) return { provider: 'Tally', kind: 'frame', src: `https://tally.so/embed/${id}?alignLeft=1&hideTitle=1&transparentBackground=1&dynamicHeight=1`, url }
  }
  if (/(^|\.)typeform\.com$/.test(host) && u.pathname.includes('/to/')) return { provider: 'Typeform', kind: 'frame', src: url, url }
  return { provider: host, kind: 'away', url }
}
