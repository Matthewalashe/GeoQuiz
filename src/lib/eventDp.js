// The "I'm going" picture for Premium events, drawn on a canvas.
import { eventWindow, shortLink } from './events.js'

const SIZE = 1080
const loadImage = (src) => new Promise((resolve, reject) => {
  const i = new Image()
  i.crossOrigin = 'anonymous'
  i.onload = () => resolve(i)
  i.onerror = reject
  i.src = src
})
const font = (weight, px) => `${weight} ${px}px "Public Sans", Arial, sans-serif`

function cover(ctx, im, x, y, w, h) {
  const s = Math.max(w / im.width, h / im.height)
  const sw = w / s, sh = h / s
  ctx.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h)
}
function circle(ctx, im, cx, cy, r) {
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip()
  cover(ctx, im, cx - r, cy - r, r * 2, r * 2)
  ctx.restore()
}
function lines(ctx, text, width, max) {
  const out = []
  let cur = ''
  for (const word of String(text).split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word
    if (ctx.measureText(next).width > width && cur) { out.push(cur); cur = word } else cur = next
  }
  if (cur) out.push(cur)
  if (out.length > max) { out.length = max; out[max - 1] = `${out[max - 1].replace(/\s+\S*$/, '')}…` }
  return out
}

/** Draws the picture. The organiser's artwork if they uploaded one, otherwise the standard design. */
export async function drawDp(canvas, event, photoUrl, name) {
  const ctx = canvas.getContext('2d')
  canvas.width = SIZE; canvas.height = SIZE
  const photo = photoUrl ? await loadImage(photoUrl) : null
  const style = event.dp_style

  if (style?.image) {
    const art = await loadImage(style.image)
    cover(ctx, art, 0, 0, SIZE, SIZE)
    const cx = style.x * SIZE, cy = style.y * SIZE, r = style.r * SIZE
    if (photo) circle(ctx, photo, cx, cy, r)
    else { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill() }
    return
  }

  const { start } = eventWindow(event)
  ctx.fillStyle = '#0f1419'
  ctx.fillRect(0, 0, SIZE, SIZE)
  const cx = 540, cy = 300, r = 200
  ctx.strokeStyle = '#F5C518'; ctx.lineWidth = 8
  if (photo) circle(ctx, photo, cx, cy, r)
  else { ctx.fillStyle = '#272c31'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill() }
  ctx.beginPath(); ctx.arc(cx, cy, r + 10, 0, Math.PI * 2); ctx.stroke()

  ctx.textAlign = 'center'
  ctx.fillStyle = '#F5C518'
  ctx.font = font(600, 46)
  ctx.fillText(name ? `${name} is going to` : 'I’m going to', 540, 590, 960)
  ctx.fillStyle = '#ffffff'
  ctx.font = font(800, 76)
  const title = lines(ctx, event.title, 960, 2)
  title.forEach((l, i) => ctx.fillText(l, 540, 680 + i * 86))
  let y = 680 + title.length * 86
  ctx.fillStyle = 'rgba(255,255,255,0.78)'
  ctx.font = font(500, 38)
  if (start) { ctx.fillText(start.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long' }), 540, y, 960); y += 52 }
  const place = event.venue_type === 'virtual' ? 'Online' : event.venue_name?.split(',')[0]
  if (place) ctx.fillText(place, 540, y, 960)
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.font = font(500, 32)
  ctx.fillText(shortLink(event).replace('https://', ''), 540, 1030, 960)
}
