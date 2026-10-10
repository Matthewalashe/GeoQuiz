import * as THREE from 'three'
import { toWorld } from './geo.js'
import { workshopGeometry, showroomGeometry, modelMaterial } from './models.js'

/**
 * Everyday places the driving loop sends players to after a crash:
 *   mechanic  — roadside workshops (generated along the road network, like Lagos "mechanic villages")
 *   showroom  — car dealers (OSM car shops + a few named showrooms)
 *   food / lounge — places to cool off (OSM restaurants, cafés, bars)
 *   fuel, police — from OSM
 * Mechanics and showrooms get 3D models; everything gets a label when the player is close.
 */
export const SERVICE_META = {
  mechanic: { icon: '🔧', label: 'Mechanic', color: '#f5c518' },
  showroom: { icon: '🚘', label: 'Car showroom', color: '#3a6df0' },
  food: { icon: '🍲', label: 'Food spot', color: '#e07b2e' },
  lounge: { icon: '🥤', label: 'Lounge', color: '#7b3fa0' },
  fuel: { icon: '⛽', label: 'Filling station', color: '#14a3a6' },
  police: { icon: '👮', label: 'Police', color: '#1d5aa8' },
}

const MECHANIC_NAMES = ['Alhaji Musa Motors', 'Mama Tunde Mechanic Workshop', 'Oluwaseun Auto Works', 'Chukwudi & Sons Panel Beaters', 'God\'s Time Mechanic Village', 'Baba Ijebu Rewire & Vulcanizer', 'Emeka Brake & Clutch', 'Iya Basira Auto Care', 'Senior Man Motors', 'No Wahala Auto Clinic', 'Kunle Engine Doctor', 'Bros Ade Spray & Panel', 'Okafor Gearbox Specialist', 'Ibrahim Tyre & Alignment', 'Jesus Is Lord Auto Works', 'Eko Mechanic Village']
const SHOWROOMS = [
  { name: 'Wanda Motors · Victoria Island', lat: 6.4296, lng: 3.4214 },
  { name: 'Ikoyi Auto Gallery', lat: 6.4489, lng: 3.4333 },
  { name: 'Ojuelegba Auto Plaza', lat: 6.5065, lng: 3.3655 },
]

function signTexture(text, sub, color) {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 112
  const g = c.getContext('2d')
  g.fillStyle = color; g.fillRect(0, 0, 512, 112)
  g.fillStyle = '#0f1419'; g.font = '800 40px system-ui, sans-serif'; g.textAlign = 'center'
  let size = 40
  while (g.measureText(text).width > 480 && size > 22) { size -= 2; g.font = `800 ${size}px system-ui, sans-serif` }
  g.fillText(text, 256, 56)
  g.font = '600 24px system-ui, sans-serif'; g.fillStyle = 'rgba(15,20,25,.75)'
  g.fillText(sub, 256, 92)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export class Services {
  constructor(scene, city, labels) {
    this.city = city
    this.labels = labels
    this.group = new THREE.Group()
    scene.add(this.group)
    this.points = []
    const b = city.bounds
    const inside = (w) => w.x > b.minX && w.x < b.maxX && w.z > b.minZ && w.z < b.maxZ
    // OSM services
    for (const [name, kind, lat, lng] of city.meta.services || []) {
      const w = toWorld(lat, lng)
      if (!inside(w)) continue
      if (kind === 'garage') this.points.push({ kind: 'showroom', name: name || 'Auto dealer', x: w.x, z: w.z, osm: true })
      else if (SERVICE_META[kind]) this.points.push({ kind, name: name || SERVICE_META[kind].label, x: w.x, z: w.z, osm: true })
    }
    for (const s of SHOWROOMS) {
      const w = toWorld(s.lat, s.lng)
      let spot = this._roadside(city.nearestRoadPoint(w.x, w.z, 4, 400), 10)
      let seed = 77
      const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
      for (let t = 0; !spot && t < 10; t++) spot = this._roadside(city.randomRoadPoint(rnd, { maxCls: 4, near: w, radius: 350, allowBridge: false }), 10)
      if (spot) this.points.push({ kind: 'showroom', name: s.name, ...spot, model: 'showroom' })
    }
    this._generateMechanics()
    this._buildModels()
    this.labelPool = []
    this.timer = 0
    this.visible = false
  }

  /**
   * A plot beside a road point for a model of radius `clear`: set back past the kerb, on dry land,
   * clear of buildings and of every other road. Faces the road. Null if neither side fits.
   */
  _roadside(r, clear) {
    if (!r) return null
    const half = [10, 8, 6.5, 5, 4, 3][r.line?.cls ?? 3] ?? 4
    const off = half + 2.5 + clear
    const nx = Math.cos(r.heading), nz = -Math.sin(r.heading)
    for (const side of [1, -1]) {
      const x = r.x + nx * off * side, z = r.z + nz * off * side
      const corners = [[0, 0], [clear, clear], [-clear, clear], [clear, -clear], [-clear, -clear]]
      if (corners.some(([dx, dz]) => this.city.isWater(x + dx, z + dz) || this.city.insideBuilding(x + dx, z + dz))) continue
      const road = this.city.nearestRoadPoint(x, z, 6, 60)
      if (road && Math.hypot(road.x - x, road.z - z) < clear + half + 1) continue
      return { x, z, rot: Math.atan2(r.x - x, r.z - z) }
    }
    return null
  }

  /** One roadside workshop per ~900 m cell, placed deterministically. */
  _generateMechanics() {
    const b = this.city.bounds
    let seed = 4242
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
    let n = 0
    for (let x = b.minX + 450; x < b.maxX; x += 900) {
      for (let z = b.minZ + 450; z < b.maxZ; z += 900) {
        for (let tries = 0; tries < 6; tries++) {
          const r = this.city.randomRoadPoint(rnd, { maxCls: 4, near: { x, z }, radius: 420, allowBridge: false })
          if (!r || r.line.cls < 2) continue
          const spot = this._roadside(r, 5.5)
          if (!spot) continue
          this.points.push({ kind: 'mechanic', name: MECHANIC_NAMES[n++ % MECHANIC_NAMES.length], ...spot, model: 'workshop' })
          break
        }
      }
    }
  }

  _buildModels() {
    const mat = modelMaterial({ roughness: 0.8 })
    const geos = { workshop: workshopGeometry(), showroom: showroomGeometry() }
    const signGeo = { workshop: new THREE.PlaneGeometry(5, 0.95), showroom: new THREE.PlaneGeometry(5.8, 1.2) }
    for (const p of this.points) {
      if (!p.model) continue
      const m = new THREE.Mesh(geos[p.model], mat)
      m.position.set(p.x, 0, p.z); m.rotation.y = p.rot || 0
      m.castShadow = true; m.receiveShadow = true
      m.visible = false
      this.group.add(m)
      const meta = SERVICE_META[p.kind]
      const sign = new THREE.Mesh(signGeo[p.model], new THREE.MeshBasicMaterial({ map: signTexture(p.name, p.kind === 'mechanic' ? 'Mechanic · Panel · Vulcanizer' : 'New & tokunbo cars', meta.color) }))
      sign.position.set(0, p.model === 'workshop' ? 4.3 : 6.2, p.model === 'workshop' ? 3.34 : 3.77)
      m.add(sign)
      p.mesh = m
    }
  }

  /** Labels are for free roam only; the workshops and showrooms themselves are part of the city. */
  setVisible(v) {
    this.visible = v
    if (!v) for (const l of this.labelPool) l.visible = false
  }

  /** Nearest service of a kind (or any of several kinds) to (x, z). */
  nearest(kinds, x, z) {
    const ks = Array.isArray(kinds) ? kinds : [kinds]
    let best = null, bd = Infinity
    for (const p of this.points) {
      if (!ks.includes(p.kind)) continue
      const d = (p.x - x) ** 2 + (p.z - z) ** 2
      if (d < bd) { bd = d; best = p }
    }
    return best && { ...best, dist: Math.sqrt(bd) }
  }

  update(dt, focus) {
    this.timer -= dt
    if (this.timer > 0) return
    this.timer = 0.5
    for (const p of this.points) if (p.mesh) p.mesh.visible = (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2 < 700 * 700
    if (!this.visible) return
    // labels for the closest few services
    const near = this.points
      .map((p) => [(p.x - focus.x) ** 2 + (p.z - focus.z) ** 2, p])
      .filter(([d, p]) => d < (p.model ? 450 : 220) ** 2)
      .sort((a, b) => a[0] - b[0]).slice(0, 10)
    while (this.labelPool.length < near.length) {
      const l = this.labels.add({ text: '', pos: new THREE.Vector3(), className: 'ww-label--service', maxDist: 480 })
      this.labelPool.push(l)
    }
    this.labelPool.forEach((l, i) => {
      const p = near[i]?.[1]
      l.visible = !!p
      if (!p) return
      const meta = SERVICE_META[p.kind]
      this.labels.setText(l, `${meta.icon} ${p.name}`)
      l.el.style.setProperty('--accent', meta.color)
      l.pos.set(p.x, p.model ? 9 : 5, p.z)
    })
  }

  dispose() {
    for (const l of this.labelPool) this.labels.remove(l)
    this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose() } })
    this.group.removeFromParent()
  }
}
