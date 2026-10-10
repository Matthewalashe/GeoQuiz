import * as THREE from 'three'
import { toWorld } from './geo.js'
import { buildLandmarkModel } from './landmarkModels.js'
import { modelMaterial } from './models.js'
import { DISTRICTS } from '../game/landmarks.js'

const beaconMaterial = (color) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uDim: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 uColor; uniform float uTime; uniform float uDim; varying vec2 vUv;
    void main(){ float a = pow(1.0 - vUv.y, 3.0) * (0.32 + 0.12 * sin(uTime * 2.0 + vUv.y * 12.0)); gl_FragColor = vec4(uColor * a * uDim, a * uDim); }`,
})

/** Landmark world positions → models, quiz-station beacons and labels. */
export function landmarkExclusions(landmarks) {
  return landmarks.filter((l) => l.clear > 0).map((l) => ({ ...toWorld(l.lat, l.lng), r: l.clear }))
}

export class LandmarkLayer {
  constructor(scene, city, labels, landmarks) {
    this.scene = scene
    this.city = city
    this.labels = labels
    this.items = []
    this.group = new THREE.Group()
    scene.add(this.group)
    const mat = modelMaterial({ roughness: 0.7, side: THREE.DoubleSide })
    this.material = mat
    const diamondGeo = new THREE.OctahedronGeometry(0.9, 0)
    const pillarGeo = new THREE.CylinderGeometry(0.9, 1.4, 60, 16, 1, true)
    pillarGeo.translate(0, 30, 0)
    const ringGeo = new THREE.RingGeometry(3.2, 4.0, 40)
    ringGeo.rotateX(-Math.PI / 2)

    for (const lm of landmarks) {
      const w = toWorld(lm.lat, lm.lng)
      let x = w.x, z = w.z
      const params = {}
      if (lm.model === 'linkbridge') {
        const seg = this._bestDeck(x, z, 700)
        if (seg) { x = seg.x; z = seg.z; params.angle = seg.angle; params.deckY = seg.y }
      } else if (lm.model === 'makoko') {
        params.isWater = (lx, lz) => city.isWater(x + lx, z + lz) && city.isWater(x + lx + 6, z + lz) && city.isWater(x + lx - 6, z + lz) && city.deckAt(x + lx, z + lz, 12, 20) === null
      }
      const { geometry, colliders } = buildLandmarkModel(lm.model, params)
      let mesh = null
      if (geometry) {
        mesh = new THREE.Mesh(geometry, mat)
        mesh.position.set(x, 0, z)
        mesh.castShadow = true
        mesh.receiveShadow = true
        this.group.add(mesh)
        for (const c of colliders) {
          city.colliders.push(c.bx === undefined ? { x: x + c.x, z: z + c.z, r: c.r } : { x: x + c.x, z: z + c.z, bx: x + c.bx, bz: z + c.bz, r: c.r })
        }
      }
      const station = this._stationFor(lm, x, z)
      const color = DISTRICTS[lm.district]?.color ?? '#ffffff'
      const beacon = new THREE.Group()
      beacon.position.copy(station)
      const pm = beaconMaterial(color)
      const pillar = new THREE.Mesh(pillarGeo, pm)
      const ring = new THREE.Mesh(ringGeo, pm)
      ring.position.y = 0.3
      const diamond = new THREE.Mesh(diamondGeo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.2 }))
      diamond.position.y = 6.5
      beacon.add(pillar, ring, diamond)
      this.group.add(beacon)
      const label = labels.add({ text: lm.name, pos: new THREE.Vector3(x, (lm.height || 20) + 12, z), className: 'ww-label--landmark', maxDist: 1400 })
      label.el.style.setProperty('--accent', color)
      this.items.push({ lm, x, z, station, mesh, beacon, pillarMat: pm, diamond, label, color })
    }
  }

  _bestDeck(x, z, radius) {
    const d = this.city.decks
    let best = null, bd = Infinity
    for (let i = 0; i < d.length / 7; i++) {
      const ax = d[i * 7], ay = d[i * 7 + 1], az = d[i * 7 + 2], bx = d[i * 7 + 3], bz = d[i * 7 + 5]
      const mx = (ax + bx) / 2, mz = (az + bz) / 2
      const dist = Math.hypot(mx - x, mz - z)
      if (dist < radius && dist < bd && ay > 6) { bd = dist; best = { x: mx, z: mz, y: ay, angle: Math.atan2(bx - ax, bz - az) } }
    }
    return best
  }

  _stationFor(lm, x, z) {
    // markers on open ground get the station right there; bridges, water and buildings snap to the nearest road
    const onBridge = this.city.deckAt(x, z, 10, 20) !== null
    const free = lm.model === 'marker' && !onBridge && !this.city.isWater(x, z) && !this.city.insideBuilding(x, z)
    if (free) return new THREE.Vector3(x, 0, z)
    const r = this.city.nearestRoadPoint(x, z, 5, 500)
    if (r) return new THREE.Vector3(r.x, r.y, r.z)
    return new THREE.Vector3(x, 0, z)
  }

  setBeaconsVisible(v) { for (const it of this.items) it.beacon.visible = v }
  setLabelsVisible(v) { for (const it of this.items) it.label.visible = v }

  /**
   * Map mode: landmark names readable from high above (except `hideId`, the answer of the
   * current round). view: which viewport the labels belong to ('main' or 'map').
   */
  setMapLabels(on, { hideId = null, view = 'main' } = {}) {
    for (const it of this.items) {
      it.label.maxDist = on ? 22000 : 1400
      it.label.view = on ? view : 'main'
      it.label.visible = on ? it.lm.id !== hideId : false
    }
  }

  /** Dim the beacon of a station whose quiz has been completed today. */
  setDone(id, done) {
    const it = this.items.find((i) => i.lm.id === id)
    if (it) it.pillarMat.uniforms.uDim.value = done ? 0.35 : 1
  }

  byId(id) { return this.items.find((i) => i.lm.id === id) }

  update(dt) {
    for (const it of this.items) {
      if (!it.beacon.visible) continue
      it.pillarMat.uniforms.uTime.value += dt
      it.diamond.rotation.y += dt * 1.2
      it.diamond.position.y = 6.5 + Math.sin(it.pillarMat.uniforms.uTime.value * 2) * 0.35
    }
  }

  dispose() {
    this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose?.() } })
    for (const it of this.items) this.labels.remove(it.label)
    this.scene.remove(this.group)
  }
}
