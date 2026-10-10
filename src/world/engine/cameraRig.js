import * as THREE from 'three'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a))

/**
 * Drives one PerspectiveCamera. Yaw θ = 0 looks north (-Z); forward = (-sin θ, 0, -cos θ).
 * Modes: follow · fly · street · map · orbit (+ cinematic flyTo between any two poses).
 */
export class CameraRig {
  constructor(camera, bounds) {
    this.camera = camera
    this.camera.rotation.order = 'YXZ'
    this.bounds = bounds
    this.mode = 'map'
    this.yaw = 0
    this.pitch = 0.3
    this.distance = 8
    this.target = new THREE.Vector3()
    this.lookPoint = new THREE.Vector3()
    this.desired = new THREE.Vector3()
    this.flight = null
    this.lastLookInput = 0
    this.time = 0
    this.params = {}
  }

  /** Flat forward / right vectors of the current yaw (for movement). */
  basis() {
    return { fx: -Math.sin(this.yaw), fz: -Math.cos(this.yaw), rx: Math.cos(this.yaw), rz: -Math.sin(this.yaw) }
  }

  setMode(mode, params = {}) {
    this.mode = mode
    this.params = params
    if (params.yaw !== undefined) this.yaw = params.yaw
    if (params.pitch !== undefined) this.pitch = params.pitch
    if (params.distance !== undefined) this.distance = params.distance
    if (params.target) this.target.copy(params.target)
  }

  /** Smoothly move the camera to `position` looking at `look`, then optionally switch mode. */
  flyTo(position, look, duration = 1.6, onDone) {
    this.flight = {
      from: this.camera.position.clone(), fromLook: this.lookPoint.clone(),
      to: position.clone(), toLook: look.clone(), t: 0, duration, onDone,
      lift: Math.min(1500, this.camera.position.distanceTo(position) * 0.25),
    }
  }

  get flying() { return !!this.flight }

  /** Pose for the map mode at a given target/distance (without applying). */
  mapPose(target, distance = this.distance, pitch = this.pitch, yaw = this.yaw) {
    const pos = new THREE.Vector3(
      target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
      target.y + Math.sin(pitch) * distance,
      target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
    )
    return { pos, look: target.clone() }
  }

  update(dt, input, ctx = {}) {
    this.time += dt
    const cam = this.camera
    if (this.flight) {
      const f = this.flight
      f.t += dt / f.duration
      const k = ease(Math.min(1, f.t))
      cam.position.lerpVectors(f.from, f.to, k)
      cam.position.y += Math.sin(Math.PI * k) * f.lift
      this.lookPoint.lerpVectors(f.fromLook, f.toLook, k)
      cam.lookAt(this.lookPoint)
      if (f.t >= 1) {
        this.flight = null
        // derive yaw/pitch from the final pose so the next mode starts seamlessly
        const d = new THREE.Vector3().subVectors(f.toLook, f.to)
        this.yaw = Math.atan2(-d.x, -d.z)
        this.pitch = this.mode === 'map' ? Math.asin(clamp(-d.y / (d.length() || 1), -1, 1)) : this.pitch
        if (this.mode === 'map') { this.target.copy(f.toLook); this.distance = f.to.distanceTo(f.toLook) }
        f.onDone?.()
      }
      return
    }

    const look = input?.consumeLook?.() ?? { dx: 0, dy: 0 }
    if (look.dx || look.dy) this.lastLookInput = this.time

    switch (this.mode) {
      case 'follow': {
        const { getTarget, getHeading, autoAlign, minDist = 3, maxDist = 60, height = 1.6 } = this.params
        const t = getTarget()
        this.yaw -= look.dx * 0.006
        this.pitch = clamp(this.pitch + look.dy * 0.004, -0.15, 1.35)
        this.distance = clamp(this.distance * Math.exp((input?.consumeZoom?.() ?? 0) * 0.12), minDist, maxDist)
        if (autoAlign && this.time - this.lastLookInput > 1.2 && ctx.moving) {
          const behind = getHeading() + Math.PI
          this.yaw += wrapAngle(behind - this.yaw) * Math.min(1, dt * 2.2)
        }
        const d = this.distance
        this.desired.set(t.x + Math.sin(this.yaw) * Math.cos(this.pitch) * d, t.y + height + Math.sin(this.pitch) * d, t.z + Math.cos(this.yaw) * Math.cos(this.pitch) * d)
        // pull the camera in front of walls between it and the player
        let blocked = false
        if (this.params.collide && this.desired.y < t.y + 25) {
          const hit = this.params.collide(t.x, t.z, this.desired.x, this.desired.z)
          if (hit < 1) {
            const k = Math.max(0.1, hit - 0.08)
            this.desired.set(t.x + (this.desired.x - t.x) * k, t.y + height + (this.desired.y - t.y - height) * k, t.z + (this.desired.z - t.z) * k)
            blocked = true
          }
        }
        this.desired.y = Math.max(this.desired.y, (ctx.groundY ?? 0) + 0.8)
        cam.position.lerp(this.desired, blocked ? 1 - Math.exp(-30 * dt) : 1 - Math.exp(-12 * dt))
        this.lookPoint.set(t.x, t.y + height, t.z)
        cam.lookAt(this.lookPoint)
        break
      }
      case 'fly':
      case 'street': {
        const { getEye } = this.params
        this.yaw -= look.dx * 0.004
        this.pitch = clamp(this.pitch - look.dy * 0.003, -1.3, 1.3)
        if (this.mode === 'street') this.pitch = clamp(this.pitch, -0.9, 0.9)
        if (getEye) cam.position.copy(getEye())
        if (this.params.chase) {
          // third person: sit behind and above the craft, looking the same way it does
          const c = this.params.chase, cp = Math.cos(this.pitch)
          cam.position.x += Math.sin(this.yaw) * cp * c
          cam.position.z += Math.cos(this.yaw) * cp * c
          cam.position.y += -Math.sin(this.pitch) * c + c * 0.28
        }
        cam.rotation.set(this.pitch, this.yaw, 0)
        this.lookPoint.set(cam.position.x - Math.sin(this.yaw) * 50, cam.position.y + Math.tan(this.pitch) * 50, cam.position.z - Math.cos(this.yaw) * 50)
        break
      }
      case 'map': {
        const pan = input?.consumePan?.() ?? { dx: 0, dy: 0 }
        const k = this.distance * 0.0016
        const { fx, fz, rx, rz } = this.basis()
        this.target.x += (-pan.dx * rx + pan.dy * fx) * k
        this.target.z += (-pan.dx * rz + pan.dy * fz) * k
        const b = this.bounds
        this.target.x = clamp(this.target.x, b.minX, b.maxX)
        this.target.z = clamp(this.target.z, b.minZ, b.maxZ)
        this.yaw -= look.dx * 0.005
        this.pitch = clamp(this.pitch + look.dy * 0.003, 0.45, 1.5)
        const kb = (this.params.keyboard && input) ? input.move() : null
        if (kb && (kb.x || kb.y)) {
          const sp = this.distance * 0.9 * dt
          this.target.x += (kb.y * fx + kb.x * rx) * sp
          this.target.z += (kb.y * fz + kb.x * rz) * sp
        }
        this.distance = clamp(this.distance * Math.exp((input?.consumeZoom?.() ?? 0) * 0.15), this.params.minDist ?? 150, this.params.maxDist ?? 16000)
        const { pos } = this.mapPose(this.target)
        cam.position.lerp(pos, 1 - Math.exp(-14 * dt))
        this.lookPoint.copy(this.target)
        cam.lookAt(this.lookPoint)
        break
      }
      case 'orbit': {
        const { center, radius = 120, height = 60, speed = 0.12 } = this.params
        this.yaw += speed * dt - look.dx * 0.004
        this.desired.set(center.x + Math.sin(this.yaw) * radius, center.y + height, center.z + Math.cos(this.yaw) * radius)
        cam.position.lerp(this.desired, 1 - Math.exp(-6 * dt))
        this.lookPoint.lerp(center, 1 - Math.exp(-6 * dt))
        cam.lookAt(this.lookPoint)
        break
      }
    }
  }

  /** Keep near/far planes sensible for the camera altitude (depth precision + culling). */
  updateClipping(far) {
    const alt = Math.max(1, this.camera.position.y)
    const near = clamp(alt * 0.004, 0.15, 25)
    if (Math.abs(this.camera.near - near) > near * 0.1 || this.camera.far !== far) {
      this.camera.near = near
      this.camera.far = far
      this.camera.updateProjectionMatrix()
    }
  }
}
