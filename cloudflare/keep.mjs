// Run before every deploy, after the build: node cloudflare/keep.mjs
// A deploy replaces every code file, so a phone with Wanda open would ask for one that's gone
// ("Failed to fetch dynamically imported module"). This saves the live version's code files and puts the last
// DAYS of them beside the new ones, so open pages carry on until they update by themselves.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const SITE = 'https://visitnaija.online'
const DAYS = 5
const root = path.resolve(import.meta.dirname, '..')
const kept = path.join(root, 'cloudflare', '.kept')
const out = path.join(root, 'dist', 'assets')
fs.mkdirSync(kept, { recursive: true })
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const NAME = /[\w.-]+-[\w-]{8}-c\.(?:js|css)/g
const now = Date.now()

const home = execFileSync('curl', ['-sf', '-m', '30', '--compressed', '-A', UA, '-H', 'Accept-Language: en-NG', `${SITE}/`], { maxBuffer: 1e7 }).toString()
const seen = new Set()
let todo = [...new Set(home.match(NAME) || [])]
if (!todo.length) throw new Error('no code files found on the live site')
let fetched = 0
while (todo.length) {
  todo.forEach((n) => seen.add(n))
  const missing = todo.filter((n) => !fs.existsSync(path.join(kept, n)))
  if (missing.length) {
    const args = ['-sf', '--compressed', '-m', '60', '--parallel', '--parallel-max', '8', '-A', UA]
    for (const n of missing) args.push('-o', path.join(kept, n), `${SITE}/assets/${n}`)
    try { execFileSync('curl', args) } catch { /* a name that only looks like a file: it isn't saved */ }
    fetched += missing.length
  }
  const next = new Set()
  for (const n of todo) {
    const f = path.join(kept, n)
    if (!fs.existsSync(f)) continue
    fs.utimesSync(f, now / 1000, now / 1000) // still live today: the days count from its last deploy
    if (n.endsWith('.js')) for (const m of fs.readFileSync(f, 'utf8').match(NAME) || []) if (!seen.has(m)) next.add(m)
  }
  todo = [...next]
}

let added = 0
for (const n of fs.readdirSync(kept)) {
  const f = path.join(kept, n)
  if (now - fs.statSync(f).mtimeMs > DAYS * 864e5) { fs.unlinkSync(f); continue }
  if (!fs.existsSync(path.join(out, n))) { fs.copyFileSync(f, path.join(out, n)); added++ }
}
console.log(`live version: ${seen.size} files (${fetched} fetched); ${added} older files kept beside the new ones`)
