// Brand and owner verification through Dojah (files starting with "_" are not routes).
// Env: DOJAH_APP_ID, DOJAH_SECRET_KEY (and DOJAH_BASE_URL=https://sandbox.dojah.io for testing).
// Docs: https://docs.dojah.io/api-reference/business-verification/lookup-cac and .../lookup-nin
// Nothing here is saved except a summary (names, status, whether they matched, last 4 digits).

const APP_ID = process.env.DOJAH_APP_ID || ''
const SECRET = process.env.DOJAH_SECRET_KEY || ''
const BASE = (process.env.DOJAH_BASE_URL || 'https://api.dojah.io').replace(/\/$/, '')

export const kycConfigured = () => !!(APP_ID && SECRET)

async function dojah(path) {
  const r = await fetch(`${BASE}${path}`, { headers: { AppId: APP_ID, Authorization: SECRET } })
  const j = await r.json().catch(() => null)
  if (!r.ok) return { error: j?.error || j?.message || `Lookup failed (${r.status})`, status: r.status }
  return j || {}
}

// words that say nothing about which business it is
const FILLER = new Set(['ltd', 'limited', 'plc', 'nig', 'nigeria', 'enterprise', 'enterprises', 'ventures', 'venture', 'global', 'international', 'services', 'service', 'company', 'co', 'the', 'and', 'of', 'concept', 'concepts', 'resources', 'investment', 'investments', 'group', 'holdings', 'business', 'brand', 'brands', 'store', 'stores', 'shop', 'by', 'int', 'intl', 'llc', 'lp', 'llp', 'trustees', 'incorporated'])
const words = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length >= 2 && !FILLER.has(w))

/** 0..1: how much of the shorter name appears in the other ("Luxe Hide" vs "LUXE HIDE LEATHER WORKS LTD" = 1). */
export function nameScore(a, b) {
  const A = new Set(words(a)), B = new Set(words(b))
  if (!A.size || !B.size) return 0
  const shared = [...A].filter((w) => B.has(w))
  if (!shared.some((w) => w.length >= 3)) return 0
  return shared.length / Math.min(A.size, B.size)
}

const COMPANY_TYPE = { RC: 'COMPANY', BN: 'BUSINESS_NAME', IT: 'INCORPORATED_TRUSTEES' }

/**
 * Look up a registration number. Returns { found, registered_name, status, type, score } compared
 * with the names it should match (the brand's name, and for business names the owner's too).
 */
export async function checkRegistration(regType, regNumber, namesToMatch) {
  const j = await dojah(`/api/v1/kyc/cac/basic?rc_number=${encodeURIComponent(regNumber)}&company_type=${COMPANY_TYPE[regType] || 'COMPANY'}`)
  if (j.error) return { found: false, error: j.error }
  const e = j.entity || {}
  const registered = e.company_name || e.business_name || ''
  if (!registered) return { found: false }
  const score = Math.max(0, ...namesToMatch.filter(Boolean).map((n) => nameScore(n, registered)))
  return { found: true, registered_name: registered, status: e.status || null, type: e.type_of_company || null, score: Math.round(score * 100) / 100 }
}

/** Look up a NIN and compare the holder's name with the owner's. Returns { found, name_on_id, score }. */
export async function checkNin(nin, ownerName) {
  const j = await dojah(`/api/v1/kyc/nin?nin=${encodeURIComponent(nin)}`)
  if (j.error) return { found: false, error: j.error }
  const e = j.entity || {}
  const onId = [e.first_name || e.firstname, e.middle_name || e.middlename, e.last_name || e.surname || e.lastname].filter(Boolean).join(' ')
  if (!onId) return { found: false }
  // first and last name both have to be in the owner's name on Wanda
  const owner = new Set(words(ownerName))
  const first = words(e.first_name || e.firstname)[0], last = words(e.last_name || e.surname || e.lastname)[0]
  const score = first && last && owner.has(first) && owner.has(last) ? 1 : nameScore(ownerName, onId)
  return { found: true, name_on_id: onId, score: Math.round(score * 100) / 100 }
}

export const isActive = (status) => !status || /active|registered/i.test(String(status)) && !/inactive|struck|dissolved|liquidat/i.test(String(status))
