// Wanda's monitor: checks the live site the way visitors, link previews and the payment provider meet it.
// Run by .github/workflows/monitor.yml every 30 minutes; a failed run makes GitHub email the repo owner.
// Locally: node scripts/monitor.mjs   (SITE=https://... to point it elsewhere)
const SITE = (process.env.SITE || 'https://visitnaija.online').replace(/\/$/, '')
const BROWSER = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
const PREVIEW = 'WhatsApp/2.24.1 A'
const results = []
let last = '' // the response headers of the latest request

async function get(path, { ua = BROWSER, method = 'GET', body } = {}) {
  const url = path.startsWith('http') ? path : SITE + path
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 20000)
  const started = Date.now()
  try {
    const r = await fetch(url, {
      method, body, signal: ctrl.signal, redirect: 'follow',
      headers: { 'user-agent': ua, 'accept-language': 'en-NG,en;q=0.9', ...(body ? { 'content-type': 'application/json' } : {}) },
    })
    const type = r.headers.get('content-type') || ''
    // who answered: for diagnosing a failure (a cache or another host can stand in front of the site)
    last = ['server', 'x-vercel-id', 'x-vercel-cache', 'cf-ray', 'cf-cache-status', 'age', 'via'].map((h) => r.headers.get(h) && `${h}=${r.headers.get(h)}`).filter(Boolean).join(' ')
    const text = /json|html|xml|text|javascript/.test(type) ? await r.text() : ''
    if (!text) await r.arrayBuffer()
    return { status: r.status, type, text, ms: Date.now() - started }
  } finally { clearTimeout(timer) }
}

async function check(name, fn, level = 'error') {
  try {
    const detail = await fn()
    results.push({ name, ok: true, level, detail: detail || '' })
  } catch (e) {
    results.push({ name, ok: false, level, detail: `${e.message}${last ? ` [${last}]` : ''}` })
  }
}
const must = (cond, msg) => { if (!cond) throw new Error(msg) }

let pageUrl = null

{ // where the site's name points from here
  const { lookup } = await import('node:dns/promises')
  const host = new URL(SITE).host
  const ips = await lookup(host, { all: true }).catch((e) => [{ address: e.code }])
  console.log(`${host} -> ${ips.map((i) => i.address).join(', ')}`)
}

await check('home page loads the app', async () => {
  const r = await get('/')
  must(r.status === 200 && r.type.includes('html'), `status ${r.status} ${r.type}`)
  const js = r.text.match(/\/assets\/index-[\w-]+\.js/)?.[0]
  must(js, 'no app script in the page (bot page served to a browser?)')
  const a = await get(js)
  must(a.status === 200 && a.type.includes('javascript'), `app script ${a.status} ${a.type}`)
  must(r.ms < 8000, `slow: ${r.ms} ms`)
  return `${r.ms} ms`
})

await check('sitemap lists pages', async () => {
  const r = await get('/sitemap.xml')
  must(r.status === 200, `status ${r.status}`)
  const urls = [...r.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  must(urls.length >= 50, `only ${urls.length} pages`)
  pageUrl = urls.find((u) => /\/pass\/[a-z0-9]+-[a-z0-9-]+$/.test(u)) || urls.find((u) => /\/explore\/[^/]+$/.test(u))
  return `${urls.length} pages`
})

await check('link previews show a title and picture', async () => {
  must(pageUrl, 'no event or place page found in the sitemap')
  const r = await get(pageUrl, { ua: PREVIEW })
  must(r.status === 200, `status ${r.status} for ${pageUrl}`)
  const image = r.text.match(/<meta property="og:image" content="([^"]+)"/)?.[1]
  must(r.text.includes('og:title'), `no og:title on ${pageUrl}`)
  must(image, `no og:image on ${pageUrl}`)
  const i = await get(image.replace(/&amp;/g, '&'))
  must(i.status === 200 && i.type.startsWith('image/'), `preview picture ${i.status} ${i.type}: ${image}`)
  return pageUrl.replace(SITE, '')
})

await check('payment webhook refuses unsigned calls', async () => {
  // proves the endpoint is up and still checks signatures; never sends a real or signed payload
  const r = await get('/api/flutterwave-webhook', { method: 'POST', body: '{}' })
  must(r.status === 401, `expected 401, got ${r.status}`)
})

await check('database and data health', async () => {
  const r = await get('/api/cron?job=health')
  let j = null
  try { j = JSON.parse(r.text) } catch { /* below */ }
  must(j && Array.isArray(j.checks), `status ${r.status}, no health report`)
  for (const c of j.checks) results.push({ name: `  ${c.name}`, ok: c.ok, level: c.level, detail: '' })
  must(j.ok, 'a health check failed (see the lines below)')
})

// report
const failed = results.filter((r) => !r.ok && r.level === 'error')
const warned = results.filter((r) => !r.ok && r.level === 'warn')
const line = (r) => `${r.ok ? 'PASS' : r.level === 'warn' ? 'WARN' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`
const report = results.map(line).join('\n')
console.log(report)
if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFileSync } = await import('node:fs')
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Wanda monitor\n\n${failed.length ? `**${failed.length} failing**` : 'All good'}${warned.length ? `, ${warned.length} to look at` : ''}\n\n\`\`\`\n${report}\n\`\`\`\n`)
}
process.exit(failed.length ? 1 : 0)
