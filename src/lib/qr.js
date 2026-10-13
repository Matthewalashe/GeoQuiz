// QR codes drawn on this device (no third-party service, works offline).
import qrcode from 'qrcode-generator'

/** The size and dark modules of a QR code for `text`. */
export function qrMatrix(text) {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  const n = qr.getModuleCount()
  const cells = []
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) cells.push([c, r])
  return { n, cells }
}

/** Draw a QR code (with its quiet zone) onto a canvas, for saving passes as images. */
export function drawQR(ctx, value, x, y, size) {
  const { n, cells } = qrMatrix(value)
  const s = size / (n + 4)
  ctx.fillStyle = '#fff'
  ctx.fillRect(x, y, size, size)
  ctx.fillStyle = '#0f1419'
  for (const [cx, cy] of cells) ctx.fillRect(x + (cx + 2) * s, y + (cy + 2) * s, Math.ceil(s), Math.ceil(s))
}

/** A PNG data URL of the QR code, for downloading. */
export function qrPng(value, size = 720) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  drawQR(c.getContext('2d'), value, 0, 0, size)
  return c.toDataURL('image/png')
}
