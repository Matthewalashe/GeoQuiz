/**
 * Renders a collectible postcard as a downloadable image: the photo, a Wanda World stamp,
 * the title and caption, and the photo credit the licence requires.
 */
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Could not load ${src}`))
    img.src = src
  })
}

function wrapLines(g, text, maxW) {
  const words = text.split(/\s+/), lines = []
  let line = ''
  for (const w of words) {
    const t = line ? `${line} ${w}` : w
    if (g.measureText(t).width > maxW && line) { lines.push(line); line = w } else line = t
  }
  if (line) lines.push(line)
  return lines
}

// Commons photos carry their licence; others (venue, press or Maps photos) just name the photographer
export const creditLine = (credit) => credit ? (/wikimedia\.org/.test(credit.source || '') ? `Photo: ${credit.author} · ${credit.license || 'see source'} · Wikimedia Commons` : `Photo: ${credit.author}`) : ''

export async function composePostcard(card, { collectedOn } = {}) {
  const W = 1600, H = 1120, pad = 56
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')
  // card stock
  g.fillStyle = '#fbf6ec'; g.fillRect(0, 0, W, H)
  const img = await loadImage(card.image)
  // photo, cover-fitted
  const pw = W - pad * 2, ph = 760
  const s = Math.max(pw / img.width, ph / img.height)
  g.save()
  g.beginPath(); g.roundRect(pad, pad, pw, ph, 18); g.clip()
  g.drawImage(img, pad + (pw - img.width * s) / 2, pad + (ph - img.height * s) / 2, img.width * s, img.height * s)
  g.restore()
  // stamp
  const sx = W - pad - 220, sy = pad + 26
  g.save()
  g.translate(sx + 90, sy + 105); g.rotate(0.06); g.translate(-(sx + 90), -(sy + 105))
  g.fillStyle = '#fbf6ec'
  for (let i = 0; i <= 12; i++) for (const [x, y] of [[sx + i * 15, sy], [sx + i * 15, sy + 210], [sx, sy + i * 17.5], [sx + 180, sy + i * 17.5]]) { g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill() }
  g.fillRect(sx, sy, 180, 210)
  g.fillStyle = '#0e7c66'; g.fillRect(sx + 12, sy + 12, 156, 186)
  g.fillStyle = '#f5c518'; g.font = '800 64px system-ui, sans-serif'; g.textAlign = 'center'
  g.fillText('₦', sx + 90, sy + 100)
  g.fillStyle = '#ffffff'; g.font = '800 22px system-ui, sans-serif'
  g.fillText('WANDA', sx + 90, sy + 140); g.fillText('WORLD', sx + 90, sy + 166)
  g.font = '600 15px system-ui, sans-serif'; g.fillText('LAGOS · NIGERIA', sx + 90, sy + 188)
  g.restore()
  // text
  g.textAlign = 'left'
  g.fillStyle = '#0f1419'
  g.font = '800 54px Georgia, "Times New Roman", serif'
  g.fillText(card.title, pad, pad + ph + 78)
  g.fillStyle = '#3a4048'
  g.font = '400 30px Georgia, "Times New Roman", serif'
  wrapLines(g, card.caption, W - pad * 2 - 380).slice(0, 2).forEach((l, i) => g.fillText(l, pad, pad + ph + 128 + i * 40))
  // greeting line
  g.fillStyle = '#c8312b'
  g.font = 'italic 700 34px Georgia, serif'
  g.textAlign = 'right'
  g.fillText('Greetings from Lagos!', W - pad, pad + ph + 78)
  g.fillStyle = '#6b7280'; g.font = '500 20px system-ui, sans-serif'
  if (collectedOn) g.fillText(`Collected ${collectedOn} · wanda`, W - pad, pad + ph + 118)
  // credit (required by the photo licences)
  g.textAlign = 'left'
  g.fillStyle = '#6b7280'; g.font = '500 19px system-ui, sans-serif'
  g.fillText(creditLine(card.credit), pad, H - 30)
  return new Promise((resolve) => c.toBlob(resolve, 'image/jpeg', 0.9))
}

/** Save the postcard to the device (or share it, where the browser supports sharing files). */
export async function downloadPostcard(card, opts) {
  const blob = await composePostcard(card, opts)
  const name = `wanda-postcard-${card.id}.jpg`
  const file = typeof File !== 'undefined' ? new File([blob], name, { type: 'image/jpeg' }) : null
  if (opts?.share && file && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: card.title, text: `${card.title}: collected in Wanda World` }); return 'shared' } catch { /* cancelled → fall through to download */ }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  return 'downloaded'
}
