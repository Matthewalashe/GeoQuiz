// GIFs and stickers for updates, comments and messages, plus photo sizes (so the feed can keep
// space for each picture before it loads, the way X does).

// ── Stickers: Wanda's own pack in /public/stickers (Ajala the explorer and Naija words). The old dafe-* files stay for messages already sent. ──
const S = (id, label, pack) => ({ type: 'sticker', id, label, pack, url: `/stickers/${id}.webp`, w: 320, h: 320 })
export const STICKERS = [
  S('ajala-hello', 'Hello!', 'ajala'), S('ajala-congrats', 'Congrats!', 'ajala'), S('ajala-on-my-way', 'On my way!', 'ajala'),
  S('ajala-lets-go', 'Let’s go!', 'ajala'), S('ajala-chop-time', 'Chop time!', 'ajala'), S('ajala-where-you-dey', 'Where you dey?', 'ajala'),
  S('ajala-busy', 'Busy o!', 'ajala'), S('ajala-hmm', 'Hmm…', 'ajala'), S('ajala-sorry', 'Ah, sorry', 'ajala'), S('ajala-bye', 'Bye bye!', 'ajala'),
  S('oya', 'Oya!', 'naija'), S('no-wahala', 'No wahala', 'naija'), S('e-choke', 'E choke!', 'naija'), S('omo', 'Omo!', 'naija'),
  S('abeg', 'Abeg', 'naija'), S('sharp-sharp', 'Sharp sharp', 'naija'), S('god-when', 'God when?', 'naija'), S('we-move', 'We move!', 'naija'),
  S('na-so', 'Na so!', 'naija'), S('gbam', 'Gbam!', 'naija'), S('ehen', 'Ehen?', 'naija'), S('enjoyment', 'Enjoyment!', 'naija'),
  S('thank-you-sha', 'Thank you sha', 'naija'), S('wetin-dey', 'Wetin dey?', 'naija'), S('japa', 'Japa!', 'naija'), S('sapa', 'Sapa is real', 'naija'),
  S('correct', 'Correct!', 'naija'), S('i-dey-come', 'I dey come', 'naija'),
]

// ── GIFs from Tenor (Google). Needs VITE_TENOR_KEY (free from Google Cloud: enable "Tenor API"). ──
const TENOR_KEY = import.meta.env.VITE_TENOR_KEY || ''
export const gifsAvailable = () => !!TENOR_KEY

/** Search GIFs (or trending when q is empty). [{ type:'gif', url, preview, w, h, label }] */
export async function searchGifs(q = '', { signal, limit = 24 } = {}) {
  if (!TENOR_KEY) return []
  const base = 'https://tenor.googleapis.com/v2/'
  const params = `key=${TENOR_KEY}&client_key=wanda&limit=${limit}&media_filter=gif,tinygif&contentfilter=medium&locale=en_NG&country=NG`
  const url = q.trim() ? `${base}search?q=${encodeURIComponent(q.trim())}&${params}` : `${base}featured?${params}`
  try {
    const r = await fetch(url, { signal })
    if (!r.ok) return []
    const j = await r.json()
    return (j.results || []).map((g) => {
      const full = g.media_formats?.gif, tiny = g.media_formats?.tinygif || full
      if (!full?.url) return null
      return { type: 'gif', url: full.url, preview: tiny.url, w: full.dims?.[0] || 0, h: full.dims?.[1] || 0, label: g.content_description || 'GIF' }
    }).filter(Boolean)
  } catch { return [] }
}

// ── Saving media with a message or comment ──
// Stored in a `media` column ({ type, url, w, h, label }) with a short text ("GIF", "Sticker") as the
// body, so previews and notifications still read well. Before the 18 October update there's no
// column, so the media goes into the text as "GIF: <url>" and is read back from there.
// the words a message's media stands for in chat lists and notifications
const MEDIA_WORDS = { gif: () => 'GIF', sticker: () => 'Sticker', card: (m) => m.label || 'Card', image: () => 'Photo', video: () => 'Video', audio: () => 'Voice note',
  file: (m) => `Document: ${m.name || 'file'}`, form: (m) => `Form: ${m.title || 'Untitled form'}`, form_reply: (m) => `Filled in: ${m.title || 'a form'}`, call: (m) => callWords(m) }
const mins = (s) => (s >= 60 ? `${Math.round(s / 60)} min` : `${Math.max(1, Math.round(s || 0))} sec`)
/** "Voice call · 4 min", "Missed voice call"… `mine` is true for the person who called. */
export function callWords(m, mine = false) {
  if (m?.status === 'ended') return `Voice call · ${mins(m.duration)}`
  if (m?.status === 'declined') return mine ? 'Voice call · declined' : 'Declined voice call'
  if (m?.status === 'busy') return mine ? 'Voice call · busy' : 'Missed voice call'
  return mine ? 'Voice call · no answer' : 'Missed voice call'
}
export const mediaText = (m) => (MEDIA_WORDS[m?.type] || MEDIA_WORDS.sticker)(m)
export const mediaFallbackText = (m) => `${mediaText(m)}: ${m.url}`
const FALLBACK = /(?:^|\n)(GIF|Sticker): (https:\/\/\S+|\/stickers\/[a-z0-9-]+\.webp)$/

/** The GIF or sticker in a message/comment row, or null. */
export function mediaOf(row) {
  if (row?.media?.url || (row?.media?.type && MEDIA_WORDS[row.media.type])) return row.media
  const text = row?.content ?? row?.body
  const m = typeof text === 'string' && text.match(FALLBACK)
  if (!m) return null
  const st = STICKERS.find((s) => s.url === m[2])
  return st || { type: m[1] === 'GIF' ? 'gif' : 'sticker', url: m[2], w: 0, h: 0, label: m[1] }
}
/** The words of a message or comment without the GIF/sticker label (empty when it's only media). */
export function textOf(row) {
  const t = String(row?.content ?? row?.body ?? '')
  if (!mediaOf(row)) return t
  const rest = t.replace(FALLBACK, '').trim()
  return rest === 'GIF' || rest === 'Sticker' || (row?.media && rest === mediaText(row.media)) ? '' : rest
}

/** Width and height of a picture file (for keeping its space in the feed). */
export async function imageSize(file) {
  try {
    const bmp = await createImageBitmap(file)
    const out = { w: bmp.width, h: bmp.height }
    bmp.close?.()
    return out
  } catch {
    return await new Promise((resolve) => {
      const url = URL.createObjectURL(file)
      const im = new Image()
      im.onload = () => { resolve({ w: im.naturalWidth, h: im.naturalHeight }); URL.revokeObjectURL(url) }
      im.onerror = () => { resolve(null); URL.revokeObjectURL(url) }
      im.src = url
    })
  }
}
