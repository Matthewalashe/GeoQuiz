/** The colour along a picture's top and bottom edges, so a wide poster shown whole sits on its own colour. */
export function edgeColour(el) {
  try {
    const c = document.createElement('canvas'); c.width = 16; c.height = 16
    const x = c.getContext('2d', { willReadFrequently: true })
    x.drawImage(el, 0, 0, 16, 16)
    const d = [...x.getImageData(0, 0, 16, 1).data, ...x.getImageData(0, 15, 16, 1).data]
    const sum = [0, 0, 0]
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k]
    return `rgb(${sum.map((n) => Math.round(n / 32)).join(', ')})`
  } catch { return '' } // a picture from another site can't be read: the default stays
}
