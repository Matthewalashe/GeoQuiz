// Small helpers for place and business pages.

/** A Nigerian number in the international form wa.me expects (234…). */
export const waNumber = (n) => {
  let d = String(n || '').replace(/\D/g, '')
  if (d.startsWith('0')) d = '234' + d.slice(1)
  else if (d && !d.startsWith('234')) d = '234' + d
  return d
}
