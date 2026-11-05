// A shop's "We're on Wanda" card: their header photo, logo, name, a line about them, a QR code
// to their shop page and the link. 1080×1350, made for WhatsApp status and Instagram.
import { drawQR } from './qr.js'
import { img, isImageUrl } from './imageOptimizer.js'

const load = (src) => new Promise((resolve, reject) => {
  const i = new Image()
  i.crossOrigin = 'anonymous'
  i.onload = () => resolve(i)
  i.onerror = reject
  i.src = src
})
const round = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r) }
const font = (w, px) => `${w} ${px}px "Public Sans", Arial, sans-serif`

/** Lines of `text` that fit `width`, at most `max` lines (the last one ends with … when cut). */
function wrap(ctx, text, width, max) {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ')
  const lines = []
  let line = ''
  for (const w of words) {
    const t = line ? `${line} ${w}` : w
    if (ctx.measureText(t).width <= width) { line = t; continue }
    if (line) lines.push(line)
    line = w
    if (lines.length === max) break
  }
  if (lines.length < max && line) lines.push(line)
  if (lines.length === max && words.join(' ').length > lines.join(' ').length) {
    let last = lines[max - 1]
    while (ctx.measureText(last + '…').width > width && last.length) last = last.slice(0, -1)
    lines[max - 1] = last.replace(/[\s,.;:]+$/, '') + '…'
  }
  return lines
}

/** Draw an image to cover a box (like object-fit: cover). */
function cover(ctx, im, x, y, w, h) {
  const s = Math.max(w / im.width, h / im.height)
  const dw = im.width * s, dh = im.height * s
  ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
}

export const shopUrl = (l) => (l.verified_brand && l.brand_slug ? `https://visitnaija.online/brand/${l.brand_slug}` : `https://visitnaija.online/business/${l.id}`)

/** A 1080×1350 PNG blob of the shop's card. */
export async function shopCard(listing, { photos = [], verified = false } = {}) {
  const c = document.createElement('canvas')
  c.width = 1080; c.height = 1350
  const ctx = c.getContext('2d')
  try { await document.fonts?.load(font(800, 70)) } catch { /* default font */ }
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 1080, 1350)

  // header photo, fading into the card
  const head = photos.find(isImageUrl) || (isImageUrl(listing.cover_url) ? listing.cover_url : null)
  ctx.fillStyle = '#F5C518'; ctx.fillRect(0, 0, 1080, 640)
  if (head) { try { const im = await load(img(head, 1080)); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 1080, 640); ctx.clip(); cover(ctx, im, 0, 0, 1080, 640); ctx.restore() } catch { /* gold header */ } }
  const g = ctx.createLinearGradient(0, 380, 0, 640)
  g.addColorStop(0, 'rgba(15,20,25,0)'); g.addColorStop(1, 'rgba(15,20,25,0.55)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 640)

  // Wanda logo and the "We're on Wanda" tag
  try { ctx.drawImage(await load('/wanda-logo.png?v=2'), 48, 44, 104, 104) } catch { /* no logo */ }
  ctx.font = font(800, 34)
  const tag = 'We’re on Wanda'
  const tw = ctx.measureText(tag).width + 56
  round(ctx, 1080 - 48 - tw, 64, tw, 64, 32); ctx.fillStyle = '#F5C518'; ctx.fill()
  ctx.fillStyle = '#0F1419'; ctx.fillText(tag, 1080 - 48 - tw + 28, 108)

  // the shop's logo, overlapping the photo
  ctx.save(); ctx.beginPath(); ctx.arc(150, 640, 96, 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.restore()
  ctx.save(); ctx.beginPath(); ctx.arc(150, 640, 86, 0, Math.PI * 2); ctx.clip()
  let drewLogo = false
  if (isImageUrl(listing.logo_url)) { try { cover(ctx, await load(img(listing.logo_url, 400)), 64, 554, 172, 172); drewLogo = true } catch { /* initial */ } }
  if (!drewLogo) {
    ctx.fillStyle = '#F5C518'; ctx.fillRect(64, 554, 172, 172)
    ctx.fillStyle = '#0F1419'; ctx.font = font(800, 90); ctx.textAlign = 'center'
    ctx.fillText((listing.name || '?').trim().charAt(0).toUpperCase(), 150, 672); ctx.textAlign = 'left'
  }
  ctx.restore()

  // name, what it is and where, and a line about it
  ctx.fillStyle = '#0F1419'; ctx.font = font(800, 68)
  const nameLines = wrap(ctx, listing.name, 920, 2)
  let y = 812
  nameLines.forEach((l) => { ctx.fillText(l, 64, y); y += 76 })
  if (verified) {
    const last = nameLines[nameLines.length - 1] || ''
    const x = 64 + ctx.measureText(last).width + 18, cy = y - 76 - 24
    ctx.beginPath(); ctx.arc(x + 20, cy, 22, 0, Math.PI * 2); ctx.fillStyle = '#D9A400'; ctx.fill()
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath(); ctx.moveTo(x + 10, cy); ctx.lineTo(x + 17, cy + 8); ctx.lineTo(x + 31, cy - 8); ctx.stroke()
  }
  const meta = [listing.subcategory || listing.category, listing.area || listing.trade].filter(Boolean).map((s) => String(s).replace(/^\w/, (m) => m.toUpperCase())).join(' · ')
  if (meta) { ctx.fillStyle = '#6B7280'; ctx.font = font(600, 34); ctx.fillText(meta.slice(0, 60), 64, y - 14); y += 44 }
  const about = String(listing.description || '').split(/\n/)[0]
  if (about) { ctx.fillStyle = '#374151'; ctx.font = font(500, 32); wrap(ctx, about, 780, 2).forEach((l) => { ctx.fillText(l, 64, y + 6); y += 44 }) }

  // the bottom panel: find us, the QR code and the link
  ctx.fillStyle = '#0F1419'; ctx.fillRect(0, 1060, 1080, 290)
  const url = shopUrl(listing)
  round(ctx, 56, 1088, 234, 234, 22); ctx.fillStyle = '#fff'; ctx.fill()
  drawQR(ctx, url, 63, 1095, 220)
  ctx.fillStyle = '#F5C518'; ctx.font = font(800, 56); ctx.fillText('Find us on Wanda', 330, 1160)
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = font(500, 30)
  ctx.fillText('Scan the code, or search our name', 330, 1210)
  ctx.fillStyle = '#FFFFFF'; ctx.font = font(700, 38); ctx.fillText('visitnaija.online', 330, 1272)
  // Ajala waves from the corner
  try { const d = await load('/brand/ajala-wave.png?v=2'); ctx.drawImage(d, 868, 878, 190, 190 * (d.height / d.width)) } catch { /* no Dafe */ }

  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'))
}
