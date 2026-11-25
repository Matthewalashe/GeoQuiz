// The "We're linking up" picture: the group's faces over the event, for WhatsApp status and Instagram.
// Same look as the "I'm going" picture (eventDp.js): dark, gold rings, white type.
import { faceColour, faceInk } from './faceColour.js'
import { whenLabel } from './linkups.js'

const SIZE = 1080
const loadImage = (src) => new Promise((resolve, reject) => {
  const i = new Image()
  i.crossOrigin = 'anonymous'
  i.onload = () => resolve(i)
  i.onerror = reject
  i.src = src
})
const tryImage = (src) => (src ? loadImage(src).catch(() => null) : Promise.resolve(null))
const font = (weight, px) => `${weight} ${px}px "Public Sans", Arial, sans-serif`

function cover(ctx, im, x, y, w, h) {
  const s = Math.max(w / im.width, h / im.height)
  const sw = w / s, sh = h / s
  ctx.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h)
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

/** l: the link-up (from get_linkup); myPhoto: an object URL to use for the viewer's own circle. */
export async function drawLinkupDp(canvas, l, me, myPhoto, url) {
  const ctx = canvas.getContext('2d')
  canvas.width = SIZE; canvas.height = SIZE

  // the event's picture, dimmed, as the background
  ctx.fillStyle = '#0f1419'
  ctx.fillRect(0, 0, SIZE, SIZE)
  const bg = await tryImage(l.target?.image)
  if (bg) {
    ctx.save(); ctx.filter = 'blur(6px) brightness(0.45)'; cover(ctx, bg, -20, -20, SIZE + 40, SIZE + 40); ctx.restore()
  }
  const g = ctx.createLinearGradient(0, 0, 0, SIZE)
  g.addColorStop(0, 'rgba(15,20,25,0.35)'); g.addColorStop(0.55, 'rgba(15,20,25,0.55)'); g.addColorStop(1, 'rgba(15,20,25,0.95)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, SIZE, SIZE)

  // up to five faces in a row, overlapping, each in a gold ring
  const people = l.members.slice(0, 5)
  const r = people.length <= 2 ? 130 : people.length === 3 ? 115 : 100
  const step = r * 1.55
  const startX = 540 - ((people.length - 1) * step) / 2
  const pics = await Promise.all(people.map((m) => (m.id === me && myPhoto ? tryImage(myPhoto) : tryImage(m.avatar))))
  people.forEach((m, i) => {
    const cx = startX + i * step, cy = 330
    ctx.save()
    ctx.beginPath(); ctx.arc(cx, cy, r + 12, 0, Math.PI * 2); ctx.fillStyle = '#F5C518'; ctx.fill()
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip()
    if (pics[i]) cover(ctx, pics[i], cx - r, cy - r, r * 2, r * 2)
    else {
      ctx.fillStyle = faceColour(m.name); ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
      ctx.fillStyle = faceInk(m.name); ctx.font = font(800, r * 0.9); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText((m.name || '?').charAt(0).toUpperCase(), cx, cy + r * 0.05)
    }
    ctx.restore()
  })
  if (l.members.length > 5) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffffff'; ctx.font = font(700, 40)
    ctx.fillText(`+${l.members.length - 5} more`, 540, 330 + r + 70)
  }

  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#F5C518'
  ctx.font = font(700, 44)
  ctx.fillText('We’re linking up for', 540, 640, 960)
  ctx.fillStyle = '#ffffff'
  ctx.font = font(800, 72)
  const title = lines(ctx, l.target?.title || l.title, 960, 2)
  title.forEach((t, i) => ctx.fillText(t, 540, 726 + i * 82))
  let y = 726 + title.length * 82
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  ctx.font = font(500, 38)
  const when = whenLabel(l.meet_at || l.target?.when)
  if (when) { ctx.fillText(when, 540, y, 960); y += 50 }
  if (l.meet_point) ctx.fillText(`Meet: ${l.meet_point}`, 540, y, 960)
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.font = font(500, 32)
  ctx.fillText(`Join us: ${url.replace(/^https?:\/\//, '')}`, 540, 1030, 960)
}
