import { supabase } from './supabase.js'
import { uuid } from './uuid.js'
import { preparePhoto, HEIC_ERROR, PHOTO_ERROR } from './imageOptimizer.js'
import { imageSize } from './media.js'

// Photos, videos, voice notes and documents in messages. Files live in the private "chat" store under
// <conversation id>/, which only the two people in the chat can open (update-2026-12-07-chat-media.sql),
// so the app shows them through short-lived signed links.

export const CHAT_MAX_BYTES = 50 * 1024 * 1024
const DOC_TYPES = {
  pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain', csv: 'text/csv', rtf: 'application/rtf', zip: 'application/zip',
}
const VIDEO_TYPES = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', '3gp': 'video/3gpp' }
const AUDIO_TYPES = { webm: 'audio/webm', ogg: 'audio/ogg', m4a: 'audio/mp4', mp4: 'audio/mp4', mp3: 'audio/mpeg', aac: 'audio/aac', wav: 'audio/wav' }
export const DOC_ACCEPT = Object.keys(DOC_TYPES).map((e) => `.${e}`).join(',')

const extOf = (name) => (String(name || '').match(/\.([a-z0-9]{1,5})$/i)?.[1] || '').toLowerCase()
const bare = (type) => String(type || '').split(';')[0].trim().toLowerCase()
const safeName = (name, fallback) => String(name || fallback).replace(/[^\p{L}\p{N} ._()-]/gu, '').trim().slice(0, 80) || fallback

/** What a picked file is: 'image' | 'video' | 'file', or null when it can't be sent. */
export function kindOf(file) {
  const t = bare(file?.type), e = extOf(file?.name)
  if (t.startsWith('image/') || ['heic', 'heif'].includes(e)) return 'image'
  if (t.startsWith('video/') || VIDEO_TYPES[e]) return 'video'
  if (Object.values(DOC_TYPES).includes(t) || DOC_TYPES[e]) return 'file'
  return null
}

export const sizeText = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
export const durationText = (s) => { const t = Math.max(0, Math.round(s || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }

function videoInfo(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const v = document.createElement('video')
    const done = (x) => { URL.revokeObjectURL(url); resolve(x) }
    v.preload = 'metadata'; v.muted = true
    v.onloadedmetadata = () => done({ w: v.videoWidth || 0, h: v.videoHeight || 0, duration: Number.isFinite(v.duration) ? Math.round(v.duration) : 0 })
    v.onerror = () => done({ w: 0, h: 0, duration: 0 })
    setTimeout(() => done({ w: 0, h: 0, duration: 0 }), 6000)
    v.src = url
  })
}

/**
 * Get a picked file (or a recorded voice note) ready: photos are resized, everything is checked.
 * Returns { blob, contentType, ext, media } where media is the message's media without its path yet.
 * Throws a friendly Error when it can't be sent.
 */
export async function prepareChatFile(file, kind = kindOf(file), extra = {}) {
  if (!kind) throw new Error('This kind of file can’t be sent. Send a photo, a video, or a PDF, Word, Excel, PowerPoint, text or zip file.')
  if (file.size > CHAT_MAX_BYTES) throw new Error(`That file is ${sizeText(file.size)}. Files up to 50 MB can be sent.`)
  if (kind === 'image') {
    let photo
    try { photo = await preparePhoto(file, { maxWidth: 1600, maxHeight: 1600 }) } catch (e) { throw new Error(e?.message || PHOTO_ERROR, { cause: e }) }
    if (!photo) throw new Error(HEIC_ERROR)
    const size = await imageSize(photo)
    return { blob: photo, contentType: photo.type, ext: extOf(photo.name) || 'jpg', media: { type: 'image', w: size?.w || 0, h: size?.h || 0, size: photo.size } }
  }
  if (kind === 'video') {
    const e = extOf(file.name)
    const contentType = bare(file.type) || VIDEO_TYPES[e] || 'video/mp4'
    const info = await videoInfo(file)
    return { blob: file, contentType, ext: e || 'mp4', media: { type: 'video', ...info, size: file.size } }
  }
  if (kind === 'audio') {
    const contentType = bare(file.type) || 'audio/webm'
    const ext = Object.entries(AUDIO_TYPES).find(([, t]) => t === contentType)?.[0] || 'webm'
    return { blob: file, contentType, ext, media: { type: 'audio', duration: Math.round(extra.duration || 0), size: file.size } }
  }
  const e = extOf(file.name)
  const contentType = DOC_TYPES[e] || bare(file.type)
  return { blob: file, contentType, ext: e || 'pdf', media: { type: 'file', name: safeName(file.name, `document.${e || 'pdf'}`), size: file.size } }
}

/** Upload a prepared file into the conversation's folder; returns the media with its path. */
export async function uploadChatFile(conversationId, prepared) {
  const path = `${conversationId}/${uuid()}.${prepared.ext}`
  const { error } = await supabase.storage.from('chat').upload(path, prepared.blob, { contentType: prepared.contentType, upsert: false })
  if (error) {
    if (/bucket|not found/i.test(error.message)) throw new Error('Sending files is being switched on. Try again shortly.')
    if (/mime|type/i.test(error.message)) throw new Error('This kind of file can’t be sent.')
    if (/size|large/i.test(error.message)) throw new Error('That file is too big. Files up to 50 MB can be sent.')
    throw new Error('The file didn’t upload. Check your connection and try again.')
  }
  return { ...prepared.media, path }
}

// signed links, reused until shortly before they run out
const cache = new Map()
export async function chatFileUrl(path, { download } = {}) {
  if (!path) return null
  const key = download ? `${path}#${download}` : path
  const hit = cache.get(key)
  if (hit && hit.until > Date.now()) return hit.url
  const { data, error } = await supabase.storage.from('chat').createSignedUrl(path, 3600, download ? { download } : undefined)
  if (error || !data?.signedUrl) return null
  cache.set(key, { url: data.signedUrl, until: Date.now() + 50 * 60e3 })
  return data.signedUrl
}

/** The best format this browser records voice notes in. */
export function voiceFormat() {
  if (typeof MediaRecorder === 'undefined') return null
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported?.(t)) || ''
}
