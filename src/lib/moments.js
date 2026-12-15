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

// Plain and editorial: flat charcoal, a clean crop, a small gold label, left-aligned type. No glows, blurs or fades.
const X = 80 // the left margin everything lines up on

function label(ctx, text, y) {
  ctx.textAlign = 'left'; ctx.fillStyle = GOLD; ctx.font = font(700, 30)
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px'
  ctx.fillText(text, X, y)
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
}
function footer(ctx, link) {
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(X, H - 150, W - X * 2, 2)
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = font(800, 38)
  ctx.fillText('Wanda', X, H - 80)
  ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = font(500, 28)
  ctx.fillText(new URL(link).host, W - X, H - 82, 600)
}
const KIND = { pass: 'GOT MY PASS', going: 'I’M GOING', interested: 'ON MY LIST' }

async function drawEvent(ctx, m) {
  const e = m.event
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H)
  const art = e.image_url ? await loadImage(img(e.image_url, 1080)).catch(() => null) : null
  const when = whenText(e, true)
  const place = e.venue_type === 'virtual' ? 'Online' : e.venue_name?.split(',')[0]
  let y
  if (art) {
    // the poster, cropped clean across the top
    const artH = 720
    cover(ctx, art, 0, 0, W, artH)
    y = artH + 100
  } else y = 200
  label(ctx, KIND[m.kind], y)
  const size = art ? 68 : 96, lh = art ? 80 : 108
  ctx.fillStyle = '#fff'; ctx.font = font(800, size)
  const t = lines(ctx, e.title, W - X * 2, art ? 2 : 4)
  y += art ? 92 : 124
  t.forEach((l, i) => ctx.fillText(l, X, y + i * lh))
  y += (t.length - 1) * lh + (art ? 84 : 110)
  ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.font = font(500, art ? 34 : 40)
  if (when) { ctx.fillText(when, X, y, W - X * 2); y += art ? 48 : 56 }
  if (place) ctx.fillText(place, X, y, W - X * 2)
  footer(ctx, momentLink(m))
}

function drawQuiz(ctx, m) {
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H)
  const pct = Math.round((m.score / m.maxScore) * 100)
  label(ctx, String(m.label).toUpperCase(), 200)
  ctx.textAlign = 'left'; ctx.fillStyle = GOLD; ctx.font = font(900, 320)
  ctx.fillText(`${pct}%`, X - 12, 500, W - X * 2)
  ctx.fillStyle = '#fff'; ctx.font = font(700, 52)
  ctx.fillText(m.total ? `${m.correct} of ${m.total} right` : `${m.score.toLocaleString('en-NG')} points`, X, 600)
  ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.font = font(500, 44)
  ctx.fillText('How well do you know Naija?', X, 800, W - X * 2)
  ctx.fillStyle = '#fff'; ctx.font = font(800, 76)
  ctx.fillText('Can you beat me?', X, 890, W - X * 2)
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
