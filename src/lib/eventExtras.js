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

/** Sponsors ready to save: named or with a logo. */
export const cleanSponsors = (list) => (list || []).filter((s) => (s.name || '').trim() || s.logo).map((s) => ({ name: (s.name || '').trim(), link: (s.link || '').trim() || null, logo: s.logo || null }))
