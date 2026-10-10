import * as THREE from 'three'
import { toWorld } from './geo.js'

/**
 * Neighbourhood / district names for map views (Pin Drop, Street Detective's map,
 * the aerial menu). They only appear from high up, so they never clutter street level.
 */
const MAJOR = new Set(['city', 'town', 'island'])

export class PlaceLabels {
  constructor(labels, city) {
    this.labels = labels
    const b = city.bounds
    this.items = []
    for (const p of city.meta.places) {
      const w = toWorld(p.lat, p.lng)
      if (w.x < b.minX || w.x > b.maxX || w.z < b.minZ || w.z > b.maxZ) continue
      const major = MAJOR.has(p.cls)
      const item = labels.add({
        text: p.name, pos: new THREE.Vector3(w.x, 0, w.z), className: `ww-label--place ${major ? 'ww-label--major' : ''}`,
        maxDist: major ? 30000 : 14000, minDist: 900, view: 'main',
      })
      item.visible = false
      this.items.push(item)
    }
  }

  /** view: 'main' or 'map' (split-screen map pane). */
  setVisible(v, view = 'main') {
    for (const it of this.items) { it.visible = v; it.view = view }
  }

  dispose() { for (const it of this.items) this.labels.remove(it) }
}
