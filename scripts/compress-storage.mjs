// Recompress oversized images already in Supabase storage, in place (same path, so no URL changes).
// New uploads are compressed in the browser; this cleans up what was uploaded before that.
//
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/compress-storage.mjs           (dry run: report only)
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/compress-storage.mjs --apply   (rewrite the files)
//
// Logos and avatars are capped at 512 px, everything else at 1600 px. Same format is kept (a .png stays a PNG).
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'

const URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const BUCKET = 'media'
const MIN_BYTES = 300 * 1024
const APPLY = process.argv.includes('--apply')
if (!URL || !KEY) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY'); process.exit(1) }

const storage = createClient(URL, KEY, { auth: { persistSession: false } }).storage.from(BUCKET)

async function* walk(prefix = '') {
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await storage.list(prefix, { limit: 1000, offset })
    if (error) throw error
    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name
      if (item.id === null) yield* walk(path) // folder
      else yield { path, size: item.metadata?.size || 0, type: item.metadata?.mimetype || '' }
    }
    if (data.length < 1000) break
  }
}

const small = (path) => /(^|\/)(logo_|avatars\/)/.test(path)
let seen = 0, before = 0, after = 0
for await (const f of walk()) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < MIN_BYTES) continue
  seen++
  const { data: blob, error } = await storage.download(f.path)
  if (error) { console.warn('skip', f.path, error.message); continue }
  const input = Buffer.from(await blob.arrayBuffer())
  const max = small(f.path) ? 512 : 1600
  let img = sharp(input, { failOn: 'none' }).rotate().resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true })
  if (f.type === 'image/jpeg') img = img.jpeg({ quality: 80, mozjpeg: true })
  else if (f.type === 'image/png') img = img.png({ compressionLevel: 9, palette: true, quality: 85 })
  else img = img.webp({ quality: 78 })
  const out = await img.toBuffer()
  if (out.length > input.length * 0.85) { console.log(`keep    ${f.path} (${kb(input.length)})`); continue }
  before += input.length; after += out.length
  console.log(`${APPLY ? 'shrunk ' : 'would  '} ${f.path}  ${kb(input.length)} → ${kb(out.length)}`)
  if (APPLY) {
    const { error: upErr } = await storage.upload(f.path, out, { upsert: true, contentType: f.type, cacheControl: '604800' })
    if (upErr) console.warn('  upload failed:', upErr.message)
  }
}
console.log(`\n${seen} large images; ${APPLY ? 'saved' : 'would save'} ${kb(before - after)} (${kb(before)} → ${kb(after)})`)
function kb(n) { return n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB` }
