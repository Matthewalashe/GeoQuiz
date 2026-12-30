/**
 * The acts on an event, read from the "Line-up" parts of its description ("Line-up\n• Name" or "Line-up: A, B and C";
 * the heading can name a stage, "Line-up at Ikorodu Town Hall"). Search engines get them as the event's performers.
 */
export function performersOf(description) {
  const names = []
  for (const block of String(description || '').split(/\n\s*\n/)) {
    const m = /^line-?up\b([^\n:]*)[:\n]([\s\S]+)$/i.exec(block.trim())
    if (!m) continue
    for (const line of m[2].split('\n')) {
      if (/^•/.test(line)) names.push(line.replace(/^•\s*/, '').split(/,| \(/)[0])
      else if (!/^[\w ]{3,20}:|^hosted by|^dress/i.test(line)) names.push(...line.split(/\.\s/)[0].split(/,\s*|\s+and\s+/))
    }
  }
  return [...new Set(names.map((n) => n.replace(/\.$/, '').trim()).filter((n) => n.length > 1 && n.length < 45 && !/^more\b|to be announced/i.test(n)))].slice(0, 40)
}
export const performerLd = (description) => { const p = performersOf(description); return p.length ? p.map((name) => ({ '@type': 'MusicGroup', name })) : undefined }
