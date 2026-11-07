// Printable hand tags (paper wristbands) for an event's guests: A4, ten 250 × 25 mm bands a sheet,
// with cut lines. Each band: the event, the guest's name, how many it admits, paid, and a QR code
// to their pass (scanning it again shows "already checked in"). Blank bands are for walk-ins.
import { qrMatrix } from './qr.js'
import { checkLink, eventWindow } from './events.js'

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

/** A QR code as crisp SVG (prints sharp at any size). */
function qrSvg(text) {
  const { n, cells } = qrMatrix(text)
  const d = cells.map(([x, y]) => `M${x + 1} ${y + 1}h1v1h-1z`).join('')
  return `<svg viewBox="0 0 ${n + 2} ${n + 2}" shape-rendering="crispEdges"><rect width="${n + 2}" height="${n + 2}" fill="#fff"/><path d="${d}" fill="#0f1419"/></svg>`
}

function band(event, when, guest) {
  const blank = !guest
  const admits = guest?.qty > 1 ? `Admits ${guest.qty}` : 'Admit 1'
  const paid = event.is_free ? 'Free entry' : blank ? '' : guest.payment_status === 'paid' || guest.organizer_confirmed ? 'Paid' : ''
  return `<div class="band">
    <div class="tab">Stick here</div>
    <div class="qr">${blank ? '' : qrSvg(checkLink(event.slug, guest.id))}</div>
    <div class="ev"><b>${esc(event.title)}</b><span>${esc(when)}</span></div>
    <div class="who">${blank ? '<span class="line"></span><small>Name</small>' : `<b>${esc(guest.name)}</b>`}</div>
    <div class="meta"><b>${blank ? 'Admit 1' : admits}</b>${paid ? `<span>${paid}</span>` : ''}</div>
    <div class="by">Wanda</div>
  </div>`
}

/** Open the print dialog with a band for each guest (and `blanks` empty ones). */
export function printHandTags(event, guests, { blanks = 0 } = {}) {
  const start = eventWindow(event).start
  const when = start ? start.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }) + (event.start_time ? ` · ${String(event.start_time).slice(0, 5)}` : '') : ''
  const win = window.open('', '_blank')
  if (!win) throw new Error('Allow pop-ups for this site to print tags.')
  const bands = [...guests.map((g) => band(event, when, g)), ...Array.from({ length: blanks }, () => band(event, when, null))]
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Hand tags · ${esc(event.title)}</title>
<style>
  @page { size: A4 portrait; margin: 10mm 20mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0f1419; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet { display: grid; gap: 1.5mm; }
  .band { position: relative; display: grid; grid-template-columns: 30mm 21mm 1fr 1.1fr 30mm 14mm; align-items: center; gap: 3mm;
    width: 250mm; height: 25mm; padding-right: 3mm; border: 0.3mm dashed #9ca3af; border-radius: 2mm; overflow: hidden; break-inside: avoid; }
  .band::before { content: ''; position: absolute; left: 30mm; top: 0; bottom: 0; width: 1.2mm; background: #F5C518; }
  .tab { height: 100%; display: grid; place-items: center; background: repeating-linear-gradient(45deg, #f3f4f6 0 2mm, #fff 2mm 4mm);
    font-size: 6.5pt; color: #6b7280; text-transform: uppercase; letter-spacing: 0.08em; }
  .qr { width: 21mm; height: 21mm; margin-left: 2mm; }
  .qr svg { width: 100%; height: 100%; display: block; }
  .ev { display: grid; gap: 0.6mm; min-width: 0; }
  .ev b { font-size: 9pt; line-height: 1.15; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .ev span { font-size: 7pt; color: #6b7280; }
  .who { min-width: 0; }
  .who b { display: block; font-size: 13pt; line-height: 1.1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .who .line { display: block; border-bottom: 0.3mm solid #0f1419; height: 7mm; }
  .who small { font-size: 6.5pt; color: #6b7280; }
  .meta { display: grid; gap: 0.8mm; justify-items: start; }
  .meta b { font-size: 9.5pt; padding: 0.8mm 2.2mm; border-radius: 1.5mm; background: #0f1419; color: #fff; }
  .meta span { font-size: 8pt; font-weight: 700; color: #15803d; }
  .by { font-size: 7pt; font-weight: 700; color: #9ca3af; writing-mode: vertical-rl; transform: rotate(180deg); justify-self: end; }
  .head { display: flex; justify-content: space-between; align-items: baseline; margin: 0 0 4mm; font-size: 9pt; color: #6b7280; }
  .head b { color: #0f1419; font-size: 11pt; }
  @media screen { body { padding: 10mm; background: #f4f4f5; } .sheet { width: 250mm; margin: 0 auto; } .band { background: #fff; } .head { width: 250mm; margin: 0 auto 4mm; } }
</style></head><body>
<div class="head"><b>${esc(event.title)} · hand tags</b><span>${bands.length} band${bands.length === 1 ? '' : 's'} · cut on the dashed lines, wrap round the wrist, stick the striped end</span></div>
<div class="sheet">${bands.join('')}</div>
<script>window.addEventListener('load', function () { setTimeout(function () { window.print() }, 300) })</script>
</body></html>`)
  win.document.close()
}
