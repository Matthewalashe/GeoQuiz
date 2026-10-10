import * as THREE from 'three'
import { mastGeometry, modelMaterial } from './models.js'
import { globalUniforms } from './materials.js'

/**
 * Telecom masts scattered over the city (one per ~800 m cell where there is open ground).
 * Tall and thin — a real hazard for anyone flying low. Each has an aviation light on top.
 */
export class Masts {
  constructor(scene, city) {
    this.list = [] // { x, z, h, r }
    let seed = 9001
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
    const b = city.bounds
    for (let x = b.minX + 400; x < b.maxX; x += 800) {
      for (let z = b.minZ + 400; z < b.maxZ; z += 800) {
        for (let t = 0; t < 4; t++) {
          const px = x + (rnd() - 0.5) * 700, pz = z + (rnd() - 0.5) * 700
          if (city.isWater(px, pz) || city.isWater(px + 20, pz) || city.insideBuilding(px, pz)) continue
          const road = city.nearestRoadPoint(px, pz, 6, 30)
          if (road && Math.hypot(road.x - px, road.z - pz) < 12) continue
          this.list.push({ x: px, z: pz, h: 45 + rnd() * 70, r: 2.2 })
          break
        }
      }
    }
    const n = this.list.length
    this.mesh = new THREE.InstancedMesh(mastGeometry(), modelMaterial({ roughness: 0.6, metalness: 0.3 }), n)
    this.lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a1a }), n)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3()
    this.list.forEach((mt, i) => {
      this.mesh.setMatrixAt(i, m.compose(p.set(mt.x, 0, mt.z), q, s.set(2.6, mt.h, 2.6)))
      this.lights.setMatrixAt(i, m.compose(p.set(mt.x, mt.h + 0.5, mt.z), q, s.set(1, 1, 1)))
    })
    for (const o of [this.mesh, this.lights]) { o.computeBoundingSphere(); scene.add(o) }
    this.mesh.castShadow = true
    this.t = 0
  }

  update(dt) {
    // aviation lights blink, brighter at night
    this.t += dt
    const on = Math.sin(this.t * 3) > 0
    this.lights.material.color.setRGB(on ? 1 : 0.35, on ? 0.16 : 0.05, 0.1).multiplyScalar(0.6 + globalUniforms.uNight.value * 0.8)
  }

  /** Mast the point (x, y, z) is touching, with a margin. */
  hit(x, y, z, margin = 1.5) {
    for (const m of this.list) {
      if (y > m.h + 1) continue
      if ((m.x - x) ** 2 + (m.z - z) ** 2 < (m.r + margin) ** 2) return m
    }
    return null
  }

  /** Nearest mast ahead within `range` that rises above `y`. */
  ahead(x, y, z, dx, dz, range = 45) {
    for (const m of this.list) {
      if (y > m.h + 3) continue
      const rx = m.x - x, rz = m.z - z, along = rx * dx + rz * dz
      if (along < 0 || along > range) continue
      if (Math.abs(rx * dz - rz * dx) < 8) return m
    }
    return null
  }

  dispose() {
    for (const o of [this.mesh, this.lights]) { o.geometry.dispose(); o.material.dispose(); o.removeFromParent() }
  }
}
