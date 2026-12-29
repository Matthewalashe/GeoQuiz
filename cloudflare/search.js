// What Google and Bing get: the app's own page, with this page's title, description, words, links and structured data
// already in it (from api/_read.js, the same facts the app shows). The app then loads over it as it does for everyone.
// If the data is slow or away they get the plain app, exactly as before.
import { readParts } from '../api/_read.js'

const SEARCH = /googlebot|google-inspectiontool|storebot-google|bingbot|duckduckbot|yandex|slurp|seznambot/i
const WAIT = 4000

export async function searchPage(request, url, env, path) {
  if (!SEARCH.test(request.headers.get('user-agent') || '')) return null
  let timer
  try {
    const [page, shell] = await Promise.all([
      Promise.race([readParts(path, url.searchParams), new Promise((_, no) => { timer = setTimeout(() => no(new Error('slow')), WAIT) })]),
      env.ASSETS.fetch(new Request(new URL('/index.html', url.origin))),
    ])
    if (page === undefined || shell.status !== 200) return null
    let html = await shell.text()
    const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache, must-revalidate', vary: 'User-Agent' }
    if (page === null) {
      // that place, event or film isn't on Wanda: say so, instead of a page that looks like Home
      html = html.replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex">')
      return new Response(html, { status: 404, headers })
    }
    const put = (re, text) => { html = html.replace(re, () => text) }
    put(/<title>[^<]*<\/title>/, `<title>${page.title}</title>\n    <link rel="canonical" href="${page.url}" />\n    <meta property="og:url" content="${page.url}" />`)
    for (const k of ['name="description"', 'property="og:description"', 'name="twitter:description"']) put(new RegExp(`<meta ${k}[^>]*>`), `<meta ${k} content="${page.description}" />`)
    for (const k of ['property="og:title"', 'name="twitter:title"']) put(new RegExp(`<meta ${k}[^>]*>`), `<meta ${k} content="${page.title}" />`)
    if (page.image) for (const k of ['property="og:image"', 'name="twitter:image"']) put(new RegExp(`<meta ${k}[^>]*>`), `<meta ${k} content="${page.image}" />`)
    if (path !== '/') put('</head>', `${page.ld.join('\n').replaceAll('<script type="application/ld+json">', '<script type="application/ld+json" data-server-ld>')}\n  </head>`)
    const from = html.indexOf('<main class="seo-fallback"'), to = html.indexOf('</main>', from)
    if (from > 0 && to > from) html = `${html.slice(0, from)}<div class="seo-fallback" style="max-width:720px;margin:0 auto;padding:24px 16px;line-height:1.6">${page.body}</div>${html.slice(to + 7)}`
    return new Response(request.method === 'HEAD' ? null : html, { status: 200, headers })
  } catch (e) {
    console.warn('search page', path, e?.message)
    return null
  } finally { clearTimeout(timer) }
}
