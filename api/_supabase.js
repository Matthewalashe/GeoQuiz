// Shared server-side Supabase helpers (files starting with "_" are not routes).
// Env (Vercel project settings): SUPABASE_URL (or VITE_SUPABASE_URL), SUPABASE_ANON_KEY
// (or VITE_SUPABASE_ANON_KEY), SUPABASE_SERVICE_ROLE_KEY.

export const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
const ANON = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

export const supabaseConfigured = () => !!(SUPABASE_URL && ANON && SERVICE)
/** The public key is enough for functions that check the caller themselves. */
export const anonConfigured = () => !!(SUPABASE_URL && ANON)

/** The signed-in Supabase user behind an access token, or null. */
export async function userFromToken(token) {
  if (!token) return null
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON, Authorization: `Bearer ${token}` } })
  if (!r.ok) return null
  const u = await r.json()
  return u?.id ? u : null
}

/**
 * PostgREST request with the service role, e.g.
 *   serviceRest('business_listings?id=eq.123&select=id,name')
 *   serviceRest('business_orders', { method: 'POST', body: {...} })
 * Returns parsed JSON (rows come back for writes too). Throws on failure.
 */
export async function serviceRest(path, { method = 'GET', body } = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json',
      ...(method === 'GET' ? {} : { Prefer: 'return=representation,resolution=merge-duplicates' }),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new Error(j?.message || `${method} ${path.split('?')[0]} failed (${r.status})`)
  return j
}

/** Call a database function as the visitor (public key, plus their access token if signed in). */
export async function anonRpc(name, args, token) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${token || ANON}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new Error(j?.message || `${name} failed (${r.status})`)
  return j
}

/** Call a database function with the service role. Throws on failure. */
export async function serviceRpc(name, args) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new Error(j?.message || `${name} failed (${r.status})`)
  return j
}

/** A sign-in account's email (service role, server only). */
/** Every confirmed account's email, for the server's own bulk sends. */
export async function serviceAllEmails() {
  const out = []
  for (let page = 1; page < 200; page++) {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=1000`, { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } })
    if (!r.ok) throw new Error(`Couldn't list users (${r.status})`)
    const users = (await r.json())?.users || []
    for (const u of users) if (u.email && (u.email_confirmed_at || u.confirmed_at)) out.push(u.email.toLowerCase())
    if (users.length < 1000) break
  }
  return [...new Set(out)]
}

export async function serviceUserEmail(id) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${id}`, { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } })
  if (!r.ok) return null
  const u = await r.json().catch(() => null)
  return u?.email || null
}

/** Upload a file to a storage bucket with the service role (server only). Returns the object path. */
export async function serviceUpload(bucket, path, data, contentType = 'application/octet-stream') {
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST', headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': contentType, 'x-upsert': 'true' }, body: data,
  })
  if (!r.ok) throw new Error(`upload failed (${r.status})`)
  return path
}

/** A short-lived link to a private file (server only). */
export async function serviceSignedUrl(bucket, path, seconds = 3600) {
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST', headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: seconds }),
  })
  const j = await r.json().catch(() => null)
  if (!r.ok || !j?.signedURL) throw new Error(`sign failed (${r.status})`)
  return `${SUPABASE_URL}/storage/v1${j.signedURL}`
}
