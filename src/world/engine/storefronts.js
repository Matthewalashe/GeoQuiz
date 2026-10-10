import * as THREE from 'three'
import { globalUniforms } from './materials.js'
import { toWorld } from './geo.js'

/**
 * Shop signboards over street-facing awnings — the city's small ad spaces.
 * Every sign samples one cell of a shared 4×16 texture atlas, so a whole chunk of signs is a
 * single instanced draw. Cells: Wanda listings and CMS storefront ads first, then everyday
 * Lagos shop names. Wanda signs carry a gold "ON WANDA" tag and open the listing when tapped.
 */
const COLS = 4, ROWS = 16, CELLS = COLS * ROWS
const CW = 512, CH = 128

const GENERIC = [
  ['Mama Nkechi Provisions', 'Provisions · Drinks'], ['Blessed Hands Unisex Salon', 'Hair · Nails'], ['Iya Basira Buka', 'Amala · Ewedu · Gbegiri'],
  ['God’s Favour Pharmacy', 'Patent medicine store'], ['Sharp Sharp Phone Repairs', 'Screens · Batteries'], ['Owambe Fabrics & Lace', 'Aso-oke · Ankara · Lace'],
  ['POS · Transfer · Airtime', 'Withdraw here'], ['Chop Life Restaurant', 'Jollof · Fried rice'], ['De Calabar Kitchen', 'Afang · Edikang Ikong'],
  ['Alhaji Bello Electronics', 'TVs · Fans · Generators'], ['Grace Supermarket', 'Groceries'], ['Mr Fix It Computers', 'Laptops · Printers'],
  ['Glory Boutique', 'Fashion'], ['Tasty Suya Spot', 'Suya · Kilishi'], ['Ankara Palace', 'Made in Nigeria fashion'], ['Eko Gas Refill', 'Cooking gas'],
  ['Joy Bakery', 'Agege bread · Meat pie'], ['New Era Barbing Saloon', 'Haircut · Shave'], ['Covenant Printing Press', 'Flex · Banners · Cards'],
  ['Royal Tailoring', 'Agbada · Kaftan'], ['Smart Kidz Bookshop', 'Books · Stationery'], ['Ola Cool Drinks', 'Chilled drinks'],
  ['Naija Jollof Hub', 'Party jollof'], ['Fresh Fish & Pepper', 'Point and kill'], ['Divine Mercy Chemist', 'Pharmacy'],
  ['Precious Gele & Makeup', 'Events'], ['Mega Shoes Plaza', 'Shoes · Bags'], ['Mallam Sani Shop', 'Kiosk · Mai shai'],
  ['Aba Made Leather', 'Made in Nigeria'], ['Kola Paint Centre', 'Paints · Hardware'], ['Olu Cyber Cafe', 'Printing · Typing · Scanning'],
  ['Zobo & Kunu Corner', 'Local drinks'], ['Lagos Plantain Chips', 'Made in Nigeria snacks'], ['Ade Furniture Works', 'Made in Nigeria furniture'],
  ['Ewa Agoyin Joint', 'Beans · Agege bread'], ['Hope Clinic & Maternity', 'Health'],
]
/** Which kind of shop a sign is (decides the interior and what's for sale). */
export function shopKind(cell) {
  if (!cell) return 'provisions'
  if (cell.wanda) return 'wanda'
  const t = `${cell.name} ${cell.sub}`.toLowerCase()
  if (/buka|restaurant|kitchen|jollof|suya|bakery|bread|ewa|agoyin|chips|snack|drinks|zobo|kunu|fish|food/.test(t)) return 'food'
  if (/pharm|chemist|clinic|maternity|medicine/.test(t)) return 'pharmacy'
  if (/fabric|lace|boutique|fashion|tailor|gele|shoe|leather|ankara|aso/.test(t)) return 'fashion'
  if (/salon|barb|hair|nails|makeup/.test(t)) return 'salon'
  return 'provisions'
}

const SIGN_COLORS = ['#c8312b', '#1d5aa8', '#0e7c66', '#f5c518', '#e07b2e', '#7b3fa0', '#1f9aa0', '#0f1419', '#a8432f', '#f4f4f0']
const hash = (n) => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
const textOn = (bg) => (['#f5c518', '#f4f4f0'].includes(bg) ? '#0f1419' : '#ffffff')

export class Storefronts {
  constructor(scene, city) {
    this.city = city
    this.group = new THREE.Group()
    scene.add(this.group)
    this.canvas = document.createElement('canvas')
    this.canvas.width = CW * COLS; this.canvas.height = CH * ROWS
    this.atlas = new THREE.CanvasTexture(this.canvas)
    this.atlas.colorSpace = THREE.SRGBColorSpace
    this.atlas.anisotropy = 4
    this.material = this._material()
    this.cells = [] // cell → content { name, sub, wanda?, ad? }
    this.chunks = city.chunks.filter((c) => c.signs && c.signs.length).map((c) => ({ c, mesh: null, count: c.signs.length / 5 }))
    this.fixed = new Map() // global slot key → cell for location-booked storefront ads
    this.setContent([], [])
  }

  _material() {
    const mat = new THREE.MeshStandardMaterial({ map: this.atlas, emissive: 0xffffff, emissiveMap: this.atlas, emissiveIntensity: 0.05, roughness: 0.6, side: THREE.FrontSide })
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uNight = globalUniforms.uNight
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float iCell;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>
          {
            vec2 cellOff = vec2(mod(iCell, ${COLS}.0) / ${COLS}.0, 1.0 - (floor(iCell / ${COLS}.0) + 1.0) / ${ROWS}.0);
            vec2 cellScale = vec2(1.0 / ${COLS}.0, 1.0 / ${ROWS}.0);
            vMapUv = vMapUv * cellScale + cellOff;
            vEmissiveMapUv = vEmissiveMapUv * cellScale + cellOff;
          }`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNight;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.08 + uNight * 1.2;')
    }
    mat.customProgramCacheKey = () => 'wanda-storefront-v1'
    return mat
  }

  /** Paint the atlas: Wanda listings + storefront ads, then generic Lagos shops. */
  setContent(listings, ads) {
    const g = this.canvas.getContext('2d')
    const wanda = [
      ...ads.map((a) => ({ name: a.name, sub: a.category || 'On Wanda', wanda: true, ad: a, color: a.color })),
      ...listings.map((b) => ({ name: b.name, sub: b.category || 'On Wanda', wanda: true, biz: b })),
    ].slice(0, 28)
    this.cells = [...wanda]
    for (let i = 0; this.cells.length < CELLS; i++) {
      const [name, sub] = GENERIC[i % GENERIC.length]
      this.cells.push({ name, sub, color: SIGN_COLORS[(i * 7) % SIGN_COLORS.length] })
    }
    this.wandaCells = wanda.length
    this.cells.forEach((cell, k) => this._paint(g, cell, k))
    this.atlas.needsUpdate = true
    // booked locations: the nearest sign slot to each storefront ad shows it
    this.fixed.clear()
    wanda.forEach((cell, k) => {
      const a = cell.ad
      if (!a || !Number.isFinite(a.lat) || !Number.isFinite(a.lng)) return
      const w = toWorld(a.lat, a.lng)
      let best = null, bd = 80 * 80
      for (const ch of this.chunks) {
        const s = ch.c.signs
        for (let i = 0; i < ch.count; i++) {
          const d = (s[i * 5] + ch.c.x - w.x) ** 2 + (s[i * 5 + 2] + ch.c.z - w.z) ** 2
          if (d < bd) { bd = d; best = `${ch.c.cx},${ch.c.cz},${i}` }
        }
      }
      if (best) this.fixed.set(best, k)
    })
    for (const ch of this.chunks) if (ch.mesh) this._assign(ch)
  }

  _paint(g, cell, k) {
    const x = (k % COLS) * CW, y = Math.floor(k / COLS) * CH
    const bg = cell.wanda ? (cell.color || '#0f1419') : cell.color
    g.fillStyle = bg; g.fillRect(x, y, CW, CH)
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x, y, CW, 10)
    const fg = cell.wanda ? '#ffffff' : textOn(bg)
    g.textAlign = 'center'; g.fillStyle = fg
    let size = 50
    g.font = `800 ${size}px system-ui, sans-serif`
    const maxW = cell.wanda ? CW - 150 : CW - 30
    while (g.measureText(cell.name).width > maxW && size > 22) { size -= 2; g.font = `800 ${size}px system-ui, sans-serif` }
    const cx = cell.wanda ? x + (CW - 120) / 2 : x + CW / 2
    g.fillText(cell.name, cx, y + 64)
    g.font = '600 24px system-ui, sans-serif'; g.globalAlpha = 0.8
    let sub = cell.sub
    if (g.measureText(sub).width > maxW) {
      while (sub.length > 1 && g.measureText(sub + '…').width > maxW) sub = sub.slice(0, -1)
      sub = sub.trimEnd() + '…'
    }
    g.fillText(sub, cx, y + 102); g.globalAlpha = 1
    if (cell.wanda) {
      g.strokeStyle = '#f5c518'; g.lineWidth = 8; g.strokeRect(x + 4, y + 4, CW - 8, CH - 8)
      g.fillStyle = '#f5c518'; g.fillRect(x + CW - 120, y + 30, 104, 68)
      g.fillStyle = '#0f1419'; g.font = '800 22px system-ui, sans-serif'
      g.fillText('ON', x + CW - 68, y + 58); g.fillText('WANDA', x + CW - 68, y + 86)
    }
  }

  /** Content cell for a sign slot: deterministic per slot so signs never flicker. */
  _cellFor(ch, i) {
    const key = `${ch.c.cx},${ch.c.cz},${i}`
    if (this.fixed.has(key)) return this.fixed.get(key)
    const r = hash((ch.c.cx * 73856093) ^ (ch.c.cz * 19349663) ^ (i * 83492791))
    if (this.wandaCells && r < 0.18) return Math.floor((r / 0.18) * this.wandaCells) % this.wandaCells
    return this.wandaCells + Math.floor(r * 9973) % (CELLS - this.wandaCells)
  }

  _assign(ch) {
    const attr = ch.mesh.geometry.getAttribute('iCell')
    for (let i = 0; i < ch.count; i++) attr.setX(i, this._cellFor(ch, i))
    attr.needsUpdate = true
  }

  _build(ch) {
    const geo = new THREE.PlaneGeometry(1, 0.9)
    geo.setAttribute('iCell', new THREE.InstancedBufferAttribute(new Float32Array(ch.count), 1))
    const mesh = new THREE.InstancedMesh(geo, this.material, ch.count)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
    const s = ch.c.signs
    for (let i = 0; i < ch.count; i++) {
      p.set(s[i * 5] + ch.c.x, s[i * 5 + 1], s[i * 5 + 2] + ch.c.z)
      q.setFromAxisAngle(up, s[i * 5 + 3])
      sc.set(s[i * 5 + 4], 1, 1)
      mesh.setMatrixAt(i, m.compose(p, q, sc))
    }
    mesh.computeBoundingSphere()
    ch.mesh = mesh
    this._assign(ch)
    this.group.add(mesh)
  }

  update(camPos, enabled = true) {
    for (const ch of this.chunks) {
      const d = Math.hypot(ch.c.x - camPos.x, ch.c.z - camPos.z) - 700
      const show = enabled && d < 260 && camPos.y < 300
      if (show && !ch.mesh) this._build(ch)
      if (ch.mesh) ch.mesh.visible = show
    }
  }

  /** The shop door nearest to (x, z) within maxDist: { cell, kind, x, z, rot, key } or null. */
  nearestShop(x, z, maxDist = 7) {
    let best = null, bd = maxDist * maxDist
    for (const ch of this.chunks) {
      if (Math.abs(ch.c.x - x) > 600 || Math.abs(ch.c.z - z) > 600) continue
      const s = ch.c.signs
      for (let i = 0; i < ch.count; i++) {
        // the door is at street level, just below the sign
        const sx = s[i * 5] + ch.c.x, sz = s[i * 5 + 2] + ch.c.z
        const d = (sx - x) ** 2 + (sz - z) ** 2
        if (d < bd) { bd = d; best = { ch, i, sx, sz, rot: s[i * 5 + 3] } }
      }
    }
    if (!best) return null
    const cell = this.cells[this._cellFor(best.ch, best.i)]
    return { cell, kind: shopKind(cell), x: best.sx, z: best.sz, rot: best.rot, key: `${best.ch.c.cx},${best.ch.c.cz},${best.i}` }
  }

  /** Sign under a ray → its content ({ biz } or { ad }), Wanda signs only. */
  pick(raycaster) {
    const meshes = this.chunks.filter((ch) => ch.mesh?.visible).map((ch) => ch.mesh)
    const hit = raycaster.intersectObjects(meshes, false)[0]
    if (!hit || hit.instanceId === undefined || hit.distance > 120) return null
    const ch = this.chunks.find((c) => c.mesh === hit.object)
    const cell = this.cells[this._cellFor(ch, hit.instanceId)]
    return cell?.wanda ? (cell.biz || cell.ad) : null
  }

  dispose() {
    for (const ch of this.chunks) ch.mesh?.geometry.dispose()
    this.material.dispose()
    this.atlas.dispose()
    this.group.removeFromParent()
  }
}
