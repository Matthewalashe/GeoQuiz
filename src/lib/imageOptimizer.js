/**
 * Client-side image optimizer
 * Silently resizes and compresses images before upload.
 * Users see no constraints or errors — just faster uploads and loading.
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

    // Calculate new dimensions maintaining aspect ratio
    let newW = width
    let newH = height

    if (width > maxW || height > maxH) {
      const ratio = Math.min(maxW / width, maxH / height)
      newW = Math.round(width * ratio)
      newH = Math.round(height * ratio)
    } else if (file.size < 500 * 1024) {
      // Image is already small in dimensions and size
      bitmap.close()
      return file
    }

    // Draw to canvas
    const canvas = new OffscreenCanvas(newW, newH)
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bitmap, 0, 0, newW, newH)
    bitmap.close()

    // Convert to blob — prefer webp for better compression, fall back to jpeg
    let blob
    try {
      blob = await canvas.convertToBlob({ type: 'image/webp', quality })
    } catch {
      blob = await canvas.convertToBlob({ type: 'image/jpeg', quality })
    }

    // Only use compressed version if it's actually smaller
    if (blob.size >= file.size) return file

    // Preserve original filename with new extension
    const ext = blob.type === 'image/webp' ? '.webp' : '.jpg'
    const baseName = file.name.replace(/\.[^.]+$/, '')
    return new File([blob], baseName + ext, { type: blob.type })
  } catch (err) {
    // If anything fails, return original — never block the user
    console.warn('Image compression skipped:', err)
    return file
  }
}

/**
 * Compress multiple files in parallel
 */
export async function compressImages(files, opts = {}) {
  return Promise.all(Array.from(files).map(f => compressImage(f, opts)))
}

/**
 * Add Supabase image transform params to a storage URL.
 * Only works on Supabase storage URLs — returns others unchanged.
 */
export function optimizedUrl(url, width, height) {
  if (!url || typeof url !== 'string') return url || ''
  
  // Image transforms are a paid Supabase feature (the endpoint answers 403 without it):
  // only rewrite URLs once it is switched on with VITE_SUPABASE_IMAGE_TRANSFORMS=1.
  if (import.meta.env.VITE_SUPABASE_IMAGE_TRANSFORMS !== '1') return url
  if (!url.includes('supabase.co/storage/')) return url

  // Replace /object/public/ with /render/image/public/ for transforms
  let transformUrl = url.replace('/object/public/', '/render/image/public/')
  
  const params = new URLSearchParams()
  if (width) params.set('width', String(width))
  if (height) params.set('height', String(height))
  params.set('resize', 'contain')
  params.set('quality', '75')

  const sep = transformUrl.includes('?') ? '&' : '?'
  return transformUrl + sep + params.toString()
}

/** Shortcut: thumbnail size (400px wide) */
export function thumbUrl(url) {
  return optimizedUrl(url, 400)
}

/** Shortcut: avatar size (100px) */
export function avatarUrl(url) {
  return optimizedUrl(url, 100)
}

/** Shortcut: banner/hero size (800px wide) */
export function bannerUrl(url) {
  return optimizedUrl(url, 800)
}
