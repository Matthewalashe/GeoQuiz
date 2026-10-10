/**
 * WANDA MONEY
 *  - Wanda Coins (wallets.coins): the game currency. Earned in games, bought with Naira at
 *    ₦1 = 10 coins, spent in games. Coins never turn back into Naira.
 *  - Naira (wallets.naira): real money, added with Paystack, spent on Wanda services
 *    (coins, ads, billboards, shops). No withdrawals. Paying a business goes through
 *    Paystack straight to that business, not through this wallet.
 *
 * Signed in: the server wallet is the source of truth. Coin changes apply locally at once so
 * the UI stays snappy, then the server answers with the real balance and we reconcile to it.
 * Rewards go through wallet_reward (capped per day on the server), spending through
 * wallet_spend, top-ups only through Paystack + /api/paystack-verify.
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

/**
 * Credit the wallet. `serverAwarded: true` means the server already credits this reward
 * itself (via complete_level), so we only show it locally and then resync.
 */
export function addCoins(amount, reason = 'earned', { serverAwarded = false } = {}) {
  amount = Math.floor(amount)
  if (!(amount > 0)) return getBalance()
  const newBal = getBalance() + amount
  setBalance(newBal)
  logTransaction(amount, reason, newBal)
  announce(newBal, amount, reason)
  serverReward(amount, reason, serverAwarded).catch(() => {})
  return newBal
}

async function serverReward(amount, reason, serverAwarded) {
  const s = await serverUser()
  if (!s) return
  if (serverAwarded) {
    // give complete_level a moment to land, then take the server's figure
    setTimeout(() => { getServerBalance() }, 2500)
    return
  }
  const { data, error } = await s.supabase.rpc('wallet_reward', { p_amount: Math.min(amount, 1000), p_reason: String(reason).slice(0, 120) })
  if (error) { console.warn('wallet_reward failed:', error.message); getServerBalance(); return }
  reconcile(data?.new_balance, data?.reason === 'daily_cap' ? 'daily_cap' : 'sync')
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
  serverSpend(amount, reason).catch(() => {})
  return { success: true, balance: newBal }
}

async function serverSpend(amount, reason) {
  const s = await serverUser()
  if (!s) return
  const { data, error } = await s.supabase.rpc('wallet_spend', { p_amount: amount, p_reason: String(reason).slice(0, 120) })
  if (error || !data?.success) {
    if (error) console.warn('wallet_spend failed:', error.message)
    getServerBalance()
    return
  }
  reconcile(data.new_balance, 'sync')
}

/** After sign-out the device goes back to a fresh guest play balance. */
export function resetGuestWallet() {
  const before = getBalance()
  localStorage.removeItem(NAIRA_KEY)
  setBalance(GUEST_START)
  if (before !== GUEST_START) announce(GUEST_START, GUEST_START - before, 'signed_out')
}

export function canAfford(amount) {
  return getBalance() >= amount
}

// ── Top-ups (real money via Paystack) ──

export const TOPUP_MIN = 100
export const TOPUP_MAX = 200000
export const PAYSTACK_PUBLIC_KEY = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY || ''

/** Who is paying — top-ups need a signed-in account so the money lands in the right wallet. */
export async function topupAccount() {
  const s = await serverUser()
  return s?.email ? { userId: s.userId, email: s.email, token: s.token } : null
}

/** After Paystack reports success, have our server confirm with Paystack and credit the wallet. */
export async function confirmTopup(reference) {
  const s = await serverUser()
  if (!s) throw new Error('Please sign in again')
  const r = await fetch('/api/paystack-verify', {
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
    if (data?.reason === 'insufficient_naira') { setNaira(data.naira, 'sync'); throw new Error('Not enough Naira in your wallet — add money first') }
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

// ── Purchased Items ──

const PURCHASED_KEY = 'wanda_purchased'

export function getPurchasedItems() {
  try {
    return JSON.parse(localStorage.getItem(PURCHASED_KEY) || '[]')
  } catch {
    return []
  }
}

export function hasPurchased(itemId) {
  return getPurchasedItems().includes(itemId)
}

export function markPurchased(itemId) {
  const items = getPurchasedItems()
  if (!items.includes(itemId)) {
    items.push(itemId)
    localStorage.setItem(PURCHASED_KEY, JSON.stringify(items))
  }
}

export function purchaseItem(itemId, cost) {
  if (hasPurchased(itemId)) return { success: false, error: 'Already owned' }
  const result = spendCoins(cost, `store:${itemId}`)
  if (result.success) {
    markPurchased(itemId)
  }
  return result
}

// ── Active Items ──

const ACTIVE_KEY = 'wanda_active_items'

export function getActiveItems() {
  try {
    return JSON.parse(localStorage.getItem(ACTIVE_KEY) || '{}')
  } catch {
    return {}
  }
}

export function setActiveItem(slot, itemId) {
  const active = getActiveItems()
  active[slot] = itemId
  localStorage.setItem(ACTIVE_KEY, JSON.stringify(active))
}

export function getActiveItem(slot) {
  return getActiveItems()[slot] || null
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

export const STORE_ITEMS = [
  // ── Themes ──
  {
    id: 'theme-ocean',
    name: 'Ocean Depths',
    description: 'Cool blues and teals for a calming vibe',
    category: 'theme',
    price: 150,
 emoji: '',
    preview: 'linear-gradient(135deg, #0077b6, #00b4d8, #90e0ef)',
  },
  {
    id: 'theme-sunset',
    name: 'Lagos Sunset',
    description: 'Warm oranges and pinks inspired by Lagos sunsets',
    category: 'theme',
    price: 150,
 emoji: '',
    preview: 'linear-gradient(135deg, #ff6b35, #f7931e, #ffcd3c)',
  },
  {
    id: 'theme-forest',
    name: 'Rainforest',
    description: 'Deep greens for nature lovers',
    category: 'theme',
    price: 150,
 emoji: '',
    preview: 'linear-gradient(135deg, #1b4332, #2d6a4f, #52b788)',
  },
  {
    id: 'theme-royal',
    name: 'Royal Purple',
    description: 'Premium purple and gold aesthetic',
    category: 'theme',
    price: 250,
 emoji: '',
    preview: 'linear-gradient(135deg, #7b2cbf, #9d4edd, #c77dff)',
  },
  {
    id: 'theme-neon',
    name: 'Neon Nights',
    description: 'Cyberpunk-inspired neon glow',
    category: 'theme',
    price: 300,
 emoji: '',
    preview: 'linear-gradient(135deg, #ff006e, #8338ec, #3a86ff)',
  },

  // ── Power-ups ──
  {
    id: 'powerup-extra-time',
    name: 'Time Extender',
    description: '+10 seconds per question (5 uses)',
    category: 'powerup',
    price: 75,
 emoji: '',
    uses: 5,
    consumable: true,
  },
  {
    id: 'powerup-fifty-fifty',
    name: '50/50 Eliminator',
    description: 'Remove 2 wrong answers (5 uses)',
    category: 'powerup',
    price: 100,
 emoji: '',
    uses: 5,
    consumable: true,
  },
  {
    id: 'powerup-double-xp',
    name: 'Double XP Boost',
    description: '2x XP for your next 3 games',
    category: 'powerup',
    price: 120,
 emoji: '',
    uses: 3,
    consumable: true,
  },
  {
    id: 'powerup-streak-shield',
    name: 'Streak Shield',
    description: 'Protect your streak from 1 wrong answer',
    category: 'powerup',
    price: 80,
 emoji: '',
    uses: 3,
    consumable: true,
  },
  {
    id: 'powerup-extra-life',
    name: 'Extra Life Pack',
    description: '+1 life in FlagStack (3 uses)',
    category: 'powerup',
    price: 90,
 emoji: '',
    uses: 3,
    consumable: true,
  },

  // ── Profile Badges ──
  {
    id: 'badge-explorer',
    name: 'Explorer Badge',
    description: 'Show off your adventurous spirit',
    category: 'badge',
    price: 50,
 emoji: '',
  },
  {
    id: 'badge-champion',
    name: 'Champion Badge',
    description: 'For the competitive players',
    category: 'badge',
    price: 100,
 emoji: '',
  },
  {
    id: 'badge-scholar',
    name: 'Scholar Badge',
    description: 'Knowledge is your superpower',
    category: 'badge',
    price: 75,
 emoji: '',
  },
  {
    id: 'badge-flame',
    name: 'Flame Badge',
    description: 'You\'re on fire!',
    category: 'badge',
    price: 125,
 emoji: '',
  },
  {
    id: 'badge-crown',
    name: 'Crown Badge',
    description: 'Royalty status unlocked',
    category: 'badge',
    price: 200,
 emoji: '',
  },
  {
    id: 'badge-star',
    name: 'All-Star Badge',
    description: 'The cream of the crop',
    category: 'badge',
    price: 300,
 emoji: '',
  },
]

export function getStoreByCategory() {
  const cats = {}
  for (const item of STORE_ITEMS) {
    if (!cats[item.category]) cats[item.category] = []
    cats[item.category].push(item)
  }
  return cats
}
