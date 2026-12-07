// Upload helpers shared by forms: plain-language errors and private documents.
import { supabase } from './supabase.js'

/** Turn a storage error into something a person can act on. */
export function uploadError(err) {
  const m = String(err?.message || err || '')
  if (/failed to fetch|network|load failed|timed? ?out/i.test(m)) return 'The upload stopped. Check your connection and try again.'
  if (/mime type|not supported|invalid.*type/i.test(m)) return 'That file type isn’t accepted yet. Use a JPG, PNG or PDF.'
  if (/exceeded|too large|payload|size/i.test(m)) return 'That file is too large. Choose one under 20MB.'
  if (/jwt|token|unauthori[sz]ed|row-level|permission|policy/i.test(m)) return 'Your session has ended. Sign in again, then retry.'
  if (/bucket not found/i.test(m)) return 'Uploads are being set up. Try again in a few minutes.'
  return m ? `Upload failed: ${m}` : 'Upload failed. Try again.'
}

/** Turn a failed save (an event, a listing) into something a person can act on. Friendly messages pass through. */
export function saveError(err, what = 'That') {
  const m = String(err?.message || err || '')
  if (/failed to fetch|network|load failed|timed? ?out/i.test(m)) return `${what} didn’t save. Check your connection and try again. Nothing you typed is lost.`
  if (/jwt|token|unauthori[sz]ed|row-level|permission|policy/i.test(m)) return 'Your session has ended. Sign in again, then try once more. What you typed is kept on this device.'
  if (/duplicate key|already exists|unique constraint/i.test(m)) return 'One like this already exists. Change the name slightly and try again.'
  if (/value too long/i.test(m)) return 'One of the fields is too long. Shorten it and try again.'
  if (/invalid input syntax|out of range|date\/time/i.test(m)) return 'A date, time or number couldn’t be read. Check them and try again.'
  if (/violates check constraint|not-null/i.test(m)) return 'Something required is missing or not allowed. Check each step and try again.'
  return m || `${what} didn’t save. Try again.`
}

/** Private business documents are stored as "documents/<path>"; this opens one for 10 minutes. */
export const isPrivateDoc = (v) => typeof v === 'string' && v.startsWith('documents/')

export async function openPrivateDoc(value) {
  const { data, error } = await supabase.storage.from('documents').createSignedUrl(value.replace(/^documents\//, ''), 600)
  if (error) throw new Error(uploadError(error))
  return data.signedUrl
}

/** Upload a business paper (CAC certificate) to the private bucket. Resolves "documents/<path>". */
export async function uploadPrivateDoc(userId, file, prefix = 'cac') {
  if (!supabase || !userId) throw new Error('Sign in to upload documents.')
  const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '') || (file.type === 'application/pdf' ? 'pdf' : 'jpg')
  const path = `${userId}/${prefix}_${Date.now()}.${ext}`
  const { error } = await supabase.storage.from('documents').upload(path, file, { contentType: file.type || undefined, upsert: false })
  if (error) throw new Error(uploadError(error))
  return `documents/${path}`
}
