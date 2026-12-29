import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'

// every build stamps sw.js with its own id, so the service worker file changes on each deploy:
// open apps (installed ones too) see the new version, switch to it and reload once
// The same id goes into the page (index.html) and into /version.json: an open page whose id no
// longer matches /version.json is an old Wanda, and reloads into the new one (with or without a service worker).
function stampServiceWorker() {
  let outDir = 'dist'
  const id = new Date().toISOString()
  return {
    name: 'wanda-stamp-sw',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir },
    transformIndexHtml(html) { return html.replace(/__WANDA_BUILD__/g, id) },
    closeBundle() {
      const ver = path.resolve(outDir, 'version.json')
      let release = '7.0'
      try { release = JSON.parse(fs.readFileSync(ver, 'utf8')).version || release } catch { /* default */ }
      fs.writeFileSync(ver, JSON.stringify({ version: release, build: id }))
      const file = path.resolve(outDir, 'sw.js')
      if (!fs.existsSync(file)) return
      const body = fs.readFileSync(file, 'utf8').replace(/^\/\/ build .*\n/, '')
      fs.writeFileSync(file, `// build ${id}\n${body}`)
    },
  }
}


// Older phones (an iPhone 7 stops at iOS 15) don't know color-mix() (Safari 16.2+) or the dvh/svh units
// (Safari 15.4+). Before every such declaration, add a plain one they understand: a color-mix() falls back
// to whichever colour makes up most of the mix, and dvh/svh fall back to vh. Newer browsers use the second.
function splitArgs(s) {
  const out = []; let depth = 0, cur = ''
  for (const ch of s) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = '' } else cur += ch
  }
  out.push(cur.trim()); return out
}
function plainColour(value) {
  let v = value, i
  while ((i = v.indexOf('color-mix(')) !== -1) {
    let depth = 0, j = i + 'color-mix'.length
    for (; j < v.length; j++) { if (v[j] === '(') depth++; else if (v[j] === ')' && --depth === 0) break }
    const [, a = '', b = ''] = splitArgs(v.slice(i + 'color-mix('.length, j))
    const pct = (x) => { const m = x.match(/\s(\d+(?:\.\d+)?)%\s*$/); return m ? parseFloat(m[1]) : null }
    const strip = (x) => x.replace(/\s\d+(?:\.\d+)?%\s*$/, '').trim()
    const pa = pct(a), pb = pct(b)
    const aShare = pa != null ? pa : pb != null ? 100 - pb : 50
    let pick = aShare >= 50 ? strip(a) : strip(b)
    const other = aShare >= 50 ? strip(b) : strip(a)
    // a faint tint of the text colour over the page is a card: use the card surface
    if (pick === 'var(--bg)' && other === 'var(--text)') pick = 'var(--surface, var(--bg))'
    v = v.slice(0, i) + pick + v.slice(j + 1)
  }
  return v
}
function oldSafariFallbacks() {
  return {
    name: 'wanda-old-safari-fallbacks',
    enforce: 'pre',
    transform(code, id) {
      if (!/\.css($|\?)/.test(id)) return null
      const next = code.replace(/(^|[;{\s])([a-z-]+)(\s*:\s*)([^;{}]*(?:color-mix\(|\d(?:dvh|svh)\b)[^;{}]*)(;|(?=\}))/g, (all, pre, prop, colon, value, end) => {
        if (prop.startsWith('--')) return all
        let plain = plainColour(value).replace(/(\d)(?:dvh|svh)\b/g, '$1vh')
        plain = plain.replace(/\s*!important\s*$/, '') + (/!important\s*$/.test(value) ? ' !important' : '')
        return `${pre}${prop}${colon}${plain};${prop}${colon}${value}${end}`
      })
      return next === code ? null : { code: next, map: null }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), stampServiceWorker(), oldSafariFallbacks()],
  build: {
    // iPhone 7 and 8 run iOS 15 at most: keep the code they can parse
    target: ['es2020', 'safari14', 'chrome87', 'firefox78', 'edge88'],
    cssTarget: ['safari14', 'chrome87', 'firefox78', 'edge88'],
    rollupOptions: {
      output: {
        // "-c": new names for every file (29 December 2026), because some phones had saved "not found" under the old ones
        entryFileNames: 'assets/[name]-[hash]-c.js',
        chunkFileNames: 'assets/[name]-[hash]-c.js',
        assetFileNames: 'assets/[name]-[hash]-c[extname]',
        manualChunks(id) {
          // Split heavy vendor deps into cacheable chunks
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/') || id.includes('node_modules/react-router')) {
            return 'react-vendor'
          }
          if (id.includes('node_modules/@fluentui/react-icons')) {
            return 'ui-icons'
          }
        }
      }
    }
  }
})
