// A promo card people can post on their status: a lifestyle photo, their code, a QR code and the link.
import { drawQR } from './qr.js'

const load = (src) => new Promise((resolve, reject) => {
  const i = new Image()
  i.onload = () => resolve(i)
  i.onerror = reject
  i.src = src
})
const round = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r) }

/** A 1080×1350 PNG blob of the promo card. */
export async function promoImage({ code, link, name }) {
  const c = document.createElement('canvas')
  c.width = 1080; c.height = 1350
  const ctx = c.getContext('2d')
  const font = (w, px) => `${w} ${px}px "Public Sans", Arial, sans-serif`
  ctx.fillStyle = '#11161A'
  ctx.fillRect(0, 0, 1080, 1350)
  // photo across the top, fading into the card
  try {
    const p = await load('/wanda-model-photo.png')
    const s = Math.max(1080 / p.width, 860 / p.height)
    ctx.drawImage(p, (1080 - p.width * s) / 2, -40, p.width * s, p.height * s)
  } catch { /* no photo: plain background */ }
  const g = ctx.createLinearGradient(0, 360, 0, 860)
  g.addColorStop(0, 'rgba(17,22,26,0)'); g.addColorStop(1, 'rgba(17,22,26,1)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 870)
  ctx.fillStyle = '#11161A'; ctx.fillRect(0, 860, 1080, 490)
  try { const logo = await load('/wanda-logo.png?v=2'); round(ctx, 56, 52, 132, 132, 28); ctx.fillStyle = '#F5C518'; ctx.fill(); ctx.drawImage(logo, 70, 62, 104, 104 * (logo.height / logo.width)) } catch { /* no logo */ }
  ctx.fillStyle = '#FAF8F1'
  ctx.font = font(800, 84)
  ctx.fillText('Join me on Wanda', 64, 700)
  ctx.fillStyle = 'rgba(250,248,241,0.8)'
  ctx.font = font(500, 36)
  ctx.fillText('Places, events, Nigerian-made brands and games', 64, 760)
  // the code ticket
  round(ctx, 56, 830, 968, 250, 32); ctx.fillStyle = '#F5C518'; ctx.fill()
  ctx.fillStyle = '#11161A'
  ctx.font = font(600, 34)
  ctx.fillText(name ? `${name}’s promo code` : 'Use my promo code', 100, 900)
  ctx.font = font(800, code.length > 9 ? 104 : 130)
  ctx.fillText(code, 96, 1030)
  drawQR(ctx, link, 790, 860, 190)
  // footer
  ctx.fillStyle = '#FAF8F1'
  ctx.font = font(700, 40)
  ctx.fillText('Sign up free with my code', 64, 1170)
  ctx.fillStyle = '#F5C518'
  ctx.font = font(600, 38)
  ctx.fillText(link.replace('https://', ''), 64, 1230)
  ctx.fillStyle = 'rgba(250,248,241,0.6)'
  ctx.font = font(500, 28)
  ctx.fillText('Lagos has more to offer. Find it on Wanda.', 64, 1290)
  return new Promise((r) => c.toBlob(r, 'image/png'))
}
