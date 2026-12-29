// Runs the Node-style (req, res) functions in /api on Cloudflare, with the same req.query, req.body and res helpers they had.
import { Buffer } from 'node:buffer'

const MAX_BODY = 5 * 1024 * 1024

function parseBody(buf, type) {
  if (!buf.length) return undefined
  if (/application\/json/i.test(type)) return JSON.parse(buf.toString('utf8'))
  if (/x-www-form-urlencoded/i.test(type)) return Object.fromEntries(new URLSearchParams(buf.toString('utf8')))
  if (/^text\//i.test(type)) return buf.toString('utf8')
  return buf
}

/** Cloudflare's own location for the visitor, under the names the API already reads. The caller can't set these. */
function headersOf(request) {
  const h = Object.fromEntries(request.headers)
  for (const k of Object.keys(h)) if (k.startsWith('x-vercel-')) delete h[k]
  const cf = request.cf || {}
  if (cf.country) h['x-vercel-ip-country'] = cf.country
  if (cf.regionCode) h['x-vercel-ip-country-region'] = cf.regionCode
  if (cf.city) h['x-vercel-ip-city'] = encodeURIComponent(cf.city)
  h.host = new URL(request.url).host
  return h
}

/** The little of a Node request the API uses: req.on('data' | 'end'), without the cost of a real stream. */
function requestOf(buf) {
  const heard = {}
  let started = false
  const req = {
    on(name, fn) {
      (heard[name] ||= []).push(fn)
      if (!started && name === 'end') {
        started = true
        queueMicrotask(() => { if (buf.length) for (const f of heard.data || []) f(buf); for (const f of heard.end) f() })
      }
      return req
    },
  }
  return req
}

export async function runNode(mod, request, url, ctx) {
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY) return new Response(null, { status: 413 })
  const buf = hasBody ? Buffer.from(await request.arrayBuffer()) : Buffer.alloc(0)
  if (buf.length > MAX_BODY) return new Response(null, { status: 413 })

  const req = requestOf(buf)
  req.method = request.method
  req.url = url.pathname + url.search
  req.headers = headersOf(request)
  req.query = {}
  for (const k of new Set(url.searchParams.keys())) { const all = url.searchParams.getAll(k); req.query[k] = all.length > 1 ? all : all[0] }
  // bodyParser: false (the payments webhook): the function reads the exact bytes itself
  if (mod.config?.api?.bodyParser !== false) {
    try { req.body = parseBody(buf, req.headers['content-type'] || '') } catch { return Response.json({ error: 'Invalid JSON' }, { status: 400 }) }
  }

  return new Promise((resolve) => {
    const headers = new Headers()
    let done = false
    const finish = (body) => {
      if (done) return
      done = true
      const bare = request.method === 'HEAD' || [204, 304].includes(res.statusCode)
      resolve(new Response(bare ? null : body ?? null, { status: res.statusCode, headers }))
    }
    const res = {
      statusCode: 200,
      get headersSent() { return done },
      status(n) { res.statusCode = n; return res },
      setHeader(k, v) { headers.delete(k); for (const x of [].concat(v)) headers.append(k, String(x)); return res },
      getHeader(k) { return headers.get(k) },
      end(body) { finish(body); return res },
      json(o) { if (!headers.has('content-type')) headers.set('content-type', 'application/json; charset=utf-8'); finish(JSON.stringify(o)); return res },
      send(body) {
        if (body && typeof body === 'object' && !(body instanceof Uint8Array)) return res.json(body)
        if (!headers.has('content-type')) headers.set('content-type', typeof body === 'string' ? 'text/html; charset=utf-8' : 'application/octet-stream')
        finish(body)
        return res
      },
      redirect(a, b) { res.statusCode = b ? a : 307; headers.set('location', b || a); finish(null); return res },
    }
    const work = Promise.resolve().then(() => mod.default(req, res)).catch((e) => {
      console.error(url.pathname, e?.stack || e)
      if (!done) { res.statusCode = 500; res.json({ error: 'Something went wrong' }) }
    })
    ctx.waitUntil(work)
  })
}
