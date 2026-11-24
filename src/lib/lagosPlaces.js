// Lagos landmarks shared by Wanda World and the 2D games (GeoQuiz, PostCards, Pin Drop, Trivia):
// real coordinates, a one-line blurb, credited Wikimedia photos and two quiz questions each.
// Pure data: importing this never pulls in the 3D engine.
import { LANDMARKS } from '../world/game/landmarks.js'
import { STORIES } from '../world/game/stories.js'
import POSTCARD_CREDITS from '../world/game/postcardCredits.json'
import HINT_CREDITS from '../world/game/hintCredits.json'

/** Up to four real photos of a landmark, the least telling first (they double as hints). */
export function landmarkPhotos(id) {
  const hints = Object.keys(HINT_CREDITS).filter((k) => /-\d+$/.test(k) && k.slice(0, k.lastIndexOf('-')) === id)
    .sort().map((k) => ({ src: `/images/world/hints/${k}.jpg`, credit: HINT_CREDITS[k] }))
  const cards = (STORIES[id]?.cards || []).filter((c) => POSTCARD_CREDITS[c] && !c.startsWith('f-'))
    .map((c) => ({ src: `/images/world/postcards/${c}.jpg`, credit: POSTCARD_CREDITS[c] }))
  return [...hints, ...cards].slice(0, 4)
}

/** Every landmark with its photos; `postcard` is the clearest shot (its album card, when it has one). */
export const LAGOS_PLACES = LANDMARKS.map((l) => {
  const photos = landmarkPhotos(l.id)
  return {
    id: l.id, name: l.name, lat: l.lat, lng: l.lng, district: l.district, blurb: l.blurb,
    photos, postcard: photos[photos.length - 1] || null,
    card: POSTCARD_CREDITS[l.id] ? l.id : null, // album postcard id
    story: STORIES[l.id]?.story?.[0] || null,
    didYouKnow: STORIES[l.id]?.didYouKnow?.[0] || null,
  }
})
const BY_NAME = new Map(LAGOS_PLACES.map((p) => [norm(p.name), p]))

function norm(s) { return String(s || '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim() }

/** The landmark a place name refers to (exact, or one name containing the other), or null. */
export function placeByName(name) {
  const n = norm(name)
  if (!n) return null
  if (BY_NAME.has(n)) return BY_NAME.get(n)
  for (const [k, p] of BY_NAME) if (k.length > 5 && n.length > 5 && (k.includes(n) || n.includes(k))) return p
  return null
}

const PARA = String.fromCharCode(10, 10) // a blank line between the fact and the story

/** Trivia from the landmark quiz stations (and, since Wanda World was shelved, its story
 *  questions too), each with a photo of the place. */
const STATION_QS = (l) => [...(l.q || []), ...(STORIES[l.id]?.more || [])]
  .filter((q, i, all) => all.findIndex((x) => x.q === q.q) === i)
export const LANDMARK_TRIVIA = LANDMARKS.flatMap((l) => STATION_QS(l).map((q, i) => ({
  id: `lm-${l.id}-${i}`, type: 'trivia', category: 'landmarks', difficulty: i ? 'medium' : 'easy',
  question: q.q, correct: q.o[q.a], options: q.o,
  // the answer's fact, then the place's story, so every answer teaches something
  funFact: [q.fact, STORIES[l.id]?.story?.[0]].filter(Boolean).join(PARA),
  image: LAGOS_PLACES.find((p) => p.id === l.id)?.postcard?.src || null, place: l.id,
})))

/** GeoQuiz questions for every landmark ("Where is…?"), with the blurb as the hint. */
export const LANDMARK_MAP_QUESTIONS = LAGOS_PLACES.map((p) => ({
  id: `wl-${p.id}`, category: 'landmarks', categoryLabel: 'Landmarks', difficulty: 'intermediate', region: 'lagos',
  question: `Where is ${p.name}?`, hint: p.blurb,
  answer: { lat: p.lat, lng: p.lng, name: p.name, description: p.blurb },
  funFact: [p.story, p.didYouKnow && `Did you know? ${p.didYouKnow}`].filter(Boolean).join(PARA) || p.blurb,
}))
