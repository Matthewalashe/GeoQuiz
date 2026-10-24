/**
 * WANDA MONEY
 *  - Wanda Coins (wallets.coins): the game currency. Earned in games, bought with Naira at
 *    ₦1 = 10 coins, spent in games. Coins never turn back into Naira.
 *  - Naira (wallets.naira): real money, added with Flutterwave, spent on Wanda services
 *    (coins, ads, billboards, shops). No withdrawals. Paying a business goes through
 *    Flutterwave straight to that business, not through this wallet.
 *
 * Signed in: the server wallet is the source of truth. Coin changes apply locally at once so
 * the UI stays snappy, then the server answers with the real balance and we reconcile to it.
 * Rewards go through wallet_reward (capped per day on the server), spending through
 * wallet_spend, top-ups only through Flutterwave + /api/wallet-verify.
 *
 * Guests: a local play balance of coins that is replaced by the server balance on sign-in.
 */

const STORAGE_KEY = 'wanda_coins'
const TX_KEY = 'wanda_coin_tx'
const NAIRA_KEY = 'wanda_naira'
const GUEST_START = 1000
export const COINS_PER_NAIRA = 10

// ── Wallet ──

export function getBalance() {
  return parseInt(localStorage.getItem(STORAGE_KEY) || String(GUEST_START), 10)
}

function setBalance(amount) {
  localStorage.setItem(STORAGE_KEY, String(Math.max(0, amount)))
}

function announce(coins, delta, reason) {
  window.dispatchEvent(new CustomEvent('wanda:wallet-changed', { detail: { coins, delta, reason, naira: getNaira() } }))
}

/** Last known Naira balance (signed-in users only; refreshed from the server). */
export function getNaira() {
  return parseInt(localStorage.getItem(NAIRA_KEY) || '0', 10)
}

function setNaira(n, reason) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return
  const before = getNaira()
  localStorage.setItem(NAIRA_KEY, String(Math.max(0, n)))
  if (before !== n) announce(getBalance(), 0, reason || 'naira')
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

/** Adopt the server's figure as the local balance. */
function reconcile(serverBalance, reason) {
  if (typeof serverBalance !== 'number' || !Number.isFinite(serverBalance)) return
  const before = getBalance()
  if (before === serverBalance) return
  setBalance(serverBalance)
  announce(serverBalance, serverBalance - before, reason || 'sync')
}

/** Fetch the server wallet (signed in) and sync the local balance to it. */
export async function getServerBalance() {
  const s = await serverUser()
  if (!s) return getBalance()
  if (pending > 0 || rewardBatch > 0) { flushRewards(); await chain; if (pending > 0 || rewardBatch > 0) return getBalance() }
  try {
    const { data, error } = await s.supabase.from('wallets').select('coins, naira').eq('user_id', s.userId).maybeSingle()
    if (error) throw error
    setNaira(data?.naira ?? 0, 'sync')
    reconcile(data?.coins ?? 0, 'sync')
  } catch (e) {
    console.warn('Wallet sync failed, using local balance:', e.message)
  }
  return getBalance()
}

// ── Talking to the server wallet ──
// Every coin change goes into one queue so the server sees them in the order they happened.
// Small rewards (street pickups) are added up and sent together. The counter only adopts the
// server's figure once nothing is waiting, so an older reply can never undo a newer pickup.
let chain = Promise.resolve()
let pending = 0           // operations queued or in flight
let rewardBatch = 0       // reward coins not sent yet
let rewardReasons = []
let rewardTimer = null
const GUEST_EARNED_KEY = 'wanda_guest_earned'

function enqueue(op) {
  pending++
  chain = chain.then(op).catch((e) => console.warn('wallet:', e?.message || e)).finally(() => { pending-- })
  return chain
}

/** Adopt the server balance only when this was the last thing in the queue. */
function settle(serverBalance, reason) {
  if (pending <= 1 && rewardBatch === 0) reconcile(serverBalance, reason)
}

function flushRewards() {
  clearTimeout(rewardTimer); rewardTimer = null
  if (!rewardBatch) return
  const amount = rewardBatch
  const reason = rewardReasons.length === 1 ? rewardReasons[0] : `${rewardReasons[0]} and ${rewardReasons.length - 1} more`
  rewardBatch = 0; rewardReasons = []
  enqueue(async () => {
    const s = await serverUser()
    if (!s) { addGuestEarned(amount); return }
    let left = amount, last = null
    while (left > 0) {
      const part = Math.min(left, 1000) // the server takes at most 1,000 per call
      const { data, error } = await s.supabase.rpc('wallet_reward', { p_amount: part, p_reason: String(reason).slice(0, 120) })
      if (error) { console.warn('wallet_reward failed:', error.message); last = null; break }
      last = data
      left -= part
      if (data?.reason === 'daily_cap') break
    }
    if (last && typeof last.new_balance === 'number') settle(last.new_balance, last.reason === 'daily_cap' ? 'daily_cap' : 'sync')
    else if (pending <= 1 && !rewardBatch) await syncFromServer(s)
  })
}

async function syncFromServer(s) {
  const { data, error } = await s.supabase.from('wallets').select('coins, naira').eq('user_id', s.userId).maybeSingle()
  if (error) return
  setNaira(data?.naira ?? 0, 'sync')
  reconcile(data?.coins ?? 0, 'sync')
}

function addGuestEarned(n) {
  try { localStorage.setItem(GUEST_EARNED_KEY, String((parseInt(localStorage.getItem(GUEST_EARNED_KEY) || '0', 10) || 0) + n)) } catch { /* storage blocked */ }
}

/**
 * Coins won while signed out are kept on this device; when the player signs in they go into
 * the account (the server's daily reward cap still applies).
 */
export function claimGuestCoins() {
  let earned = 0
  try { earned = parseInt(localStorage.getItem(GUEST_EARNED_KEY) || '0', 10) || 0; localStorage.removeItem(GUEST_EARNED_KEY) } catch { /* storage blocked */ }
  if (earned > 0) { rewardBatch += earned; rewardReasons.push('coins won before signing in'); flushRewards() }
  return earned
}

/**
 * Credit the wallet. Shows at once; the server is told shortly after (rewards within about a
 * second are sent together). `serverAwarded: true` means the server already credited it
 * (complete_level), so we only show it and then take the server's figure.
 */
export function addCoins(amount, reason = 'earned', { serverAwarded = false } = {}) {
  amount = Math.floor(amount)
  if (!(amount > 0)) return getBalance()
  const newBal = getBalance() + amount
  setBalance(newBal)
  logTransaction(amount, reason, newBal)
  announce(newBal, amount, reason)
  if (serverAwarded) {
    setTimeout(() => enqueue(async () => { const s = await serverUser(); if (s && pending <= 1 && !rewardBatch) await syncFromServer(s) }), 2500)
    return newBal
  }
  rewardBatch += amount
  if (!rewardReasons.includes(reason)) rewardReasons.push(reason)
  clearTimeout(rewardTimer)
  rewardTimer = setTimeout(flushRewards, rewardBatch >= 1000 ? 0 : 1200)
  return newBal
}

export function spendCoins(amount, reason = 'purchase') {
  amount = Math.ceil(amount)
  const bal = getBalance()
  if (!(amount > 0)) return { success: true, balance: bal }
  if (bal < amount) return { success: false, balance: bal, error: 'Not enough coins' }
  const newBal = bal - amount
  setBalance(newBal)
  logTransaction(-amount, reason, newBal)
  announce(newBal, -amount, reason)
  flushRewards() // earlier rewards reach the server before this spend
  enqueue(async () => {
    const s = await serverUser()
    if (!s) return
    const { data, error } = await s.supabase.rpc('wallet_spend', { p_amount: amount, p_reason: String(reason).slice(0, 120) })
    if (error || !data?.success) {
      if (error) console.warn('wallet_spend failed:', error.message)
      if (pending <= 1 && !rewardBatch) await syncFromServer(s)
      return
    }
    settle(data.new_balance, 'sync')
  })
  return { success: true, balance: newBal }
}

// send any waiting rewards before the page goes away
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushRewards)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushRewards() })
}

/** After sign-out the device goes back to a fresh guest play balance. */
export function resetGuestWallet() {
  const before = getBalance()
  localStorage.removeItem(NAIRA_KEY)
  try { localStorage.removeItem(GUEST_EARNED_KEY) } catch { /* storage blocked */ }
  setBalance(GUEST_START)
  if (before !== GUEST_START) announce(GUEST_START, GUEST_START - before, 'signed_out')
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

/** Turn Naira into Wanda Coins (one way). Returns { coinsAdded, naira, coins }. */
export async function buyCoins(naira) {
  const s = await serverUser()
  if (!s) throw new Error('Sign in to buy coins')
  const { data, error } = await s.supabase.rpc('buy_coins', { p_naira: Math.floor(naira) })
  if (error) throw new Error(error.message)
  if (!data?.success) {
    if (data?.reason === 'insufficient_naira') { setNaira(data.naira, 'sync'); throw new Error('Not enough Naira in your wallet, add money first') }
    throw new Error('Could not buy coins right now')
  }
  setNaira(data.naira, 'buy_coins')
  logTransaction(data.coins_added, `Bought with ₦${naira}`, data.coins)
  reconcile(data.coins, 'buy_coins')
  return { coinsAdded: data.coins_added, naira: data.naira, coins: data.coins }
}

// ── Transactions ──

function logTransaction(amount, reason, balanceAfter) {
  const txs = getTransactions()
  txs.push({
    amount,
    reason,
    balanceAfter,
    timestamp: Date.now(),
  })
  // Keep last 100 transactions
  const trimmed = txs.slice(-100)
  localStorage.setItem(TX_KEY, JSON.stringify(trimmed))
}

export function getTransactions() {
  try {
    return JSON.parse(localStorage.getItem(TX_KEY) || '[]')
  } catch {
    return []
  }
}

// ── Game Reward Calculator ──

export function calculateGameReward(score, maxScore) {
  let pct = 0
  if (maxScore !== undefined && maxScore > 0) {
    pct = score / maxScore
  } else if (typeof score === 'number') {
    // Single-argument: treat as percentage (e.g. 85 = 85%)
    pct = score > 1 ? score / 100 : score
  }
  if (pct >= 0.9) return 50
  if (pct >= 0.7) return 30
  if (pct >= 0.5) return 15
  if (pct >= 0.3) return 10
  return 5
}

// ── Store Catalog ──

