// Before each deploy: small WebP copies of the uploaded pictures the public can see, as plain files in dist/pic, so they
// cost none of the Worker's daily requests. Reads with the public key only. Finished copies are kept between runs.
//   node cloudflare/pictures.mjs
import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import sharp from 'sharp'

const root = path.resolve(import.meta.dirname, '..')
const KEEP = path.join(root, 'node_modules/.cache/wanda-pictures')
const OUT = path.join(root, 'dist/pic')
const WIDTHS = [160, 480, 960, 1600] // the same as UPLOAD_WIDTHS in src/lib/imageOptimizer.js
const TABLES = ['business_listings', 'cms_listings', 'cms_postcards', 'cms_config', 'gallery_posts', 'seller_posts', 'events', 'place_photos', 'event_photos', 'business_products']
const env = Object.fromEntries(fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]))
const BASE = `${env.VITE_SUPABASE_URL}/storage/v1/object/public/`
// curl, because Node's own fetch hangs on this computer
const curl = async (args, encoding) => (await promisify(execFile)('curl', ['-sf', '-m', '60', '--retry', '2', '-A', 'map-data-client/1.0', ...args], { encoding, maxBuffer: 1e9 })).stdout

const found = new Set()
await Promise.all(TABLES.map(async (t) => {
  try {
    for (let from = 0; ; from += 1000) {
      const s = await curl(['-H', `apikey: ${env.VITE_SUPABASE_ANON_KEY}`, `${env.VITE_SUPABASE_URL}/rest/v1/${t}?select=*&limit=1000&offset=${from}`], 'utf8')
      for (const m of s.matchAll(/https:\/\/[^"\\\s]+\/storage\/v1\/object\/public\/[^"\\\s,})?#]+/g)) if (m[0].startsWith(BASE)) found.add(m[0].slice(BASE.length))
      if (JSON.parse(s).length < 1000) break
    }
  } catch { console.log('skipped', t) }
}))
const jobs = [...found].filter((f) => /^[\w\-./]+\.(jpe?g|png|webp|avif|gif)$/i.test(f) && !f.includes('..'))

let made = 0, failed = 0
async function one(f) {
  const files = [...WIDTHS.map((w) => [`${w}/${f}.webp`, w]), [`og/${f}.jpg`, 960]]
  if (files.every(([p]) => fs.existsSync(path.join(KEEP, p)))) return
  try {
    const input = await curl([BASE + f], 'buffer')
    for (const [p, w] of files) {
      const to = path.join(KEEP, p)
      fs.mkdirSync(path.dirname(to), { recursive: true })
      const pic = sharp(input, { failOn: 'none', animated: false }).rotate().resize({ width: w, withoutEnlargement: true })
      const out = await (p.startsWith('og/') ? pic.flatten({ background: '#ffffff' }).jpeg({ quality: 80, mozjpeg: true }) : pic.webp({ quality: w <= 160 ? 70 : 76 })).toBuffer()
      fs.writeFileSync(`${to}.part`, out)
      fs.renameSync(`${to}.part`, to)
    }
    made++
  } catch (e) { failed++; console.log('not made:', f, String(e.message).slice(0, 80)) }
}
const queue = [...jobs]
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await one(queue.pop()) }))

// Wanda's own photos: two smaller copies (the same folders and widths as OWN in src/lib/imageOptimizer.js)
const PUB = path.join(root, 'public')
const own = ['images/events', 'images/explore', 'images/home', 'images/places', 'images/postcards', 'images/shops', 'images/sites', 'images/stories', 'events']
  .flatMap((d) => fs.readdirSync(path.join(PUB, d), { recursive: true }).map((f) => `${d}/${String(f).replaceAll("\\", "/")}`))
  .filter((f) => /^[\w\-./]+\.(jpe?g|png|webp)$/i.test(f))
let ownFiles = 0, ownBytes = 0, ownNew = 0, ownFailed = 0
const ownQueue = own.flatMap((f) => [480, 960].map((w) => [f, w]))
await Promise.all(Array.from({ length: 3 }, async () => {
  while (ownQueue.length) {
    const [f, w] = ownQueue.pop()
    const from = path.join(PUB, f), p = `${w}/own/${f}.webp`, to = path.join(KEEP, p)
    try {
      if (!fs.existsSync(to) || fs.statSync(to).mtimeMs < fs.statSync(from).mtimeMs) {
        fs.mkdirSync(path.dirname(to), { recursive: true })
        fs.writeFileSync(`${to}.part`, await sharp(from, { failOn: 'none' }).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 76 }).toBuffer())
        fs.renameSync(`${to}.part`, to)
        ownNew++
      }
      fs.mkdirSync(path.dirname(path.join(OUT, p)), { recursive: true })
      fs.copyFileSync(to, path.join(OUT, p))
      ownFiles++
      ownBytes += fs.statSync(to).size
    } catch (e) { ownFailed++; console.log('not made:', p, String(e.message).slice(0, 80)) }
  }
}))
console.log(`${own.length} own photos (${ownNew} new, ${ownFailed} failed): ${ownFiles} files, ${Math.round(ownBytes / 1e6)} MB`)

let files = 0, bytes = 0
for (const f of jobs) for (const p of [...WIDTHS.map((w) => `${w}/${f}.webp`), `og/${f}.jpg`]) {
  const from = path.join(KEEP, p)
  if (!fs.existsSync(from)) continue
  fs.mkdirSync(path.dirname(path.join(OUT, p)), { recursive: true })
  fs.copyFileSync(from, path.join(OUT, p))
  files++
  bytes += fs.statSync(from).size
}
console.log(`${jobs.length} pictures (${made} new, ${failed} failed): ${files} files, ${Math.round(bytes / 1e6)} MB in dist/pic`)
