import { STORIES } from './stories.js'
import { LANDMARKS } from './landmarks.js'
import { landmarkWorld } from './common.js'
import { landmarkPhotos } from '../../lib/lagosPlaces.js'

/**
 * Everything the round games show about a landmark: real photos (used as hints, cheapest
 * first and the most telling last), the story, and the Wanda businesses around it.
 */
const BY_ID = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]))

/** Real photos of a landmark (shared with the 2D games). */
export const placePhotos = landmarkPhotos

/** Wanda businesses (and CMS ads with a location) within `radius` metres of a world point. */
export function businessesNear(engine, x, z, radius = 2500) {
  return (engine.businesses || [])
    .filter((b) => b.pos && Math.hypot(b.pos.x - x, b.pos.z - z) < radius)
    .map((b) => ({ ...b, dist: Math.hypot(b.pos.x - x, b.pos.z - z) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 4)
}

export function placeInfo(engine, id) {
  const lm = BY_ID[id]
  if (!lm) return null
  const st = STORIES[id]
  const w = landmarkWorld(lm)
  return {
    id, name: lm.name, district: lm.district, blurb: lm.blurb,
    photos: placePhotos(id),
    story: st?.story || [],
    didYouKnow: st?.didYouKnow?.[0] || null,
    timeline: st?.timeline || [],
    businesses: businessesNear(engine, w.x, w.z),
    // anyone can go: an outbound link for planning a real visit
    mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lm.name}, Lagos`)}`,
  }
}

/** Landmarks the photo-based rounds can use (need at least two photos). */
export const PHOTO_LANDMARKS = LANDMARKS.filter((l) => placePhotos(l.id).length >= 2)
