import { STORIES, FIGURES, TRAILS } from './stories.js'
import { LANDMARKS } from './landmarks.js'
import CREDITS from './postcardCredits.json'
import { awardCoins } from './rewards.js'

/**
 * The postcard album: the collection loop of Wanda World.
 *  - finish a station quiz → that place's postcard
 *  - perfect score → its archive postcards and the people linked to it
 *  - finish a story trail → the trail's special postcard + coin bonus
 * Every 8 postcards collected pays a milestone bonus once.
 */
const KEY = 'wanda_world_album'
const MILESTONE_EVERY = 8
const MILESTONE_REWARD = 400

const CULTURE = {
  eyo: { title: 'Eyo Festival', caption: 'Masquerades in flowing white parade across Lagos Island to honour the city\'s heritage.' },
  danfo: { title: 'The Danfo', caption: 'Yellow, black-striped and always in a hurry — the minibus that moves Lagos.' },
  'makoko-canoe': { title: 'Life on the Lagoon', caption: 'In Makoko, canoes are the streets and the lagoon is the road.' },
  'national-stadium-1973': { title: 'All-Africa Games, 1973', caption: 'Athletes at the starting line in Surulere\'s brand-new National Stadium.' },
  'federal-palace-1960': { title: 'Independence Banquet, 1960', caption: 'A state banquet at the Federal Palace Hotel in November 1960.' },
  'tinubu-brazilian': { title: 'The Brazilian Quarter', caption: 'Houses built by freed Africans who returned from Brazil and Cuba in the 1800s.' },
  'f-macaulay-statue': { title: 'Herbert Macaulay, in bronze', caption: 'A statue of the father of Nigerian nationalism.' },
}

const lmById = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]))

/** Every postcard in the game: { id, title, caption, kind, image, credit, landmark?, figure?, hint } */
export const POSTCARDS = (() => {
  const out = []
  const seen = new Set()
  const add = (card) => { if (!seen.has(card.id) && CREDITS[card.id]) { seen.add(card.id); out.push({ ...card, image: `/images/world/postcards/${card.id}.jpg`, credit: CREDITS[card.id] }) } }
  for (const lm of LANDMARKS) {
    const st = STORIES[lm.id]
    if (!st) continue
    st.cards.forEach((id, i) => {
      const hint = i === 0 ? `Finish the quiz at ${lm.name}` : `Score 3/3 at ${lm.name}`
      if (id === lm.id) add({ id, kind: 'place', title: lm.name, caption: lm.blurb, landmark: lm.id, hint })
      else if (CULTURE[id]) add({ id, kind: id.startsWith('f-') ? 'people' : 'archive', ...CULTURE[id], landmark: lm.id, hint })
    })
  }
  for (const [fid, f] of Object.entries(FIGURES)) {
    const places = f.landmarks.map((id) => lmById[id]?.name).filter(Boolean)
    add({ id: f.card, kind: 'people', title: f.name, caption: `${f.role} (${f.years})`, figure: fid, hint: `Score 3/3 at ${places.join(' or ')}` })
  }
  for (const t of TRAILS) if (CULTURE[t.card]) add({ id: t.card, kind: 'archive', ...CULTURE[t.card], trail: t.id, hint: `Complete the "${t.name}" trail` })
  return out
})()
export const POSTCARD_BY_ID = Object.fromEntries(POSTCARDS.map((p) => [p.id, p]))

function read() {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (a && a.cards) return { trails: {}, milestones: 0, activeTrail: null, ...a }
  } catch { /* corrupted */ }
  return { cards: {}, trails: {}, milestones: 0, activeTrail: null }
}
const write = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)) } catch { /* storage blocked */ } }

export const album = () => read()
export const hasCard = (id) => !!read().cards[id]
export const cardCount = () => Object.keys(read().cards).filter((id) => POSTCARD_BY_ID[id]).length

/** Unlock postcards; returns the ones that were new. Pays milestone bonuses. */
export function unlockCards(ids) {
  const a = read()
  const fresh = []
  for (const id of ids) {
    if (!POSTCARD_BY_ID[id] || a.cards[id]) continue
    a.cards[id] = new Date().toISOString().slice(0, 10)
    fresh.push(POSTCARD_BY_ID[id])
  }
  if (fresh.length) {
    const n = Object.keys(a.cards).length
    const due = Math.floor(n / MILESTONE_EVERY)
    if (due > a.milestones) {
      awardCoins(MILESTONE_REWARD * (due - a.milestones), 'postcard album milestone')
      a.milestones = due
      fresh.milestone = MILESTONE_REWARD
    }
    write(a)
  }
  return fresh
}

/** Postcards earned by finishing a station quiz with `correct` of `total`. */
export function cardsForQuiz(landmarkId, correct, total) {
  const st = STORIES[landmarkId]
  if (!st || correct < 1) return []
  const ids = [st.cards[0]]
  if (correct === total) {
    ids.push(...st.cards.slice(1))
    for (const fid of st.people) if (FIGURES[fid]) ids.push(FIGURES[fid].card)
  }
  return ids.filter(Boolean)
}

// ─── story trails ─────────────────────────────────────────
export function activeTrail() {
  const a = read()
  return a.activeTrail ? TRAILS.find((t) => t.id === a.activeTrail) || null : null
}
export function trailProgress(id) { return read().trails[id] || { visited: [], done: false } }
export function setActiveTrail(id) { const a = read(); a.activeTrail = id; write(a) }

/** Mark a trail stop visited. Returns { chapter, total, completed, reward, cards } or null if nothing changed. */
export function visitTrailStop(landmarkId) {
  const a = read()
  const t = a.activeTrail && TRAILS.find((x) => x.id === a.activeTrail)
  if (!t || !t.stops.includes(landmarkId)) return null
  const p = a.trails[t.id] || { visited: [], done: false }
  if (p.done || p.visited.includes(landmarkId)) return null
  // stops are told in order; only the next one counts
  if (t.stops[p.visited.length] !== landmarkId) return null
  p.visited.push(landmarkId)
  const res = { trail: t, chapter: p.visited.length, total: t.stops.length, completed: false, reward: 0, cards: [] }
  if (p.visited.length === t.stops.length) {
    p.done = true
    a.activeTrail = null
    res.completed = true
    res.reward = t.reward
  }
  a.trails[t.id] = p
  write(a)
  if (res.completed) {
    awardCoins(t.reward, `${t.name} trail`)
    res.cards = unlockCards([t.card])
  }
  return res
}

export function nextTrailStop() {
  const t = activeTrail()
  if (!t) return null
  const p = trailProgress(t.id)
  return t.stops[p.visited.length] || null
}

/** A different landmark is "postcard of the day" each day — its station pays double. */
export function featuredLandmarkId(date = new Date()) {
  const day = Math.floor(date.getTime() / 86400000)
  const pool = LANDMARKS.filter((l) => STORIES[l.id]?.cards.length)
  return pool[(day * 7919) % pool.length].id
}
