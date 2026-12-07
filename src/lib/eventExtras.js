// Event links and sponsors: helpers shared by the editor and the event page.

/** A link a person can open, from what the organiser typed. */
export function linkHref(k, v) {
  const s = String(v || '').trim()
  if (!s) return null
  if (/^https?:\/\//i.test(s)) return s
  const handle = s.replace(/^@/, '').replace(/^(www\.)?(instagram|x|twitter|tiktok|facebook)\.com\//i, '')
  if (k === 'website') return `https://${s}`
  if (k === 'instagram') return `https://instagram.com/${handle}`
  if (k === 'x') return `https://x.com/${handle}`
  if (k === 'tiktok') return `https://www.tiktok.com/@${handle.replace(/^@/, '')}`
  if (k === 'facebook') return `https://facebook.com/${handle}`
  if (k === 'whatsapp') { let d = s.replace(/\D/g, ''); if (d.startsWith('0')) d = '234' + d.slice(1); return d ? `https://wa.me/${d}` : null }
  return null
}

const LINK_NAMES = [['website', 'Website'], ['instagram', 'Instagram'], ['x', 'X (Twitter)'], ['tiktok', 'TikTok'], ['facebook', 'Facebook'], ['whatsapp', 'WhatsApp']]

/** The website and socials that can actually be opened (tickets and registration pages aren't among them).
 *  Events made on Wanda show socials only: no website, so buying stays on Wanda. Events Wanda listed keep theirs. */
export const eventLinkItems = (links, { website = false } = {}) => LINK_NAMES.filter(([k]) => website || k !== 'website').map(([k, label]) => ({ k, label, href: linkHref(k, links?.[k]) })).filter((x) => x.href)

/** Sponsors ready to save: named or with a logo. */
export const cleanSponsors = (list) => (list || []).filter((s) => (s.name || '').trim() || s.logo).map((s) => ({ name: (s.name || '').trim(), logo: s.logo || null }))
