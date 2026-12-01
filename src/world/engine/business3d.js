import * as THREE from 'three'
import { billboardGeometry, modelMaterial, part, merge } from './models.js'
import { globalUniforms } from './materials.js'

const PALETTE = ['#0e7c66', '#1d5aa8', '#c8312b', '#7b3fa0', '#e0702a', '#0f1419', '#1f9aa0', '#a8432f']
const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }
const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null)
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath()
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r)
  g.closePath()
}

function wrap(g, text, maxW, maxLines) {
  const words = text.split(/\s+/), lines = []
  let line = ''
  for (const w of words) {
    const t = line ? `${line} ${w}` : w
    if (g.measureText(t).width > maxW && line) { lines.push(line); line = w } else line = t
  }
  if (line) lines.push(line)
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '…') }
  return lines
}

/** Paints a 2:1 billboard poster for a business (or a Wanda house ad) onto a canvas texture. */
function posterTexture(ad) {
  const c = document.createElement('canvas')
  c.width = 1024; c.height = 512
  const g = c.getContext('2d')
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  const base = ad.color || PALETTE[hashStr(ad.category || ad.name) % PALETTE.length]
  const draw = (img) => {
    if (ad.artwork) {
      // advertiser-supplied 2:1 artwork fills the board as-is
      g.fillStyle = base; g.fillRect(0, 0, 1024, 512)
      if (img) {
        const s = Math.max(1024 / img.width, 512 / img.height)
        g.drawImage(img, (1024 - img.width * s) / 2, (512 - img.height * s) / 2, img.width * s, img.height * s)
      }
      tex.needsUpdate = true
      return
    }
    const grad = g.createLinearGradient(0, 0, 1024, 512)
    grad.addColorStop(0, base); grad.addColorStop(1, '#0b0f14')
    g.fillStyle = grad; g.fillRect(0, 0, 1024, 512)
    // soft circles for depth
    g.globalAlpha = 0.12; g.fillStyle = '#ffffff'
    g.beginPath(); g.arc(900, 80, 220, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.arc(120, 520, 180, 0, Math.PI * 2); g.fill()
    g.globalAlpha = 1
    let textX = 64
    if (!ad.house) {
      // logo / photo tile
      g.save(); roundRect(g, 56, 72, 300, 300, 36); g.clip()
      g.fillStyle = '#ffffff'; g.fillRect(56, 72, 300, 300)
      if (img) {
        const s = Math.max(300 / img.width, 300 / img.height)
        g.drawImage(img, 56 + (300 - img.width * s) / 2, 72 + (300 - img.height * s) / 2, img.width * s, img.height * s)
      } else {
        g.fillStyle = base; g.font = '800 130px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
        g.fillText(initials(ad.name), 206, 228)
      }
      g.restore()
      textX = 400
    }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'
    g.fillStyle = ad.accent || '#ffffff'
    // largest type size at which the name fits on two lines
    let size = ad.house ? 76 : 64, lines
    for (;;) {
      g.font = `800 ${size}px system-ui, sans-serif`
      lines = wrap(g, ad.name, 1024 - textX - 56, 9)
      if (lines.length <= 2 || size <= 40) break
      size -= 4
    }
    lines = wrap(g, ad.name, 1024 - textX - 56, 2)
    lines.forEach((l, i) => g.fillText(l, textX, 150 + i * (size + 8)))
    g.fillStyle = 'rgba(255,255,255,0.85)'
    g.font = '600 36px system-ui, sans-serif'
    const sub = ad.house ? ad.category : [ad.category, ad.area].filter(Boolean).join(' · ')
    wrap(g, sub, 1024 - textX - 56, 2).forEach((l, i) => g.fillText(l, textX, 150 + lines.length * (size + 8) + 12 + i * 44))
    // footer strip
    g.fillStyle = '#f5c518'; roundRect(g, textX, 400, 300, 64, 32); g.fill()
    g.fillStyle = '#0f1419'; g.font = '800 30px system-ui, sans-serif'
    g.fillText(ad.house ? 'Open on Wanda' : ad.cms ? 'On Wanda' : 'Find us on Wanda', textX + 28, 443)
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = '600 26px system-ui, sans-serif'
    g.fillText(ad.cta || 'Tap to visit', textX + 324, 443)
    tex.needsUpdate = true
  }
  draw(null)
  if (!ad.house) loadImage(ad.artwork || ad.logo || ad.photo).then((img) => { if (img) draw(img) })
  return tex
}

/**
 * Roadside unipole billboards on the sites the city worker found. Each face shows a Wanda
 * listing or house ad; the line-up reshuffles every so often so every business gets airtime.
 */
export class Billboards {
  constructor(scene, city) {
    this.city = city
    const sites = city.boardSites || new Float32Array(0)
    this.n = sites.length / 4
    this.group = new THREE.Group()
    scene.add(this.group)
    this.boards = []
    this.textures = new Map()
    this.ads = []
    this.timer = 0
    this.structGeo = billboardGeometry()
    this.structMat = modelMaterial({ roughness: 0.6, metalness: 0.3 })
    const faceGeo = this.faceGeo = new THREE.PlaneGeometry(10, 5)
    if (!this.n) return
    const structs = new THREE.InstancedMesh(this.structGeo, this.structMat, this.n)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0)
    for (let i = 0; i < this.n; i++) {
      const x = sites[i * 4], z = sites[i * 4 + 1], rot = sites[i * 4 + 2]
      p.set(x, 0, z); q.setFromAxisAngle(up, rot)
      structs.setMatrixAt(i, m.compose(p, q, s))
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.1 })
      const face = new THREE.Mesh(faceGeo, mat)
      face.position.set(x + Math.sin(rot) * 0.1, 12.2, z + Math.cos(rot) * 0.1)
      face.rotation.y = rot
      face.visible = false
      this.group.add(face)
      this.boards.push({ x, z, rot, face, ad: null })
    }
    structs.computeBoundingSphere()
    structs.castShadow = true
    this.group.add(structs)
    this.structs = structs
  }

  /** Rotation pool. An ad with weight w gets w times the share of an ordinary listing. */
  setAds(ads) {
    this.ads = ads.flatMap((a) => Array(a.weight || 1).fill(a))
    this._shuffle()
  }

  /** A billboard booked at a specific spot (Admin → World Billboards, placement "fixed"). */
  addFixed(ad, x, z, rot) {
    const mesh = new THREE.Mesh(this.structGeo, this.structMat)
    mesh.position.set(x, 0, z); mesh.rotation.y = rot
    mesh.castShadow = true
    this.group.add(mesh)
    const face = new THREE.Mesh(this.faceGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.1 }))
    face.position.set(x + Math.sin(rot) * 0.1, 12.2, z + Math.cos(rot) * 0.1)
    face.rotation.y = rot
    face.material.map = face.material.emissiveMap = this._texture(ad)
    this.group.add(face)
    this.boards.push({ x, z, rot, face, ad, fixed: true, extra: mesh })
  }

  clearFixed() {
    this.boards = this.boards.filter((b) => {
      if (!b.fixed) return true
      b.face.material.dispose(); this.group.remove(b.face, b.extra)
      return false
    })
  }

  _texture(ad) {
    if (!this.textures.has(ad.id)) this.textures.set(ad.id, posterTexture(ad))
    return this.textures.get(ad.id)
  }

  /** Deal the ads out to the boards: every ad is used before any repeats, in random order. */
  _shuffle() {
    if (!this.ads.length) return
    const deck = []
    while (deck.length < this.boards.length) {
      const round = [...this.ads]
      for (let i = round.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [round[i], round[j]] = [round[j], round[i]] }
      deck.push(...round)
    }
    this.boards.filter((b) => !b.fixed).forEach((b, i) => {
      b.ad = deck[i]
      b.seen = false
      b.face.material.map = this._texture(b.ad)
      b.face.material.emissiveMap = b.face.material.map
      b.face.material.needsUpdate = true
    })
  }

  /**
   * Wallscapes: big posters on the street-facing walls of tall buildings (slots found by the
   * city worker). A small pool of panels is moved onto the walls nearest the camera.
   */
  _updateWalls(camPos) {
    if (!this.ads.length) return
    if (!this.wallPool) {
      this.wallPool = []
      const geo = new THREE.PlaneGeometry(1, 0.5)
      for (let i = 0; i < 18; i++) {
        const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.1 }))
        m.visible = false
        this.group.add(m)
        this.wallPool.push(m)
      }
    }
    const near = []
    for (const ch of this.city.chunks) {
      const w = ch.walls
      if (!w || !w.length || Math.hypot(ch.x - camPos.x, ch.z - camPos.z) > 1500) continue
      for (let i = 0; i < w.length / 5; i++) {
        const x = w[i * 5] + ch.x, z = w[i * 5 + 2] + ch.z
        const d = (x - camPos.x) ** 2 + (z - camPos.z) ** 2
        if (d < 750 * 750) near.push([d, x, w[i * 5 + 1], z, w[i * 5 + 3], w[i * 5 + 4], (ch.cx * 7919 + ch.cz * 104729 + i * 31) >>> 0])
      }
    }
    near.sort((a, b) => a[0] - b[0])
    const glow = 0.12 + globalUniforms.uNight.value * 0.8
    this.wallPool.forEach((m, k) => {
      const s = near[k]
      m.visible = !!s
      if (!s) return
      const [, x, y, z, rot, w, key] = s
      m.position.set(x, y, z); m.rotation.y = rot; m.scale.set(w, w, 1)
      const ad = this.ads[key % this.ads.length]
      const tex = this._texture(ad)
      if (m.material.map !== tex) { m.material.map = m.material.emissiveMap = tex; m.material.needsUpdate = true }
      m.material.emissiveIntensity = glow
      m.userData.ad = ad
    })
  }

  update(dt, camPos) {
    this.wallTimer = (this.wallTimer || 0) - dt
    if (this.wallTimer <= 0) { this.wallTimer = 0.5; this._updateWalls(camPos) }
    if (!this.boards.length) return
    this.timer += dt
    if (this.timer > 45) { this.timer = 0; this._shuffle() }
    const glow = 0.12 + globalUniforms.uNight.value * 0.8
    for (const b of this.boards) {
      const d2 = (b.x - camPos.x) ** 2 + (b.z - camPos.z) ** 2
      b.face.visible = !!b.ad && d2 < 1800 * 1800
      if (b.face.visible) b.face.material.emissiveIntensity = glow
      // an impression = the board came within 150 m of the camera
      if (b.ad?.cms && !b.seen && d2 < 150 * 150) { b.seen = true; this.onImpression?.(b.ad) }
    }
  }

  /** Board under a ray (THREE.Raycaster) → { ad, distance } or null. */
  pick(raycaster) {
    const faces = this.boards.filter((b) => b.face.visible).map((b) => b.face)
    const walls = (this.wallPool || []).filter((m) => m.visible)
    const hit = raycaster.intersectObjects([...faces, ...walls], false)[0]
    if (!hit) return null
    if (hit.object.userData.ad) return { ad: hit.object.userData.ad, distance: hit.distance }
    const b = this.boards.find((bb) => bb.face === hit.object)
    return { ad: b.ad, distance: hit.distance }
  }

  nearest(x, z, maxDist) {
    let best = null, bd = maxDist * maxDist
    for (const b of this.boards) {
      const d = (b.x - x) ** 2 + (b.z - z) ** 2
      if (b.ad && d < bd) { bd = d; best = b }
    }
    return best
  }

  dispose() {
    for (const t of this.textures?.values() || []) t.dispose()
    this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose() } })
    this.group.removeFromParent()
  }
}

/** Map pin for businesses: a Wanda-yellow teardrop on a short stalk. */
function pinGeometry() {
  return merge([
    part(new THREE.SphereGeometry(1.6, 18, 12), [0xe0a800, 0xffd43b], { pos: [0, 7, 0] }),
    part(new THREE.ConeGeometry(1.25, 3.2, 18), 0xe0a800, { pos: [0, 4.9, 0], rot: [Math.PI, 0, 0] }),
    part(new THREE.CylinderGeometry(0.9, 0.9, 0.3, 18), 0x0f1419, { pos: [0, 7, 1.5], rot: [Math.PI / 2, 0, 0] }),
    part(new THREE.CylinderGeometry(0.9, 0.9, 0.3, 18), 0x0f1419, { pos: [0, 7, -1.5], rot: [Math.PI / 2, 0, 0] }),
    part(new THREE.CylinderGeometry(1.8, 2.2, 0.25, 24), 0x0f1419, { pos: [0, 0.12, 0] }),
  ])
}

/** Pins + clickable name chips for listings that can be placed in the 3D city. */
export class BusinessPins {
  constructor(scene, labels, onOpen) {
    this.labels = labels
    this.onOpen = onOpen
    this.group = new THREE.Group()
    scene.add(this.group)
    this.items = []
    this.geo = pinGeometry()
    this.mat = modelMaterial({ roughness: 0.35, emissive: 0x332200 })
  }

  setBusinesses(list) {
    for (const b of list) {
      if (!b.pos) continue
      const mesh = new THREE.Mesh(this.geo, this.mat)
      // fan out listings that share an approximate area so their pins don't overlap
      const k = this.items.filter((it) => Math.hypot(it.x - b.pos.x, it.z - b.pos.z) < 30).length
      const x = b.pos.x + (k ? Math.cos(k * 2.4) * 22 * Math.sqrt(k) : 0), z = b.pos.z + (k ? Math.sin(k * 2.4) * 22 * Math.sqrt(k) : 0)
      mesh.position.set(x, 0, z)
      mesh.castShadow = true
      this.group.add(mesh)
      const node = document.createElement('button')
      node.type = 'button'
      node.className = 'ww-bizchip'
      const logo = b.logo ? `<img alt="" src="${encodeURI(b.logo)}" loading="lazy" referrerpolicy="no-referrer">` : '<span class="ww-bizchip__ini"></span>'
      node.innerHTML = `${logo}<span class="ww-bizchip__txt"><b></b><small></small></span>`
      if (!b.logo) node.querySelector('.ww-bizchip__ini').textContent = initials(b.name)
      node.querySelector('b').textContent = b.name
      node.querySelector('small').textContent = b.approx ? `Around ${b.placeName}` : b.category || 'On Wanda'
      node.addEventListener('click', (e) => { e.stopPropagation(); this.onOpen?.(b) })
      node.addEventListener('pointerdown', (e) => e.stopPropagation())
      const label = this.labels.add({ node, pos: new THREE.Vector3(x, 10.5, z), className: 'ww-label--biz', maxDist: 900 })
      this.items.push({ biz: b, x, z, mesh, label })
    }
  }

  setVisible(v) {
    this.group.visible = v
    for (const it of this.items) it.label.visible = v
  }

  update(dt) {
    for (const it of this.items) it.mesh.rotation.y += dt * 0.8
  }

  nearest(x, z, maxDist) {
    let best = null, bd = maxDist * maxDist
    for (const it of this.items) {
      const d = (it.x - x) ** 2 + (it.z - z) ** 2
      if (d < bd) { bd = d; best = it }
    }
    return best
  }

  dispose() {
    for (const it of this.items) this.labels.remove(it.label)
    this.geo.dispose(); this.mat.dispose()
    this.group.removeFromParent()
  }
}
