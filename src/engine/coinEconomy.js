/**
 * WANDA WALLET
 * Naira (wallets.naira): real money, added through checkout, spent on Wanda services
 * (ads, billboards, shops). No withdrawals. The server wallet is the source of truth;
 * the last known balance is kept on the device so screens show it at once.
 */

const NAIRA_KEY = 'wanda_naira'

/** Last known Naira balance (signed-in users only; refreshed from the server). */
export function getNaira() {
  return parseInt(localStorage.getItem(NAIRA_KEY) || '0', 10)
}

function setNaira(n, reason) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return
  const before = getNaira()
  localStorage.setItem(NAIRA_KEY, String(Math.max(0, n)))
  if (before !== n) window.dispatchEvent(new CustomEvent('wanda:wallet-changed', { detail: { naira: n, reason: reason || 'naira' } }))
}

/** Supabase client + signed-in user id, or null for guests / no backend. */
async function serverUser() {
  try {
    const { supabase } = await import('../lib/supabase.js')
    if (!supabase) return null
    const { data: { session } } = await supabase.auth.getSession()
    return session?.user?.id ? { supabase, userId: session.user.id, email: session.user.email, token: session.access_token } : null
  } catch {
    return null
  }
}

/** Fetch the server wallet (signed in) and keep the local figure in step. */
export async function getServerBalance() {
  const s = await serverUser()
  if (!s) return getNaira()
  try {
    const { data, error } = await s.supabase.from('wallets').select('naira').eq('user_id', s.userId).maybeSingle()
    if (error) throw error
    setNaira(data?.naira ?? 0, 'sync')
  } catch (e) {
    console.warn('Wallet sync failed:', e.message)
  }
  return getNaira()
}

/** After sign-out the device forgets the last balance and any old coin keys. */
export function resetWallet() {
  for (const k of [NAIRA_KEY, 'wanda_coins', 'wanda_coin_tx', 'wanda_guest_earned']) {
    try { localStorage.removeItem(k) } catch { /* storage blocked */ }
  }
}

// ── Top-ups (real money via Flutterwave) ──

export const TOPUP_MIN = 100
export const TOPUP_MAX = 200000

/** Who is paying, top-ups need a signed-in account so the money lands in the right wallet. */
export async function topupAccount() {
  const s = await serverUser()
  return s?.email ? { userId: s.userId, email: s.email, token: s.token } : null
}

/** After the checkout reports success, have our server confirm with Flutterwave and credit the wallet. */
export async function confirmTopup(reference) {
  const s = await serverUser()
  if (!s) throw new Error('Please sign in again')
  const r = await fetch('/api/wallet-verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` },
    body: JSON.stringify({ reference }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !j.ok) throw new Error(j.error || 'Could not confirm the payment')
  if (typeof j.balance === 'number') setNaira(j.balance, 'topup')
  else await getServerBalance()
  return j
}
