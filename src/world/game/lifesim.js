import { payCoins, awardCoins, refreshBalance } from './rewards.js'
import { getBalance } from '../../engine/coinEconomy.js'

/**
 * City life in Explore: energy you spend walking and running, shops that sell food, drinks,
 * medicine, clothes and haircuts, and jobs that pay. Everything costs or earns Wanda Coins.
 */
const KEY = 'wanda_world_life'
const today = () => new Date().toISOString().slice(0, 10)
export const JOB_DAILY_CAP = 1200 // coins — job earnings are capped per day

function read() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (s) return { energy: 100, wardrobe: { cap: 0xc8312b, shirt: 0x0e8c6c }, owned: [], jobs: { date: today(), earned: 0, done: 0 }, ...s }
  } catch { /* corrupted */ }
  return { energy: 100, wardrobe: { cap: 0xc8312b, shirt: 0x0e8c6c }, owned: [], jobs: { date: today(), earned: 0, done: 0 } }
}
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage blocked */ } }

export const lifeState = () => read()

/** Explore keeps energy in memory while playing and saves it every few seconds. */
export function saveEnergy(v) {
  const s = read()
  s.energy = Math.max(0, Math.min(100, v))
  write(s)
}

// ── shop catalogues ──────────────────────────────────────
// effect: energy (+), wahala (−), or a wardrobe change; real items for Wanda businesses come from their listing
export const CATALOG = {
  food: [
    { id: 'jollof', name: 'Jollof rice & chicken', price: 80, energy: 45, note: '+45 energy' },
    { id: 'suya', name: 'Suya (one stick)', price: 50, energy: 25, note: '+25 energy' },
    { id: 'puff', name: 'Puff-puff (5 pieces)', price: 20, energy: 10, note: '+10 energy' },
    { id: 'zobo', name: 'Chilled zobo', price: 20, energy: 8, wahala: 8, note: '+8 energy · calms you' },
    { id: 'amala', name: 'Amala & ewedu', price: 70, energy: 40, note: '+40 energy' },
  ],
  provisions: [
    { id: 'water', name: 'Sachet water', price: 10, energy: 6, note: '+6 energy' },
    { id: 'gala', name: 'Sausage roll', price: 20, energy: 12, note: '+12 energy' },
    { id: 'malt', name: 'Malt drink', price: 30, energy: 15, wahala: 5, note: '+15 energy' },
    { id: 'biscuit', name: 'Biscuits', price: 20, energy: 9, note: '+9 energy' },
  ],
  pharmacy: [
    { id: 'para', name: 'Paracetamol', price: 30, wahala: 15, note: 'Eases the headache · −15 wahala' },
    { id: 'ors', name: 'Oral rehydration salts', price: 40, energy: 30, note: '+30 energy' },
    { id: 'plaster', name: 'Plasters & antiseptic', price: 20, energy: 5, note: 'For the scrapes' },
  ],
  fashion: [
    { id: 'cap-gold', name: 'Gold fila cap', price: 150, wear: { cap: 0xf5c518 }, note: 'Wear it in Wanda World' },
    { id: 'cap-blue', name: 'Blue fila cap', price: 150, wear: { cap: 0x1d5aa8 }, note: 'Wear it in Wanda World' },
    { id: 'shirt-red', name: 'Red ankara shirt', price: 250, wear: { shirt: 0xc8312b }, note: 'Made in Nigeria' },
    { id: 'shirt-purple', name: 'Purple ankara shirt', price: 250, wear: { shirt: 0x7b3fa0 }, note: 'Made in Nigeria' },
    { id: 'shirt-gold', name: 'Gold ankara shirt', price: 250, wear: { shirt: 0xe0a800 }, note: 'Made in Nigeria' },
  ],
  salon: [
    { id: 'cut', name: 'Fresh haircut', price: 60, wahala: 25, note: 'Look sharp · −25 wahala' },
    { id: 'shave', name: 'Shave & hot towel', price: 40, wahala: 15, note: '−15 wahala' },
  ],
}

/**
 * Buy an item. Returns { ok, reason?, applied } — applied effects are reported so the game
 * can update meters; wardrobe items are kept forever once bought.
 */
export function buyItem(item) {
  const s = read()
  if (item.wear && s.owned.includes(item.id)) {
    Object.assign(s.wardrobe, item.wear)
    write(s)
    return { ok: true, applied: { wear: item.wear }, free: true }
  }
  if (getBalance() < item.price) return { ok: false, reason: `You need ${item.price} coins` }
  if (!payCoins(item.price, item.name)) return { ok: false, reason: 'Payment failed' }
  if (item.energy) s.energy = Math.min(100, s.energy + item.energy)
  if (item.wear) { s.owned.push(item.id); Object.assign(s.wardrobe, item.wear) }
  write(s)
  return { ok: true, applied: { energy: item.energy || 0, wahala: item.wahala || 0, wear: item.wear || null } }
}

// ── jobs ─────────────────────────────────────────────────
export const JOBS = {
  danfo: { name: 'Danfo run', icon: '🚐', blurb: 'Pick up passengers at the bus stop and get them to their stop — on time, no crashes.', needs: 'drive', base: 100 },
  dispatch: { name: 'Dispatch delivery', icon: '📦', blurb: 'Collect an order from a shop and deliver it across town before the time runs out.', needs: null, base: 80 },
  guide: { name: 'Tour guide', icon: '🧭', blurb: 'A visitor wants to see a landmark. Take them there and tell them its story.', needs: null, base: 120 },
}

export function jobsToday() {
  const s = read()
  if (s.jobs.date !== today()) { s.jobs = { date: today(), earned: 0, done: 0 }; write(s) }
  return s.jobs
}

/** Pay for a finished job, within today's cap. Returns coins actually paid. */
export function payJob(amount, label) {
  const s = read()
  if (s.jobs.date !== today()) s.jobs = { date: today(), earned: 0, done: 0 }
  const pay = Math.max(0, Math.min(Math.round(amount), JOB_DAILY_CAP - s.jobs.earned))
  s.jobs.earned += pay
  s.jobs.done++
  write(s)
  if (pay) awardCoins(pay, label)
  refreshBalance()
  return pay
}
