import * as THREE from 'three'
import { Sky } from 'three/examples/jsm/objects/Sky.js'
import { globalUniforms } from './materials.js'

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/**
 * Sky, sun, ambient light, fog and reflections, driven by a time of day (0–24h).
 * Lagos sits ~6.5°N, so the sun climbs high and sets fast; in October it passes slightly south.
 */
export class Atmosphere {
  constructor(renderer, scene, { shadows = true } = {}) {
    this.renderer = renderer
    this.scene = scene
    this.sky = new Sky()
    this.sky.scale.setScalar(400000)
    const u = this.sky.material.uniforms
    u.turbidity.value = 7
    u.rayleigh.value = 1.4
    u.mieCoefficient.value = 0.006
    u.mieDirectionalG.value = 0.86
    if (u.cloudCoverage) { u.cloudCoverage.value = 0.42; u.cloudDensity.value = 0.45; u.cloudScale.value = 0.00018 }
    scene.add(this.sky)

    this.hemi = new THREE.HemisphereLight(0xcfe3ff, 0xb59a74, 1.2)
    scene.add(this.hemi)
    this.sun = new THREE.DirectionalLight(0xfff1dc, 3.0)
    this.sun.castShadow = shadows
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.6
    this.sun.shadow.radius = 3
    this.shadowRadius = 130
    const sc = this.sun.shadow.camera
    sc.left = -this.shadowRadius; sc.right = this.shadowRadius; sc.top = this.shadowRadius; sc.bottom = -this.shadowRadius
    sc.near = 1; sc.far = 1600
    scene.add(this.sun, this.sun.target)

    scene.fog = new THREE.Fog(0xd6dde0, 600, 6000)

    this.pmrem = new THREE.PMREMGenerator(renderer)
    this.envScene = new THREE.Scene()
    this.envSky = new Sky()
    this.envSky.material = this.sky.material
    this.envSky.scale.setScalar(1000)
    this.envScene.add(this.envSky)
    this.envTarget = null
    this.sunDir = new THREE.Vector3()
    this.hours = -1
    this.fogRange = { near: 600, far: 6000 }
  }

  setShadows(on) { this.sun.castShadow = on }

  setFogRange(near, far) {
    this.fogRange = { near, far }
    this.scene.fog.near = near
    this.scene.fog.far = far
  }

  setTime(hours) {
    if (Math.abs(hours - this.hours) < 0.01) return
    this.hours = hours
    // day arc 6:00 → 18:15, max elevation ~72°
    const dayT = (hours - 6) / 12.25
    const elev = Math.sin(Math.PI * dayT) * 72 * Math.PI / 180
    const az = Math.PI * (1 - dayT) // east (t=0) → west (t=1)
    this.sunDir.set(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev) * 0.25 + 0.15).normalize()
    if (elev < 0) this.sunDir.y = Math.max(this.sunDir.y, -0.25)
    const u = this.sky.material.uniforms
    u.sunPosition.value.copy(this.sunDir)

    const day = smooth(-0.08, 0.25, this.sunDir.y)       // 0 night → 1 day
    const golden = smooth(0.35, 0.05, this.sunDir.y) * day // low sun
    globalUniforms.uNight.value = 1 - smooth(-0.05, 0.12, this.sunDir.y)

    // warm key light, cool sky fill: shadows read blue-violet, lit faces golden (stylised look)
    this.sun.color.setRGB(1, 0.9 - golden * 0.22, 0.76 - golden * 0.4)
    this.sun.intensity = 0.2 + day * 2.7
    if (day < 0.05) { this.sun.color.setRGB(0.55, 0.65, 0.9); this.sun.intensity = 0.35 } // moonlight
    this.hemi.intensity = 0.2 + day * 0.75
    this.hemi.color.setRGB(0.55 + day * 0.05, 0.68 + day * 0.05, 1.0)
    this.hemi.groundColor.setRGB(0.5 * day + 0.08, 0.38 * day + 0.07, 0.3 * day + 0.1)

    const fog = this.scene.fog.color
    fog.setRGB(0.7, 0.77, 0.84).lerp(new THREE.Color(0.93, 0.8, 0.66), golden * 0.7).lerp(new THREE.Color(0.06, 0.08, 0.14), 1 - day)
    this.renderer.toneMappingExposure = 0.78 + (1 - day) * 0.35
    // the physical sky goes black at night; swap to a deep navy dome that matches the fog
    this.sky.visible = day > 0.12
    this.scene.background = this.sky.visible ? null : fog.clone().multiplyScalar(1.4)
    this._refreshEnv()
  }

  _refreshEnv() {
    if (this.envTarget) this.envTarget.dispose()
    this.envTarget = this.pmrem.fromScene(this.envScene, 0, 0.1, 2000)
    this.scene.environment = this.envTarget.texture
    this.scene.environmentIntensity = 0.28
  }

  /** Keep the shadow frustum centred on what the camera is looking at. */
  follow(center, radius = this.shadowRadius) {
    if (radius !== this.shadowRadius) {
      this.shadowRadius = radius
      const sc = this.sun.shadow.camera
      sc.left = -radius; sc.right = radius; sc.top = radius; sc.bottom = -radius
      sc.updateProjectionMatrix()
    }
    const texel = (radius * 2) / this.sun.shadow.mapSize.x
    const cx = Math.round(center.x / texel) * texel, cz = Math.round(center.z / texel) * texel
    const d = Math.max(0.15, this.sunDir.y) > 0 ? this.sunDir : new THREE.Vector3(0.3, 0.8, 0.2)
    this.sun.position.set(cx + d.x * 700, center.y + Math.max(80, d.y * 700), cz + d.z * 700)
    this.sun.target.position.set(cx, center.y, cz)
  }

  update(dt) {
    const u = this.sky.material.uniforms
    if (u.time) u.time.value += dt
  }

  dispose() {
    this.envTarget?.dispose()
    this.pmrem.dispose()
    this.sky.geometry.dispose()
    this.sky.material.dispose()
  }
}
