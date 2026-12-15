// Share moments: when someone does something worth telling friends (going to an event, getting a pass,
// a good quiz score), Wanda offers a ready picture and a starter post. LinkedIn-style, Wanda-styled.
// The picture never carries a pass's QR code: a shared code would let anyone in.
import { eventWindow, shortLink } from './events.js'
import { img } from './imageOptimizer.js'

const W = 1080, H = 1350
const GOLD = '#F5C518', INK = '#0f1419'
const SEEN = 'wanda:moments'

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

/* ─── when to show ─── */

function seen() { try { return JSON.parse(localStorage.getItem(SEEN) || '{}') } catch { return {} } }
function mark(key, value) {
  try {
    const s = seen()
    s[key] = value
    // keep the list small
    const keys = Object.keys(s)
    if (keys.length > 300) keys.slice(0, keys.length - 300).forEach((k) => delete s[k])
    localStorage.setItem(SEEN, JSON.stringify(s))
  } catch { /* private mode: show anyway */ }
}
const RANK = { interested: 1, going: 2, pass: 2 }
const today = () => new Date().toISOString().slice(0, 10)

/** Is this moment new? An event shows once per step up (interested, then going); a game once a day. */
function fresh(m) {
  const s = seen()
  if (m.type === 'event') return (s[`event:${m.event.slug}`] || 0) < RANK[m.kind]
  if (m.type === 'quiz') return s[`quiz:${m.game}`] !== today()
  return true
}
function remember(m) {
  if (m.type === 'event') mark(`event:${m.event.slug}`, RANK[m.kind])
  if (m.type === 'quiz') mark(`quiz:${m.game}`, today())
}

/**
 * Offer the share sheet for a moment, after `delay` ms (let the screen's own success show first).
 * Event: { type: 'event', kind: 'interested' | 'going' | 'pass', event }
 * Quiz:  { type: 'quiz', game, label, score, maxScore, correct, total, url }
 */
export function celebrate(moment, delay = 900, { cancelOnTap = false } = {}) {
  if (typeof window === 'undefined' || !moment || !fresh(moment) || over(moment)) return
  // moved on (another page, or "Play again") before it was due: don't interrupt
  const path = window.location.pathname
  let tapped = false
  const tap = () => { tapped = true }
  if (cancelOnTap) window.addEventListener('click', tap, { capture: true, once: true })
  setTimeout(() => {
    window.removeEventListener('click', tap, { capture: true })
    if (tapped || window.location.pathname !== path || !fresh(moment)) return
    openMoment(moment)
  }, delay)
}

/** An event that has finished isn't news any more. */
function over(m) {
  if (m.type !== 'event') return false
  const { end } = eventWindow(m.event)
  return !!end && end < new Date()
}

/** Open the share sheet now, whether or not it has shown before (a Share button). */
export function openMoment(moment) {
  remember(moment)
  // kept until the sheet takes it: on a slow connection the sheet may still be loading
  pending = { moment, at: Date.now() }
  window.dispatchEvent(new CustomEvent('wanda:moment', { detail: moment }))
}

let pending = null
/** The sheet calls this when it opens a moment, or on mount to pick up one it missed (if recent). */
export function takePending() {
  const p = pending
  pending = null
  return p && Date.now() - p.at < 15000 ? p.moment : null
}

/** A good quiz result is worth sharing: 60% and up. */
export function celebrateGame({ game, label, score, maxScore, correct, total, url }) {
  if (!maxScore || score / maxScore < 0.6) return
  celebrate({ type: 'quiz', game, label, score, maxScore, correct, total, url }, 2600, { cancelOnTap: true })
}

/* ─── words ─── */

const CITIES = ['Lagos', 'Abuja', 'Port Harcourt', 'Uyo', 'Ibadan', 'Enugu', 'Calabar', 'Kano', 'Kaduna', 'Benin City', 'Abeokuta', 'Owerri', 'Asaba', 'Jos', 'Ilorin', 'Warri']
// "Music festival" -> #MusicFestival
const tag = (s) => `#${String(s).split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('')}`
const titleOf = (e) => String(e.title || '').trim().replace(/[.!?]+$/, '')
const sameDay = (a, b) => a && b && a.toDateString() === b.toDateString()

/** When it's on: one day ("Friday, 18 December"), or a run ("30 November to 1 January"). */
export function whenText(e, withYear = false) {
  const { start, end } = eventWindow(e)
  if (!start) return ''
  const yr = withYear ? { year: 'numeric' } : {}
  if (e.end_date && end && !sameDay(start, end)) {
    const crossYear = start.getFullYear() !== end.getFullYear()
    if (!crossYear && start.getMonth() === end.getMonth()) return `${start.getDate()} to ${end.toLocaleDateString('en-NG', { day: 'numeric', month: 'long', ...yr })}`
    const a = start.toLocaleDateString('en-NG', { day: 'numeric', month: 'long', ...(withYear && crossYear ? yr : {}) })
    return `${a} to ${end.toLocaleDateString('en-NG', { day: 'numeric', month: 'long', ...yr })}`
  }
  return start.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', ...yr })
}
function cityOf(event) {
  if (event.venue_type === 'virtual') return null
  const where = `${event.venue_name || ''} ${event.venue_address || ''}`
  return CITIES.find((c) => where.includes(c)) || null
}
const GAME_ROUTE = { map_quiz: '/game', trivia: '/trivia', pinpoint: '/pindrop', postcards: '/postcards' }

export function momentLink(m) {
  if (m.type === 'event') return shortLink(m.event)
  return m.url || `${window.location.origin}${GAME_ROUTE[m.game] || '/play'}`
}

/** The starter post: short, in the person's voice, with a few hashtags. */
export function draftFor(m) {
  if (m.type === 'event') {
    const e = m.event
    const when = whenText(e)
    const place = e.venue_type === 'virtual' ? 'online' : e.venue_name?.split(',')[0]
    const lead = m.kind === 'pass' ? `Got my pass for ${titleOf(e)}! 🎟️`
      : m.kind === 'going' ? `I’m going to ${titleOf(e)}!`
        : `Can’t wait for ${titleOf(e)}.`
    const detail = [when, place].filter(Boolean).join(', ')
    const city = cityOf(e)
    const tags = ['#Wanda', city && tag(city), e.category && tag(e.category)].filter(Boolean)
    return `${lead}${detail ? ` ${detail}.` : ''} Who’s coming with me?\n\n${[...new Set(tags)].join(' ')}`
  }
  const pct = Math.round((m.score / m.maxScore) * 100)
  const got = m.total ? `${m.correct}/${m.total}` : `${pct}%`
  const brag = pct === 100 ? 'A perfect score' : pct >= 80 ? 'Not bad at all' : 'Getting there'
  return `${brag}: ${got} on ${m.label}. How well do you know Naija? Can you beat me?\n\n#Wanda #${String(m.label).replace(/[^A-Za-z0-9]/g, '')} #Naija`
}

/* ─── the picture ─── */

function badge(ctx, text, x, y) {
  ctx.font = font(800, 30)
  const w = ctx.measureText(text).width + 56
  ctx.fillStyle = GOLD
  ctx.beginPath(); ctx.roundRect(x, y, w, 64, 32); ctx.fill()
  ctx.fillStyle = INK; ctx.textAlign = 'left'
  ctx.fillText(text, x + 28, y + 43)
}
function footer(ctx, link) {
  ctx.textAlign = 'left'
  ctx.fillStyle = GOLD; ctx.font = font(900, 40)
  ctx.fillText('Wanda', 72, H - 72)
  ctx.textAlign = 'right'
  ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = font(500, 28)
  ctx.fillText(new URL(link).host, W - 72, H - 76, 640)
}

async function drawEvent(ctx, m) {
  const e = m.event
  const artH = 760
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H)
  const art = e.image_url ? await loadImage(img(e.image_url, 1080)).catch(() => null) : null
  if (art) {
    // blurred poster tints the page, the sharp poster sits on top
    if ('filter' in ctx) {
      ctx.save(); ctx.filter = 'blur(70px) saturate(1.4)'; cover(ctx, art, -100, -100, W + 200, H + 200); ctx.restore()
      ctx.fillStyle = 'rgba(15,20,25,0.78)'; ctx.fillRect(0, 0, W, H)
    }
    // the poster melts into the page: no hard edge
    const o = document.createElement('canvas')
    o.width = W; o.height = artH
    const ox = o.getContext('2d')
    cover(ox, art, 0, 0, W, artH)
    ox.globalCompositeOperation = 'destination-in'
    const g = ox.createLinearGradient(0, artH * 0.5, 0, artH)
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)')
    ox.fillStyle = g; ox.fillRect(0, 0, W, artH)
    ctx.drawImage(o, 0, 0)
  }
  const when = whenText(e, true)
  const place = e.venue_type === 'virtual' ? 'Online' : e.venue_name?.split(',')[0]
  // no poster: a soft gold glow and bigger type, the words centred on the card
  const size = art ? 72 : 88, lh = art ? 84 : 100
  ctx.font = font(800, size)
  const t = lines(ctx, e.title, W - 144, art ? 2 : 3)
  let y
  if (art) y = artH - 60
  else {
    const g = ctx.createRadialGradient(W / 2, 520, 40, W / 2, 520, 700)
    g.addColorStop(0, 'rgba(245,197,24,0.18)'); g.addColorStop(1, 'rgba(245,197,24,0)')
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
    const block = 64 + 92 + (t.length - 1) * lh + 100 + (when ? 50 : 0) - (when || place ? 0 : 100)
    y = Math.round((H - 120 - block) / 2)
  }
  badge(ctx, m.kind === 'pass' ? 'GOT MY PASS' : m.kind === 'going' ? 'I’M GOING' : 'ON MY LIST', 72, y)
  y += 64 + (art ? 76 : 92)
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = font(800, size)
  t.forEach((l, i) => ctx.fillText(l, 72, y + i * lh))
  y += (t.length - 1) * lh + 100
  ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.font = font(500, 36)
  if (when) { ctx.fillText(when, 72, y, W - 144); y += 50 }
  if (place) ctx.fillText(place, 72, y, W - 144)
  footer(ctx, momentLink(m))
}

function drawQuiz(ctx, m) {
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H)
  // a soft gold glow behind the score
  const g = ctx.createRadialGradient(W / 2, 560, 40, W / 2, 560, 620)
  g.addColorStop(0, 'rgba(245,197,24,0.22)'); g.addColorStop(1, 'rgba(245,197,24,0)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
  const pct = Math.round((m.score / m.maxScore) * 100)
  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = font(600, 38)
  ctx.fillText(String(m.label).toUpperCase(), W / 2, 260, W - 144)
  ctx.fillStyle = GOLD; ctx.font = font(900, 300)
  ctx.fillText(`${pct}%`, W / 2, 640, W - 120)
  ctx.fillStyle = '#fff'; ctx.font = font(700, 48)
  ctx.fillText(m.total ? `${m.correct} of ${m.total} right` : `${m.score.toLocaleString('en-NG')} points`, W / 2, 740)
  ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.font = font(500, 40)
  ctx.fillText('How well do you know Naija?', W / 2, 900)
  ctx.fillStyle = '#fff'; ctx.font = font(800, 56)
  ctx.fillText('Can you beat me?', W / 2, 980)
  footer(ctx, momentLink(m))
}

/** Draws the moment's picture on a new 1080x1350 canvas (a portrait post, as feeds like it). */
export async function momentImage(m) {
  try { await document.fonts?.load(font(800, 40)) } catch { /* the fallback font is fine */ }
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const ctx = c.getContext('2d')
  if (m.type === 'event') await drawEvent(ctx, m)
  else drawQuiz(ctx, m)
  return c
}

export const momentFile = (canvas, name) => new Promise((resolve) => canvas.toBlob((b) => resolve(b && new File([b], `${name}.jpg`, { type: 'image/jpeg' })), 'image/jpeg', 0.9))
