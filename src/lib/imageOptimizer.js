/**
 * Image helpers.
 *  - compressImage: shrink photos in the browser before upload.
 *  - img(url, width): a resized WebP copy of an uploaded image from /pic/ (made at each deploy).
 */

const MAX_WIDTH = 1200
const MAX_HEIGHT = 1200
const QUALITY = 0.82

/**
 * Compress an image File to a smaller File.
 * Returns the original if it's already small enough or if compression fails.
 */
export async function compressImage(file, opts = {}) {
  const maxW = opts.maxWidth || MAX_WIDTH
  const maxH = opts.maxHeight || MAX_HEIGHT
  const quality = opts.quality || QUALITY

  // Skip non-image files or SVGs
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') return file

  // If file is already under 200KB, skip compression (force: re-encode anyway, e.g. an iPhone HEIC)
  if (file.size < 200 * 1024 && !opts.force) return file

  try {
    const bitmap = await createImageBitmap(file)
    const { width, height } = bitmap

    let newW = width
    let newH = height
    // keep any shape: about maxW × maxH pixels in all, the long side at most twice the limit
    // (so a tall flyer or a wide banner stays sharp instead of shrinking to a thin strip)
    const longest = 2 * Math.max(maxW, maxH)
    if (width * height > maxW * maxH || Math.max(width, height) > longest) {
      const ratio = Math.min(Math.sqrt((maxW * maxH) / (width * height)), longest / Math.max(width, height))
      newW = Math.round(width * ratio)
      newH = Math.round(height * ratio)
    } else if (file.size < 500 * 1024 && !opts.force) {
      bitmap.close()
      return file
    }

    // OffscreenCanvas is missing on older iPhones; fall back to a normal canvas
    let canvas
    if (typeof OffscreenCanvas !== 'undefined') canvas = new OffscreenCanvas(newW, newH)
    else { canvas = document.createElement('canvas'); canvas.width = newW; canvas.height = newH }
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bitmap, 0, 0, newW, newH)
    bitmap.close()

    const toBlob = (type) => (canvas.convertToBlob
      ? canvas.convertToBlob({ type, quality })
      : new Promise((resolve) => canvas.toBlob(resolve, type, quality)))
    let blob = await toBlob('image/webp').catch(() => null)
    if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg')

    if (!blob || (blob.size >= file.size && !opts.force)) return file
    const ext = blob.type === 'image/webp' ? '.webp' : '.jpg'
    const baseName = file.name.replace(/\.[^.]+$/, '')
    return new File([blob], baseName + ext, { type: blob.type })
  } catch (err) {
    console.warn('Image compression skipped:', err)
    return file
  }
}

/** The real picture type from a file's first bytes (some phones and Drive send no type, or a wrong one). */
export async function sniffImageType(file) {
  try {
    const b = new Uint8Array(await file.slice(0, 16).arrayBuffer())
    const s = (i, str) => [...str].every((ch, k) => b[i + k] === ch.charCodeAt(0))
    if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg'
    if (b[0] === 0x89 && s(1, 'PNG')) return 'image/png'
    if (s(0, 'GIF8')) return 'image/gif'
    if (s(0, 'RIFF') && s(8, 'WEBP')) return 'image/webp'
    if (s(4, 'ftyp') && (s(8, 'heic') || s(8, 'heix') || s(8, 'mif1') || s(8, 'msf1') || s(8, 'hevc'))) return 'image/heic'
    if (s(4, 'ftyp') && s(8, 'avif')) return 'image/avif'
    if (s(0, '<svg') || s(0, '<?xml')) return 'image/svg+xml'
  } catch { /* unreadable */ }
  return ''
}

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'image/svg+xml': 'svg' }
export const HEIC_ERROR = 'This iPhone photo (HEIC) can’t be opened here. Share it as a JPG, or on the iPhone set Settings > Camera > Formats > Most Compatible.'
export const PHOTO_ERROR = 'That photo couldn’t be opened. Save it as a JPG or PNG and try again.'

/**
 * Any photo a person picks, ready to upload: its real type, shrunk to fit (default 1600px on the long side,
 * any shape kept), iPhone HEIC turned into WebP or JPG where the browser can read it, and a file name that
 * matches its type. Throws a plain-language error when the photo can't be used.
 */
export async function preparePhoto(file, opts = {}) {
  if (!file) throw new Error('Choose a photo.')
  if (file.size > 40 * 1024 * 1024) throw new Error('That photo is over 40MB. Choose a smaller one.')
  let type = String(file.type || '').toLowerCase()
  if (!type.startsWith('image/')) type = (await sniffImageType(file)) || type
  else if (type === 'image/jpg') type = 'image/jpeg'
  const heic = /hei[cf]/.test(type) || /\.(heic|heif)$/i.test(file.name || '')
  if (!type.startsWith('image/') && !heic) throw new Error(PHOTO_ERROR)
  const typed = type !== file.type ? new File([file], file.name || 'photo', { type: heic ? 'image/heic' : type }) : file
  const out = await compressImage(typed, { maxWidth: opts.maxWidth || 1600, maxHeight: opts.maxHeight || 1600, force: heic || !EXT[type] })
  if (!EXT[out.type]) throw new Error(heic ? HEIC_ERROR : PHOTO_ERROR)
  const base = String(out.name || 'photo').replace(/\.[^.]*$/, '').replace(/[^\w-]+/g, '-').slice(0, 40) || 'photo'
  return out.name === `${base}.${EXT[out.type]}` ? out : new File([out], `${base}.${EXT[out.type]}`, { type: out.type })
}

/** The file extension for an uploaded photo. */
export const photoExt = (file) => EXT[file?.type] || 'jpg'

const STORAGE = '/storage/v1/object/public/'

/** True for something a browser can load as a picture (some profiles store an emoji instead). */
export const isImageUrl = (url) => typeof url === 'string' && /^(https?:\/\/|\/|blob:|data:image\/)/.test(url.trim())

/**
 * A resized copy of an uploaded image (Supabase storage) at about `width` CSS pixels,
 * doubled for sharp screens. Other URLs, and local development, get the original back.
 */
export function img(url, width = 640) {
  if (!isImageUrl(url)) return ''
  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1
  // Wikimedia Commons photos (imported places): ask Commons for one of its standard thumbnail sizes
  if (url.includes('commons.wikimedia.org/wiki/Special:FilePath/')) {
    const w = COMMONS_WIDTHS.find((s) => s >= width * dpr) || 1280
    return url.replace(/([?&])width=\d+/, `$1width=${w}`).replace(/^([^?]+)$/, `$1?width=${w}`)
  }
  if (OWN.test(url) && !import.meta.env.DEV) return ownCopy(url, width * dpr)
  if (!url.includes(STORAGE) || import.meta.env.DEV) return url
  return uploadCopy(url, width * dpr) || url
}
// Copies made at each deploy (cloudflare/pictures.mjs) and served as plain files; a newer upload gets its original there.
const UPLOADS = `${import.meta.env.VITE_SUPABASE_URL}${STORAGE}`
const UPLOAD_WIDTHS = [160, 480, 960, 1600]
function uploadCopy(url, w) {
  if (!url.startsWith(UPLOADS)) return ''
  return `/pic/${UPLOAD_WIDTHS.find((s) => s >= w * 0.85) || 1600}/${url.slice(UPLOADS.length).split(/[?#]/)[0]}.webp`
}
// Wanda's own photos (public/images, public/events) get two smaller copies the same way; anything bigger is the original.
const OWN = /^\/(images\/(events|explore|home|places|postcards|shops|sites|stories)|events)\/[\w\-./]+\.(jpe?g|png|webp)$/i
const OWN_WIDTHS = [480, 960]
function ownCopy(url, w) {
  const size = OWN_WIDTHS.find((s) => s >= w * 0.85)
  return size ? `/pic/${size}/own${url}.webp` : url
}
const COMMONS_WIDTHS = [250, 330, 500, 960, 1280]

/**
 * Safety net for every <img> in the app: if a resized copy fails, try the original once;
 * if that fails too, hide the image so no broken-image icon shows (the box behind it stays).
 */
export function installImageFallback() {
  if (typeof document === 'undefined') return
  document.addEventListener('error', (e) => {
    const el = e.target
    if (!(el instanceof HTMLImageElement)) return
    const src = el.getAttribute('src') || ''
    if (src.startsWith('/pic/') && !el.dataset.retried) {
      el.dataset.retried = '1'
      const file = src.replace(/^\/pic\/\d+\//, '').replace(/\.webp$/, '')
      el.src = file.startsWith('own/') ? file.slice(3) : UPLOADS + file
      return
    }
    el.dataset.broken = '1'
  }, true)
}
