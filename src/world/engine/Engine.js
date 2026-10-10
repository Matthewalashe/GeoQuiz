import * as THREE from 'three'
import { loadCity } from './city.js'
import { Atmosphere } from './atmosphere.js'
import { Input } from './input.js'
import { CameraRig } from './cameraRig.js'
import { Player } from './player.js'
import { Traffic } from './traffic.js'
import { Ambient } from './ambient.js'
import { Services } from './services.js'
import { Storefronts } from './storefronts.js'
import { PlaceLabels } from './placeLabels.js'
import { Masts } from './masts.js'
import { Interior } from './interior.js'
import { Billboards, BusinessPins } from './business3d.js'
import { Labels } from './labels.js'
import { LandmarkLayer, landmarkExclusions } from './landmarkLayer.js'
import { Coins, Markers, MARKER_LAYER } from './props.js'
import { Minimap } from './minimap.js'
import { globalUniforms } from './materials.js'
import { LANDMARKS } from '../game/landmarks.js'
import { loadBusinesses, loadWorldAds, trackAd, HOUSE_ADS } from '../game/businesses.js'
import { toWorld } from './geo.js'

/**
 * Wanda World engine. Owns the renderer and every 3D system; game modes plug in through
 * `setGameMode`. React only talks to it through methods and the world store.
 */
export class Engine {
  static async create(container, { quality = 'high', onProgress = () => {} } = {}) {
    // yield between heavy main-thread steps so the loading screen can repaint its progress
    const step = (p, label) => { onProgress(p, label); return new Promise((r) => setTimeout(r, 30)) }
    const city = await loadCity({ onProgress, quality, exclusions: landmarkExclusions(LANDMARKS) })
    await step(0.955, 'Placing landmarks and traffic…')
    const engine = new Engine(container, city, quality)
    await step(0.965, 'Lighting the sky…')
    engine.setTimeOfDay(16.5)
    await step(0.975, 'Warming up the shaders…')
    // compile in parallel (KHR_parallel_shader_compile) instead of stalling the first frame
    await engine.renderer.compileAsync(engine.scene, engine.camera).catch(() => {})
    engine.start()
    engine._loadBusinesses()
    return engine
  }

  /** Listings arrive after the world is up; billboards show Wanda house ads until then. */
  async _loadBusinesses() {
    this.billboards.setAds(HOUSE_ADS)
    this.billboards.onImpression = (ad) => trackAd(ad, 'impression')
    const [list, ads] = await Promise.all([loadBusinesses(this.city.meta).catch(() => []), loadWorldAds().catch(() => [])])
    if (this._disposed) return
    this.businesses = list
    this.worldAds = ads
    // fixed bookings get their own board, facing the given heading or the nearest road
    const b = this.city.bounds
    for (const ad of ads.filter((a) => a.placement === 'fixed' && Number.isFinite(a.lat) && Number.isFinite(a.lng))) {
      const w = toWorld(ad.lat, ad.lng)
      if (w.x < b.minX || w.x > b.maxX || w.z < b.minZ || w.z > b.maxZ) continue
      let rot
      if (Number.isFinite(ad.heading)) rot = Math.PI - ad.heading * Math.PI / 180 // compass → world yaw (0° = north = −z)
      else {
        const r = this.city.nearestRoadPoint(w.x, w.z, 5, 300)
        rot = r ? Math.atan2(r.x - w.x, r.z - w.z) : 0
      }
      this.billboards.addFixed(ad, w.x, w.z, rot)
    }
    this.billboards.setAds([...list, ...HOUSE_ADS, ...ads.filter((a) => a.placement === 'rotation')])
    this.storefronts.setContent(list, ads.filter((a) => a.placement === 'storefront'))
    this.bizPins.setBusinesses(list)
    this.bizPins.setVisible(!!this.mode?.businessTaps)
  }

  /** Stop rendering (e.g. while a business page is open on top) without tearing anything down. */
  pause() {
    this._running = false
    this.renderer.setAnimationLoop(null)
  }

  start() {
    if (this._running) return
    this._running = true
    this.renderer.setAnimationLoop(() => this._tick())
  }

  constructor(container, city, quality) {
    this.container = container
    this.city = city
    this.quality = quality
    this.renderer = new THREE.WebGLRenderer({ antialias: quality !== 'low', powerPreference: 'high-performance', stencil: false })
    // Reading every shader's info log blocks until it has compiled, which serialises the parallel
    // compile and cost ~5 s of the load. Keep the checks while developing only.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV
    // Khronos PBR Neutral keeps the stylised palette saturated (ACES greys it out)
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.domElement.className = 'ww-canvas'
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.scene.add(city.group)
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.5, 30000)
    this.mapCamera = new THREE.PerspectiveCamera(45, 1, 1, 60000)
    this.camera.layers.enable(MARKER_LAYER)
    this.mapCamera.layers.enable(MARKER_LAYER)
    this.rig = new CameraRig(this.camera, city.bounds)
    this.mapRig = new CameraRig(this.mapCamera, city.bounds)

    this.atmosphere = new Atmosphere(this.renderer, this.scene, { shadows: quality === 'high' })
    this.input = new Input(this.renderer.domElement)
    this.labels = new Labels(container)
    this.landmarks = new LandmarkLayer(this.scene, city, this.labels, LANDMARKS)
    this.player = new Player(this.scene, city)
    this.traffic = new Traffic(this.scene, city, quality === 'low' ? { counts: { danfo: 32, korope: 12, car: 45, keke: 20, brt: 5 }, radius: 450 } : undefined)
    this.ambient = new Ambient(this.scene, city, { quality })
    this.services = new Services(this.scene, city, this.labels)
    this.storefronts = new Storefronts(this.scene, city)
    this.traffic.setBusAds(this.storefronts)
    this.placeLabels = new PlaceLabels(this.labels, city)
    this.masts = new Masts(this.scene, city)
    this.interior = new Interior(this.renderer)
    this.billboards = new Billboards(this.scene, city)
    this.bizPins = new BusinessPins(this.scene, this.labels, (b) => this.onBusiness?.(b))
    this.businesses = []
    this.coins = new Coins(this.scene, city)
    this.markers = new Markers(this.scene)
    this.minimap = new Minimap(city)

    this.view = 'single' // single | split
    this.mobileSplit = 'street'
    this.mode = null
    this.timer = new THREE.Timer()
    this.timer.connect(document)
    this.lodTimer = 0
    this.frame = 0
    this.size = { w: 1, h: 1 }
    this.focus = new THREE.Vector3()

    this.setQuality(quality)
    this.input.on((ev) => this._onInput(ev))
    this._resize = () => this.resize()
    this.ro = new ResizeObserver(this._resize)
    this.ro.observe(container)
    this.resize()

    // default view: aerial over Lagos Island → Ikoyi
    this.rig.setMode('map', { target: new THREE.Vector3(-3500, 0, 500), distance: 5200, pitch: 0.75, yaw: -0.35 })
  }

  // ─── configuration ─────────────────────────────────────
  setQuality(q) {
    this.quality = q
    const dpr = window.devicePixelRatio || 1
    this.renderer.setPixelRatio(Math.min(dpr, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1))
    this.renderer.shadowMap.enabled = q === 'high'
    this.atmosphere.setShadows(q === 'high')
    this.city.setShadows(q === 'high')
    this.resize()
  }

  setTimeOfDay(h) { this.atmosphere.setTime(h) }

  // HUD hooks (touch controls and the minimap canvas live in React)
  setJoystick(x, y) { this.input.joystick = { x, y } }
  setVertical(v) { this.input.joyUp = v }
  /** Second (left) stick for flying: x = yaw, y = climb / descend. */
  setJoystick2(x, y) { this.input.stick2 = { x, y } }
  setMinimapCanvas(canvas) { this.minimapCanvas = canvas }
  /** Called with a listing (or Wanda house ad) when the player taps a billboard or business pin. */
  setBusinessHandler(fn) { this.onBusiness = fn }

  /** 'single' or 'split' (street view + map side by side; one at a time on narrow screens). */
  setView(view) {
    this.view = view
    // in split view the pins belong to the map only
    if (view === 'split') this.camera.layers.disable(MARKER_LAYER)
    else this.camera.layers.enable(MARKER_LAYER)
    this.input.dragModeAt = view === 'split' ? (x, y, w) => (this._isNarrow() ? (this.mobileSplit === 'map' ? 'pan' : 'look') : (x > w / 2 ? 'pan' : 'look')) : null
    this.resize()
  }

  setMobileSplit(which) { this.mobileSplit = which; this.resize() }

  _isNarrow() { return this.size.w < 820 }

  setGameMode(mode) {
    this.mode?.stop?.()
    this.mode = mode
    this.markers.clear()
    // business pins and tappable billboards belong to free roam; in rounds they could give answers away
    this.bizPins.setVisible(!!mode?.businessTaps)
    mode?.start?.()
  }

  resize() {
    const r = this.container.getBoundingClientRect()
    this.size = { w: Math.max(1, r.width), h: Math.max(1, r.height) }
    this.renderer.setSize(this.size.w, this.size.h, false)
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    const rects = this.viewRects()
    this.camera.aspect = rects.main.w / rects.main.h
    this.camera.updateProjectionMatrix()
    if (rects.map) { this.mapCamera.aspect = rects.map.w / rects.map.h; this.mapCamera.updateProjectionMatrix() }
  }

  /** CSS-pixel rectangles for the main and (in split view) map viewports. */
  viewRects() {
    const { w, h } = this.size
    if (this.view !== 'split') return { main: { x: 0, y: 0, w, h } }
    if (this._isNarrow()) {
      const full = { x: 0, y: 0, w, h }
      return this.mobileSplit === 'map' ? { main: { x: 0, y: 0, w: 1, h: 1, hidden: true }, map: full } : { main: full, map: { x: 0, y: 0, w: 1, h: 1, hidden: true } }
    }
    return { main: { x: 0, y: 0, w: w / 2, h }, map: { x: w / 2, y: 0, w: w / 2, h } }
  }

  // ─── picking ───────────────────────────────────────────
  /** Ground point under a tap (x,y in CSS px within the canvas), using the view the tap landed in. */
  pickGround(x, y) {
    const rects = this.viewRects()
    let view = 'main', rect = rects.main
    if (rects.map && !rects.map.hidden && x >= rects.map.x && x <= rects.map.x + rects.map.w) { view = 'map'; rect = rects.map }
    const cam = view === 'map' ? this.mapCamera : this.camera
    const ndc = new THREE.Vector2(((x - rect.x) / rect.w) * 2 - 1, -((y - rect.y) / rect.h) * 2 + 1)
    const ray = new THREE.Raycaster()
    ray.setFromCamera(ndc, cam)
    const hit = new THREE.Vector3()
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return null
    const b = this.city.bounds
    if (hit.x < b.minX || hit.x > b.maxX || hit.z < b.minZ || hit.z > b.maxZ) return null
    return { point: hit, view }
  }

  pickBillboard(x, y) {
    const rect = this.viewRects().main
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(((x - rect.x) / rect.w) * 2 - 1, -((y - rect.y) / rect.h) * 2 + 1), this.camera)
    const hit = this.billboards.pick(ray)
    if (hit && hit.distance < 600) return hit.ad
    return this.storefronts.pick(ray)
  }

  _onInput(ev) {
    if (ev.type === 'tap' && this.mode?.businessTaps && this.onBusiness) {
      const ad = this.pickBillboard(ev.x, ev.y)
      if (ad) { this.onBusiness(ad); return }
    }
    if (ev.type === 'tap') this.mode?.onTap?.(ev)
    if (ev.type === 'key') this.mode?.onKey?.(ev.key)
  }

  // ─── frame ─────────────────────────────────────────────
  _tick() {
    if (!this._running) return
    this.timer.update()
    const dt = Math.min(0.05, this.timer.getDelta())
    this.frame++
    globalUniforms.uTime.value += dt
    this.atmosphere.update(dt)

    this.mode?.update?.(dt)
    this.landmarks.update(dt)
    this.markers.update(dt, this.view === 'split' ? this.mapCamera : this.camera)

    // focus = what the player is looking at; drives traffic, shadows and LOD
    const alt = Math.max(1, this.camera.position.y)
    if (this.rig.mode === 'fly' || this.rig.mode === 'street') {
      // look a little ahead of the eye so shadows and traffic sit where the player is looking
      this.camera.getWorldDirection(this._dir || (this._dir = new THREE.Vector3()))
      const flat = Math.hypot(this._dir.x, this._dir.z) || 1
      const ahead = 30 + alt * 1.5
      this.focus.set(this.camera.position.x + this._dir.x / flat * ahead, 0, this.camera.position.z + this._dir.z / flat * ahead)
    } else {
      this.focus.copy(this.rig.lookPoint)
      this.focus.y = 0
    }
    if (this.traffic.enabled !== false && alt < 900) { this.traffic.setVisible(true); this.traffic.update(dt, this.focus, this.camera.position) }
    else this.traffic.setVisible(false)
    this.ambient.update(dt, this.focus, alt)
    this.billboards.update(dt, this.camera.position)
    this.services.update(dt, this.focus)
    this.masts.update(dt)
    this.storefronts.update(this.camera.position, this.quality !== 'low')
    this.bizPins.update(dt)

    this.lodTimer -= dt
    if (this.lodTimer <= 0) {
      this.lodTimer = 0.25
      this.city.updateLod(this.camera, { altitude: alt, low: this.quality === 'low' })
    }

    const fogNear = 250 + alt * 1.6, fogFar = (this.quality === 'low' ? 2000 : 3000) + alt * 4.2
    this.atmosphere.setFogRange(fogNear, fogFar)
    this.rig.updateClipping(fogFar * 1.05)
    this.atmosphere.follow(this.focus, alt > 300 ? 600 : 140)
    this._render()
  }

  _render() {
    const r = this.renderer
    // inside a shop: draw the interior instead of the city
    if (this.interior.active) {
      this.interior.render(this.size.w, this.size.h)
      this.labels.update({})
      return
    }
    const rects = this.viewRects()
    const H = this.size.h
    if (this.view !== 'split') {
      // the sun barely moves: re-render the shadow map every other frame (halves its cost)
      r.shadowMap.autoUpdate = false
      if (this.frame % 2 === 0 || this.rig.flying) r.shadowMap.needsUpdate = true
      r.setScissorTest(false)
      r.setViewport(0, 0, this.size.w, H)
      r.render(this.scene, this.camera)
      this.labels.update({ main: { camera: this.camera, rect: rects.main } })
      return
    }
    r.setScissorTest(true)
    const views = {}
    r.shadowMap.autoUpdate = false
    r.shadowMap.needsUpdate = true
    if (!rects.main.hidden) {
      const m = rects.main
      r.setViewport(m.x, H - m.y - m.h, m.w, m.h); r.setScissor(m.x, H - m.y - m.h, m.w, m.h)
      r.render(this.scene, this.camera)
      views.main = { camera: this.camera, rect: m }
    }
    if (rects.map && !rects.map.hidden) {
      const m = rects.map
      const alt = Math.max(1, this.mapCamera.position.y)
      const fog = this.scene.fog, n = fog.near, f = fog.far
      fog.near = 250 + alt * 1.6; fog.far = 3000 + alt * 4.2
      this.mapRig.updateClipping(fog.far * 1.05)
      r.setViewport(m.x, H - m.y - m.h, m.w, m.h); r.setScissor(m.x, H - m.y - m.h, m.w, m.h)
      r.render(this.scene, this.mapCamera)
      fog.near = n; fog.far = f
      views.map = { camera: this.mapCamera, rect: m }
    }
    r.shadowMap.autoUpdate = true
    r.setScissorTest(false)
    this.labels.update(views)
  }

  dispose() {
    this._disposed = true
    this._running = false
    this.renderer.setAnimationLoop(null)
    this.mode?.stop?.()
    this.ro.disconnect()
    this.timer.dispose()
    this.input.dispose()
    this.labels.dispose()
    this.landmarks.dispose()
    this.player.dispose()
    this.traffic.dispose()
    this.ambient.dispose()
    this.billboards.dispose()
    this.services.dispose()
    this.storefronts.dispose()
    this.placeLabels.dispose()
    this.masts.dispose()
    this.interior.dispose()
    this.bizPins.dispose()
    this.coins.dispose()
    this.markers.dispose()
    this.atmosphere.dispose()
    this.city.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
