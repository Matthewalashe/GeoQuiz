import * as THREE from 'three'
import { pedestrianGeometry, modelMaterial, part, merge } from './models.js'
import { createPedestrianMaterial } from './materials.js'

/**
 * Shop interiors. Walking into a storefront swaps the city for a small, warmly lit room:
 * shelves stocked to match the shop type, a counter with the shopkeeper behind it, framed
 * photos for Wanda businesses. Rendered instead of the city while the player is inside.
 */
const THEMES = {
  food: { wall: 0xf2c48d, floor: 0x8a5a3c, shelf: 0x6b4a32, goods: [0xd8402f, 0xf2b630, 0x7a3b1e, 0xf4f4f0] },
  provisions: { wall: 0xcfe3f2, floor: 0x9a9a96, shelf: 0x5a6068, goods: [0x1d5aa8, 0xc8312b, 0xf2b630, 0x2f9a5a, 0xf4f4f0] },
  pharmacy: { wall: 0xe9f5ee, floor: 0xc9d1cc, shelf: 0xf4f4f0, goods: [0x2f9a5a, 0xf4f4f0, 0x1d5aa8, 0xd8402f] },
  fashion: { wall: 0xf6e3ea, floor: 0x6b4a3a, shelf: 0x2a2f36, goods: [0xc8312b, 0x7b3fa0, 0xf2b630, 0x0e8c6c, 0x1d5aa8] },
  salon: { wall: 0xf3e6f9, floor: 0x3a3d42, shelf: 0xf4f4f0, goods: [0xd84a8a, 0xf4f4f0, 0x2a2a2a] },
  wanda: { wall: 0xf4f0e6, floor: 0x2a2f36, shelf: 0x0f1419, goods: [0xf5c518, 0xf4f4f0, 0x0f1419] },
}

function roomGeometry(t) {
  const box = (w, h, d, c, x, y, z) => part(new THREE.BoxGeometry(w, h, d), c, { pos: [x, y, z], flat: true })
  const parts = [
    box(10, 0.1, 8, [t.floor, t.floor], 0, -0.05, 0),             // floor
    box(10, 3.4, 0.1, [t.wall, 0xffffff], 0, 1.7, -4),            // back wall
    box(0.1, 3.4, 8, [t.wall, 0xffffff], -5, 1.7, 0),             // side walls
    box(0.1, 3.4, 8, [t.wall, 0xffffff], 5, 1.7, 0),
    box(10, 0.1, 8, 0xf4f4f0, 0, 3.4, 0),                          // ceiling
    box(4.2, 1.05, 0.9, t.shelf, 0, 0.52, -1.2),                   // counter
    box(4.3, 0.06, 1.0, 0xe9e2d2, 0, 1.08, -1.2),
  ]
  // shelves along the back and side walls, stocked with goods
  let k = 0
  const shelfRow = (x0, z, along, len, rot) => {
    for (let level = 0; level < 4; level++) {
      const y = 0.45 + level * 0.62
      parts.push(rot ? box(0.5, 0.05, len, t.shelf, x0, y, z) : box(len, 0.05, 0.5, t.shelf, x0, y, z))
      for (let i = 0; i < Math.floor(len / 0.32); i++) {
        const c = t.goods[(k++ * 7) % t.goods.length]
        const off = -len / 2 + 0.2 + i * 0.32
        const h = 0.18 + ((k * 13) % 5) * 0.04
        parts.push(rot ? box(0.22, h, 0.22, c, x0, y + h / 2 + 0.03, z + off) : box(0.22, h, 0.22, c, x0 + off, y + h / 2 + 0.03, z))
      }
    }
  }
  shelfRow(0, -3.6, 'x', 8, false)
  shelfRow(-4.6, 0, 'z', 5.5, true)
  shelfRow(4.6, 0, 'z', 5.5, true)
  // ceiling lights
  for (const x of [-2.5, 2.5]) parts.push(box(1.2, 0.06, 0.3, 0xffffff, x, 3.33, 0))
  return merge(parts)
}

export class Interior {
  constructor(renderer) {
    this.renderer = renderer
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x0b0f14)
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 50)
    this.scene.add(new THREE.HemisphereLight(0xfff4e0, 0x5a4a3a, 1.6))
    const key = new THREE.PointLight(0xfff0d0, 18, 14)
    key.position.set(0, 3, 1)
    this.scene.add(key)
    this.room = null
    this.frames = []
    this.keeper = new THREE.Mesh(pedestrianGeometry(), createPedestrianMaterial())
    // pedestrian material reads per-instance attributes: give this single mesh neutral ones
    const g = this.keeper.geometry
    g.setAttribute('iWalk', new THREE.InstancedBufferAttribute(new Float32Array([0, 0]), 2))
    g.setAttribute('iTop', new THREE.InstancedBufferAttribute(new Float32Array([0.06, 0.4, 0.3]), 3))
    g.setAttribute('iBottom', new THREE.InstancedBufferAttribute(new Float32Array([0.1, 0.1, 0.12]), 3))
    this.keeper = new THREE.InstancedMesh(g, this.keeper.material, 1)
    this.keeper.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0.3, 0, -2.3))
    this.scene.add(this.keeper)
    this.active = false
    this.t = 0
  }

  /** Enter a shop. kind: food | provisions | pharmacy | fashion | salon | wanda. photos: image URLs to frame. */
  open(kind, { photos = [], tint = null } = {}) {
    const t = THEMES[kind] || THEMES.provisions
    if (this.room) { this.room.geometry.dispose(); this.scene.remove(this.room) }
    this.room = new THREE.Mesh(roomGeometry(t), modelMaterial({ roughness: 0.85 }))
    this.scene.add(this.room)
    for (const f of this.frames) { this.scene.remove(f); f.material.map?.dispose(); f.material.dispose() }
    this.frames = []
    const loader = new THREE.TextureLoader()
    loader.setCrossOrigin('anonymous')
    photos.slice(0, 3).forEach((src, i) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff })
      loader.load(src, (tex) => { tex.colorSpace = THREE.SRGBColorSpace; mat.map = tex; mat.needsUpdate = true })
      const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), mat)
      frame.position.set(-2.6 + i * 2.6, 2.75, -3.9)
      if (i === 1) frame.position.y = 2.85
      this.scene.add(frame)
      this.frames.push(frame)
    })
    if (tint) this.scene.background.set(tint)
    this.active = true
    this.t = 0
  }

  close() { this.active = false }

  render(w, h) {
    this.t += 0.016
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    // a slow, gentle look around the shop from the doorway
    const a = Math.sin(this.t * 0.25) * 0.35
    this.camera.position.set(Math.sin(a) * 1.2, 1.65, 3.4)
    this.camera.lookAt(Math.sin(a) * 2, 1.4, -2.5)
    this.renderer.setScissorTest(false)
    this.renderer.setViewport(0, 0, w, h)
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose?.() } })
  }
}
