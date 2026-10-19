// Access card (pass) designs an organiser can pick, or their own artwork with the QR placed on it.
// events.pass_style: { mode: 'theme', theme } | { mode: 'custom', image, qr: { x, y, s } }
// (x, y: the QR's centre as a fraction of the artwork; s: its width as a fraction of the artwork)

export const PASS_THEMES = [
  { id: 'wanda', label: 'Wanda', note: 'Tinted by your poster', bg: '#0f1419', ink: '#ffffff', sub: 'rgba(255,255,255,0.55)', accent: '#F5C518', glow: true },
  { id: 'gold', label: 'Gold', note: 'Bright and bold', bg: '#F5C518', ink: '#0f1419', sub: 'rgba(15,20,25,0.6)', accent: '#0f1419' },
  { id: 'midnight', label: 'Midnight', note: 'Deep blue, ice accents', bg: '#0b1530', ink: '#ffffff', sub: 'rgba(255,255,255,0.55)', accent: '#7dd3fc' },
  { id: 'sunset', label: 'Sunset', note: 'Warm gradient', bg: 'linear-gradient(150deg, #ff6a3d, #ffb347 70%, #ffd56b)', flat: '#ff8a4c', ink: '#2b1300', sub: 'rgba(43,19,0,0.6)', accent: '#2b1300' },
  { id: 'emerald', label: 'Emerald', note: 'Green and gold, very Naija', bg: '#064e3b', ink: '#ffffff', sub: 'rgba(255,255,255,0.6)', accent: '#fbbf24' },
  { id: 'paper', label: 'Paper', note: 'Light and classic', bg: '#faf7f0', ink: '#111111', sub: 'rgba(17,17,17,0.55)', accent: '#c2410c' },
]

export const themeOf = (style) => PASS_THEMES.find((t) => t.id === style?.theme) || PASS_THEMES[0]
export const isCustomPass = (style) => style?.mode === 'custom' && !!style?.image

/** A style with sensible defaults (QR bottom-right on custom artwork). */
export function normalizePassStyle(style) {
  if (isCustomPass(style)) {
    const q = style.qr || {}
    const clamp = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d)
    return { mode: 'custom', image: style.image, w: style.w || null, h: style.h || null, qr: { x: clamp(q.x, 0.05, 0.95, 0.78), y: clamp(q.y, 0.05, 0.95, 0.74), s: clamp(q.s, 0.12, 0.5, 0.26) } }
  }
  return { mode: 'theme', theme: themeOf(style).id }
}

/** CSS custom properties for a themed ticket. */
export function themeVars(style) {
  const t = themeOf(style)
  return { '--tk-bg': t.bg, '--tk-ink': t.ink, '--tk-sub': t.sub, '--tk-accent': t.accent }
}
