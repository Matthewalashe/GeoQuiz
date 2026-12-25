// Event descriptions written for listed events carry a "Tickets" paragraph and phone numbers for tables and enquiries.
// On the page those live elsewhere: prices in the ticket list, numbers in a Reservations card with Call and WhatsApp.

const PHONE = /(?:\+?234|0)[\d\s-]{8,14}\d/g
const TICKETS_HEAD = /^(tickets?( and tables)?|tables?|prices?|entry)\s*$/i

/** "+234 803 245 5100" / "0803 245 5100" → { show, tel, wa } (wa only for mobile numbers), or null. */
function phone(raw) {
  let d = raw.replace(/\D/g, '')
  if (d.startsWith('234')) d = d.slice(3)
  else if (d.startsWith('0')) d = d.slice(1)
  if (d.length !== 10) return null
  const local = `0${d}`
  return {
    show: `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`,
    tel: `tel:+234${d}`,
    wa: /^[789]/.test(d) ? `https://wa.me/234${d}` : null,
  }
}

/** What a number is for, from the words before it: "Table reservations", "Tables from ₦5,000,000", "Enquiries". */
function labelOf(sentence) {
  const before = sentence.split(PHONE)[0].replace(/^[•\-\s]+/, '').replace(/\b(call|on|or|whatsapp( us)?|ring)\b\s*$/i, '').replace(/[:,\s]+$/, '').trim()
  if (!before) return 'Reservations'
  return before.length > 60 ? `${before.slice(0, 57).trim()}…` : before
}

/**
 * Split a description for the page: { about, contacts }.
 * dropTickets: the event has its ticket types listed, so its "Tickets" paragraph goes.
 * Sentences with phone numbers leave the text and become contacts.
 */
export function splitDescription(text, { dropTickets = false } = {}) {
  const contacts = []
  const seen = new Set()
  const blocks = String(text || '').split(/\n\s*\n/).map((block) => {
    const lines = block.split('\n')
    const isTickets = TICKETS_HEAD.test(lines[0].trim())
    const kept = lines.map((line) => {
      // pull each sentence that carries a number out of the line
      // (no lookbehind: iPhones on iOS 15 crash on one, "invalid group specifier name")
      const parts = line.replace(/([.!?])\s+/g, '$1\u0000').split('\u0000')
      const rest = parts.filter((s) => {
        const nums = s.match(PHONE)
        if (!nums) return true
        const label = labelOf(s)
        nums.map(phone).filter(Boolean).forEach((p) => { if (!seen.has(p.tel)) { seen.add(p.tel); contacts.push({ label, ...p }) } })
        return false
      })
      return rest.join(' ').trim()
    }).filter(Boolean)
    if (isTickets && (dropTickets || kept.length <= 1)) return '' // the ticket list says it, or only the heading is left
    return kept.join('\n')
  })
  return { about: blocks.filter((b) => b.trim()).join('\n\n'), contacts }
}
