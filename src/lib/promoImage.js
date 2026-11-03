// A promo card people can post on their status: their code, a QR code and the link.
import { drawQR } from './qr.js'

const load = (src) => new Promise((resolve, reject) => {
  const i = new Image()
  i.onload = () => resolve(i)
  i.onerror = reject
  i.src = src
})

/** A 1080×1350 PNG blob of the promo card. */
export async function promoImage({ code, link, name }) {
  const c = document.createElement('canvas')
  c.width = 1080; c.height = 1350
  const ctx = c.getContext('2d')
  const font = (w, px) => `${w} ${px}px "Public Sans", Arial, sans-serif`
  ctx.fillStyle = '#11161A'
  ctx.fillRect(0, 0, 1080, 1350)
  ctx.fillStyle = '#F5C518'
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1080, 0); ctx.lineTo(1080, 330); ctx.lineTo(0, 470); ctx.closePath(); ctx.fill()
  try { const logo = await load('/wanda-logo.png'); ctx.drawImage(logo, 72, 60, 96, 96 * (logo.height / logo.width)) } catch { /* no logo */ }
  ctx.fillStyle = '#11161A'
  ctx.font = font(900, 92)
  ctx.fillText('Join me', 72, 270)
  ctx.fillText('on Wanda', 72, 365)
  ctx.fillStyle = '#C9CDC8'
  ctx.font = font(600, 40)
  ctx.fillText(name ? `${name}’s code` : 'Use my code', 72, 590)
  ctx.fillStyle = '#F5C518'
  ctx.font = font(900, code.length > 9 ? 120 : 150)
  ctx.fillText(code, 72, 740)
  ctx.fillStyle = '#FAF8F1'
  ctx.font = font(500, 38)
  ;['Discover places, events, Nigerian-made', 'brands and games, all in one app.'].forEach((l, i) => ctx.fillText(l, 72, 850 + i * 52))
  drawQR(ctx, link, 72, 1000, 280)
  ctx.fillStyle = '#FAF8F1'
  ctx.font = font(800, 44)
  ctx.fillText('Scan or visit', 400, 1110)
  ctx.fillStyle = '#F5C518'
  ctx.font = font(800, 40)
  ctx.fillText(link.replace('https://', ''), 400, 1170)
  return new Promise((r) => c.toBlob(r, 'image/png'))
}
