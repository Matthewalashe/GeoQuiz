// The attendance sheet organisers print for the door: S/N, name, phone, email, organisation, plus
// any columns they add (a column named like one of their form questions fills from guests' answers).
// Pre-filled with registered guests and blank rows for walk-ins, or fully blank.
// Exports to Excel, PDF, Word and JPEG.
import { guestName } from './responses.js'

export const BASE_COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'phone', label: 'Phone number' },
  { key: 'email', label: 'Email' },
  { key: 'org', label: 'Organisation' },
]
// where a guest's organisation is most likely to be, best first; the first one they answered wins
const ORG_ORDER = [/organi[sz]ation/i, /company|business|employer|workplace/i, /school|institution|university/i, /occupation|profession|job/i]
const going = (r) => r.status === 'interested' && r.approval_status !== 'pending' && r.approval_status !== 'declined'

function answerFor(event, r, test) {
  const fields = Array.isArray(event.registration_fields) ? event.registration_fields : []
  const f = fields.find((x) => x.type !== 'section' && x.type !== 'file' && test(x.label || ''))
  if (!f) return ''
  const v = r.answers?.[f.id]
  return Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v)
}

/** The rows and header for the sheet. `extra`: added column names. */
export function attendanceTable(event, rsvps, { columns = BASE_COLUMNS.map((c) => c.key), extra = [], fill = 'guests', blanks = 10 } = {}) {
  const base = BASE_COLUMNS.filter((c) => columns.includes(c.key))
  const head = ['S/N', ...base.map((c) => c.label), ...extra]
  const guests = fill === 'guests' ? (rsvps || []).filter(going).sort((a, b) => guestName(a).localeCompare(guestName(b))) : []
  const rows = guests.map((r, i) => [
    String(i + 1),
    ...base.map((c) => (c.key === 'name' ? guestName(r) + (r.qty > 1 ? ` (+${r.qty - 1})` : '')
      : c.key === 'phone' ? r.guest_phone || answerFor(event, r, (l) => /phone|whatsapp/i.test(l))
        : c.key === 'email' ? r.guest_email || ''
          : ORG_ORDER.map((re) => answerFor(event, r, (l) => re.test(l))).find(Boolean) || '')),
    // an added column that matches a form question fills from the answers; anything else stays for the pen
    ...extra.map((label) => answerFor(event, r, (l) => l.trim().toLowerCase() === label.trim().toLowerCase())),
  ])
  for (let i = 0; i < blanks; i++) rows.push([String(rows.length + 1), ...head.slice(1).map(() => '')])
  return { head, rows }
}

function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const base = (event) => `${event.slug || 'event'}-attendance`
const subtitle = (event) => {
  const d = event.start_date ? new Date(event.start_date).toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''
  return [d, event.venue_name].filter(Boolean).join(' · ')
}
// column widths: S/N narrow, the rest shared, names and emails a little wider
const weights = (head) => head.map((h) => (h === 'S/N' ? 0.45 : /name|email/i.test(h) ? 1.6 : /signature/i.test(h) ? 1.3 : 1))

export async function attendanceXlsx(event, t) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const bold = (value) => ({ value: String(value), fontWeight: 'bold' })
  const data = [[bold(event.title)], [{ value: subtitle(event), type: String }], [], t.head.map(bold), ...t.rows.map((r) => r.map((v) => ({ value: String(v ?? ''), type: String, height: 26 })))]
  const blob = await writeXlsxFile(data, { columns: weights(t.head).map((w) => ({ width: Math.round(16 * w) })), stickyRowsCount: 4 }).toBlob()
  download(blob, `${base(event)}.xlsx`)
}

export async function attendancePdf(event, t) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: t.head.length > 5 ? 'landscape' : 'portrait' })
  const W = doc.internal.pageSize.getWidth(), M = 36
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text(doc.splitTextToSize(event.title, W - 2 * M), M, M + 6)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(90); doc.text(`Attendance sheet · ${subtitle(event)}`, M, M + 24)
  const w = weights(t.head), total = w.reduce((a, b) => a + b, 0)
  autoTable(doc, {
    startY: M + 36, head: [t.head], body: t.rows, theme: 'grid', margin: { left: M, right: M },
    styles: { fontSize: 9, cellPadding: 5, minCellHeight: 24, valign: 'middle', lineColor: [200, 200, 200], textColor: [15, 20, 25] },
    headStyles: { fillColor: [15, 20, 25], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: Object.fromEntries(w.map((x, i) => [i, { cellWidth: ((W - 2 * M) * x) / total }])),
    didDrawPage: () => { doc.setFontSize(8); doc.setTextColor(150); doc.text('Made with Wanda · visitnaija.online', M, doc.internal.pageSize.getHeight() - 16) },
  })
  download(doc.output('blob'), `${base(event)}.pdf`)
}

export async function attendanceDocx(event, t) {
  const { Document, Packer, Paragraph, HeadingLevel, Table, TableRow, TableCell, TextRun, WidthType, PageOrientation } = await import('docx')
  const w = weights(t.head), total = w.reduce((a, b) => a + b, 0)
  const row = (cells, header) => new TableRow({
    height: { value: header ? 400 : 520, rule: 'atLeast' }, tableHeader: header,
    children: cells.map((c, i) => new TableCell({ width: { size: Math.round((w[i] / total) * 100), type: WidthType.PERCENTAGE }, shading: header ? { fill: '0F1419' } : undefined,
      children: [new Paragraph({ children: [new TextRun({ text: String(c ?? ''), bold: header, color: header ? 'FFFFFF' : '0F1419', size: 18 })] })] })),
  })
  const doc = new Document({
    creator: 'Wanda', title: `${event.title} attendance`,
    sections: [{
      properties: t.head.length > 5 ? { page: { size: { orientation: PageOrientation.LANDSCAPE } } } : {},
      children: [
        new Paragraph({ text: event.title, heading: HeadingLevel.HEADING_1 }),
        new Paragraph({ text: `Attendance sheet · ${subtitle(event)}` }),
        new Paragraph({ text: '' }),
        new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [row(t.head, true), ...t.rows.map((r) => row(r, false))] }),
      ],
    }],
  })
  download(await Packer.toBlob(doc), `${base(event)}.docx`)
}

/** JPEG: A4 pages drawn on a canvas (a sheet longer than a page comes as several images). */
export async function attendanceJpeg(event, t) {
  const landscape = t.head.length > 5
  const PW = landscape ? 1754 : 1240, PH = landscape ? 1240 : 1754 // A4 at 150 dpi
  const M = 70, rowH = 52, headH = 56, top = 190
  const perPage = Math.floor((PH - top - headH - M) / rowH)
  const w = weights(t.head), total = w.reduce((a, b) => a + b, 0)
  const colW = w.map((x) => ((PW - 2 * M) * x) / total)
  try { await document.fonts?.load('700 24px "Public Sans"') } catch { /* default font */ }
  const pages = Math.max(1, Math.ceil(t.rows.length / perPage))
  for (let p = 0; p < pages; p++) {
    const c = document.createElement('canvas'); c.width = PW; c.height = PH
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PW, PH)
    ctx.fillStyle = '#0f1419'; ctx.font = '800 38px "Public Sans", Arial'; ctx.fillText(event.title.slice(0, 70), M, M + 34)
    ctx.fillStyle = '#6b7280'; ctx.font = '500 22px "Public Sans", Arial'
    ctx.fillText(`Attendance sheet · ${subtitle(event)}${pages > 1 ? ` · page ${p + 1} of ${pages}` : ''}`, M, M + 74)
    // header row
    let x = M
    ctx.fillStyle = '#0f1419'; ctx.fillRect(M, top, PW - 2 * M, headH)
    ctx.fillStyle = '#fff'; ctx.font = '700 20px "Public Sans", Arial'
    t.head.forEach((h, i) => { ctx.fillText(h, x + 10, top + 35, colW[i] - 16); x += colW[i] })
    // rows
    ctx.font = '500 19px "Public Sans", Arial'
    t.rows.slice(p * perPage, (p + 1) * perPage).forEach((r, ri) => {
      const y = top + headH + ri * rowH
      if (ri % 2) { ctx.fillStyle = '#f9fafb'; ctx.fillRect(M, y, PW - 2 * M, rowH) }
      x = M
      r.forEach((v, i) => { ctx.fillStyle = '#0f1419'; ctx.fillText(String(v ?? ''), x + 10, y + 33, colW[i] - 16); x += colW[i] })
    })
    // grid
    ctx.strokeStyle = '#d1d5db'; ctx.lineWidth = 1.5
    const rowsHere = Math.min(perPage, t.rows.length - p * perPage)
    const bottom = top + headH + rowsHere * rowH
    for (let ri = 0; ri <= rowsHere; ri++) { const y = top + headH + ri * rowH; ctx.beginPath(); ctx.moveTo(M, y); ctx.lineTo(PW - M, y); ctx.stroke() }
    x = M
    for (let i = 0; i <= colW.length; i++) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke(); x += colW[i] || 0 }
    ctx.fillStyle = '#9ca3af'; ctx.font = '500 16px "Public Sans", Arial'; ctx.fillText('Made with Wanda · visitnaija.online', M, PH - 30)
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.92))
    download(blob, `${base(event)}${pages > 1 ? `-page-${p + 1}` : ''}.jpg`)
    if (pages > 1) await new Promise((res) => setTimeout(res, 400)) // browsers allow several downloads if spaced
  }
}
