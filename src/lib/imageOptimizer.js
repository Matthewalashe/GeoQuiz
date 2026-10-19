/**
 * Image helpers.
 *  - compressImage: shrink photos in the browser before upload.
 *  - img(url, width): a resized WebP copy of an uploaded image via /api/img (CDN-cached).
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

  // If file is already under 200KB, skip compression
  if (file.size < 200 * 1024) return file

  try {
    const bitmap = await createImageBitmap(file)
    const { width, height } = bitmap

    let newW = width
    let newH = height
    if (width > maxW || height > maxH) {
      const ratio = Math.min(maxW / width, maxH / height)
      newW = Math.round(width * ratio)
      newH = Math.round(height * ratio)
    } else if (file.size < 500 * 1024) {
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

    if (!blob || blob.size >= file.size) return file
    const ext = blob.type === 'image/webp' ? '.webp' : '.jpg'
    const baseName = file.name.replace(/\.[^.]+$/, '')
    return new File([blob], baseName + ext, { type: blob.type })
  } catch (err) {
    console.warn('Image compression skipped:', err)
    return file
  }
}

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
  if (!url.includes(STORAGE) || import.meta.env.DEV) return url
  return `/api/img?w=${Math.round(width * dpr)}&u=${encodeURIComponent(url)}`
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
    if (src.startsWith('/api/img') && !el.dataset.retried) {
      el.dataset.retried = '1'
      const original = new URLSearchParams(src.split('?')[1] || '').get('u')
      if (original) { el.src = original; return }
    }
    el.dataset.broken = '1'
  }, true)
}
