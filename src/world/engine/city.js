import * as THREE from 'three'
import { createBuildingMaterial, createRoadMaterial, createSidewalkMaterial, createGroundMaterial, createLandMaterial, createWaterMaterial, createFoliageMaterial, globalUniforms } from './materials.js'
import { palmGeometry, broadleafGeometry, bushGeometry, farTreeGeometry, pillarGeometry, pillarCapGeometry, roofPropGeometries, lampPoleGeometry, lampHeadGeometry, modelMaterial } from './models.js'

const DATA_URL = '/world/lagos'
const _up = new THREE.Vector3(0, 1, 0)
const GZ_SIZE_HINT = 2_700_000

/** Downloads the pre-gzipped city (see scripts/bake-lagos-world.mjs) and inflates it. */
async function fetchWithProgress(url, onProgress) {
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error(`Could not load ${url} (${res.status})`)
  const total = Number(res.headers.get('content-length')) || GZ_SIZE_HINT
  const reader = res.body.getReader()
  const chunks = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value); size += value.length
    onProgress(Math.min(1, size / total))
  }
  const bytes = new Uint8Array(size)
  let o = 0
  for (const c of chunks) { bytes.set(c, o); o += c.length }
  // Some servers (e.g. the Vite dev server) send .gz with Content-Encoding: gzip, so the browser
  // has already inflated it — only inflate when the gzip magic bytes are still there.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes.buffer
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser is too old for Wanda World (no DecompressionStream support).')
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

/**
 * Loads the baked city, builds it off-thread and returns a City.
 * exclusions: [{x, z, r}] areas where OSM buildings make way for custom landmark models.
 */
export async function loadCity({ onProgress, exclusions = [], quality = 'high' }) {
  onProgress(0.01, 'Downloading Lagos…')
  const meta = await (await fetch(`${DATA_URL}.json`)).json()
  const buffer = await fetchWithProgress(`${DATA_URL}.bin.gz?v=${meta.binVersion}`, (p) => onProgress(0.02 + p * 0.38, 'Downloading Lagos…'))
  const worker = new Worker(new URL('./cityWorker.js', import.meta.url), { type: 'module' })
  const built = await new Promise((resolve, reject) => {
    worker.onmessage = (e) => {
      const m = e.data
      if (m.type === 'progress') onProgress(0.4 + m.p * 0.55, m.label)
      else if (m.type === 'done') resolve(m)
      else if (m.type === 'error') reject(new Error(m.message))
    }
    worker.onerror = (e) => reject(new Error(e.message || 'City worker failed'))
    worker.postMessage({ type: 'build', buffer, meta, exclusions }, [buffer])
  })
  worker.terminate()
  return new City(meta, built, quality)
}

export class City {
  constructor(meta, built, quality) {
    this.meta = meta
    this.bounds = meta.bounds
    this.quality = quality
    this.group = new THREE.Group()
    this.group.name = 'city'
    this.colliders = [] // landmark circles {x, z, r}

    this.buildingMaterial = createBuildingMaterial()
    this._buildBase()
    this._buildGround(built.ground)
    this._buildWater(built.water)
    this._buildRoads(built.roads)
    this._buildSidewalks(built.roads.walk)
    this._buildChunks(built.chunks)
    this._indexDecks(built.roads.decks)
    this._buildPillars(built.roads.pillars)
    this._buildLamps(built.furniture.lamps)
    // billboard sites [x, z, rotY, width] — dressed by the Billboards system
    this.boardSites = built.furniture.boards
    this._indexDrive(built.roads.drive, built.roads.driveIndex)
    this.waterGrid = built.waterGrid
    this.setShadows(quality === 'high')
  }

  // ─── construction ─────────────────────────────────────
  _buildBase() {
    const b = this.bounds, pad = 20000
    const land = new THREE.Mesh(new THREE.PlaneGeometry(b.maxX - b.minX + pad * 2, b.maxZ - b.minZ + pad), createLandMaterial())
    land.rotation.x = -Math.PI / 2
    land.position.set((b.minX + b.maxX) / 2, -0.02, (b.minZ - pad + b.maxZ) / 2)
    land.receiveShadow = true
    this.group.add(land)
    // open sea beyond the data; no polygon offset so it never wins against the land plane above it
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(160000, 160000), createWaterMaterial({ offset: false }))
    ocean.rotation.x = -Math.PI / 2
    ocean.position.y = -3
    this.group.add(ocean)
    this.waterMaterialOcean = ocean.material
  }

  _buildGround({ pos, col, idx }) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 4, true))
    g.setIndex(new THREE.BufferAttribute(idx, 1))
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, createGroundMaterial())
    m.receiveShadow = true
    this.group.add(m)
  }

  _buildWater({ pos, col, idx }) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('wcls', new THREE.BufferAttribute(col, 4, true))
    g.setIndex(new THREE.BufferAttribute(idx, 1))
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, createWaterMaterial())
    m.receiveShadow = true
    this.group.add(m)
  }

  _buildRoads({ pos, uv, info, idx }) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('ruv', new THREE.BufferAttribute(uv, 2))
    g.setAttribute('rinfo', new THREE.BufferAttribute(info, 4, true))
    g.setIndex(new THREE.BufferAttribute(idx, 1))
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, createRoadMaterial())
    m.receiveShadow = true
    m.castShadow = true
    this.roads = m
    this.group.add(m)
  }

  _buildSidewalks({ pos, uv, idx }) {
    if (!idx.length) return
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('ruv', new THREE.BufferAttribute(uv, 3))
    g.setIndex(new THREE.BufferAttribute(idx, 1))
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, createSidewalkMaterial())
    m.receiveShadow = true
    this.group.add(m)
  }

  /** Bridge piers: a column under the deck plus a hammerhead cap as wide as the road. */
  _buildPillars(data) {
    const n = data.length / 4
    if (!n) return
    const mat = modelMaterial({ roughness: 0.9 })
    const cols = new THREE.InstancedMesh(pillarGeometry(), mat, n)
    const caps = new THREE.InstancedMesh(pillarCapGeometry(), mat, n)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3()
    for (let i = 0; i < n; i++) {
      const x = data[i * 4], top = data[i * 4 + 1], z = data[i * 4 + 2], w = data[i * 4 + 3]
      const r = Math.min(1.5, Math.max(0.8, w / 10))
      p.set(x, -3, z)
      s.set(r, top + 3 - 0.9, r)
      cols.setMatrixAt(i, m.compose(p, q, s))
      // cap runs across the deck: find the deck direction from the nearest deck segment
      const yaw = this._deckYawNear(x, z)
      q.setFromAxisAngle(_up, yaw)
      p.set(x, top - 0.45, z)
      s.set(w * 0.8, 0.9, 1.8)
      caps.setMatrixAt(i, m.compose(p, q, s))
      q.identity()
    }
    for (const mesh of [cols, caps]) {
      mesh.computeBoundingSphere()
      mesh.castShadow = true
      mesh.receiveShadow = true
      this.group.add(mesh)
    }
  }

  _deckYawNear(x, z) {
    const d = this.decks
    let best = 0, bd = Infinity
    for (const i of this.deckGrid.get(Math.floor(x / 40) * 100003 + Math.floor(z / 40)) || []) {
      const ax = d[i * 7], az = d[i * 7 + 2], bx = d[i * 7 + 3], bz = d[i * 7 + 5]
      const dd = ((ax + bx) / 2 - x) ** 2 + ((az + bz) / 2 - z) ** 2
      if (dd < bd) { bd = dd; best = Math.atan2(bx - ax, bz - az) }
    }
    return best
  }

  /** Street lamps; the heads glow after dark. */
  _buildLamps(data) {
    const n = data.length / 4
    if (!n) return
    const poleMat = modelMaterial({ roughness: 0.5, metalness: 0.4 })
    const headMat = new THREE.MeshStandardMaterial({ color: 0xcfd2d6, emissive: 0xffd9a0, roughness: 0.4 })
    headMat.onBeforeCompile = (shader) => {
      shader.uniforms.uNight = globalUniforms.uNight
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNight;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uNight * 2.5;')
    }
    headMat.customProgramCacheKey = () => 'wanda-lamphead-v1'
    const poleGeo = lampPoleGeometry(), headGeo = lampHeadGeometry()
    // bucket per 1 km cell so distant lamps can be culled
    const cs = this.meta.chunkSize, buckets = new Map()
    for (let i = 0; i < n; i++) {
      const k = `${Math.floor(data[i * 4] / cs)},${Math.floor(data[i * 4 + 2] / cs)}`
      if (!buckets.has(k)) buckets.set(k, [])
      buckets.get(k).push(i)
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3()
    this.lampCells = []
    for (const [k, list] of buckets) {
      const [cx, cz] = k.split(',').map(Number)
      const poles = new THREE.InstancedMesh(poleGeo, poleMat, list.length)
      const heads = new THREE.InstancedMesh(headGeo, headMat, list.length)
      list.forEach((i, j) => {
        p.set(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
        q.setFromAxisAngle(_up, data[i * 4 + 3])
        m.compose(p, q, s)
        poles.setMatrixAt(j, m); heads.setMatrixAt(j, m)
      })
      for (const mesh of [poles, heads]) { mesh.computeBoundingSphere(); mesh.visible = false; this.group.add(mesh) }
      this.lampCells.push({ x: (cx + 0.5) * cs, z: (cz + 0.5) * cs, poles, heads })
    }
  }

  _buildChunks(chunks) {
    const treeGeos = [palmGeometry(), broadleafGeometry(), bushGeometry()]
    const farGeo = farTreeGeometry()
    const treeMat = createFoliageMaterial()
    this.treeMaterial = treeMat
    const propGeos = roofPropGeometries()
    const propMat = modelMaterial({ roughness: 0.6 })
    const TANK_TINTS = [0xffffff, 0xffffff, 0x9cc4ff, 0xf2f2f2].map((h) => new THREE.Color(h))
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color()
    this.chunks = []
    for (const ch of chunks) {
      const group = new THREE.Group()
      group.position.set(ch.ox, 0, ch.oz)
      const entry = { cx: ch.cx, cz: ch.cz, x: ch.ox, z: ch.oz, group, major: null, minor: null, treesNear: [], treesFar: null, props: [], signs: ch.signs || null, walls: ch.walls || null, segs: ch.segs, grid: null }
      // rooftop clutter (near LOD only)
      if (ch.props && ch.props.length) {
        const P = ch.props, byType = [[], [], [], []]
        for (let i = 0; i < P.length / 5; i++) byType[P[i * 5 + 4]].push(i)
        byType.forEach((list, t) => {
          if (!list.length) return
          const mesh = new THREE.InstancedMesh(propGeos[t], propMat, list.length)
          list.forEach((i, k) => {
            p.set(P[i * 5], P[i * 5 + 1], P[i * 5 + 2])
            q.setFromAxisAngle(up, P[i * 5 + 3])
            mesh.setMatrixAt(k, m.compose(p, q, s.setScalar(1)))
            if (t === 0) mesh.setColorAt(k, TANK_TINTS[i % TANK_TINTS.length])
          })
          mesh.computeBoundingSphere()
          mesh.visible = false
          group.add(mesh)
          entry.props.push(mesh)
        })
      }
      for (const key of ['major', 'minor']) {
        const d = ch[key]
        if (!d) continue
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3))
        g.setAttribute('fac', new THREE.BufferAttribute(d.fac, 2))
        g.setAttribute('bd', new THREE.BufferAttribute(d.bd, 4, true))
        g.setIndex(new THREE.BufferAttribute(d.idx, 1))
        g.computeBoundingSphere()
        const mesh = new THREE.Mesh(g, this.buildingMaterial)
        mesh.scale.setScalar(0.1)
        mesh.matrixAutoUpdate = false
        mesh.updateMatrix()
        group.add(mesh)
        entry[key] = mesh
      }
      if (ch.trees) {
        const { data, count } = ch.trees
        const byType = [[], [], []]
        for (let i = 0; i < count; i++) byType[data[i * 5 + 4]].push(i)
        const place = (mesh, k, i) => {
          p.set(data[i * 5] - ch.ox, 0, data[i * 5 + 1] - ch.oz)
          q.setFromAxisAngle(up, data[i * 5 + 3])
          s.setScalar(data[i * 5 + 2])
          mesh.setMatrixAt(k, m.compose(p, q, s))
          const r = (i * 0.618) % 1
          mesh.setColorAt(k, c.setRGB(0.85 + r * 0.25, 0.9 + r * 0.15, 0.85 + (1 - r) * 0.2))
        }
        byType.forEach((list, t) => {
          if (!list.length) return
          const mesh = new THREE.InstancedMesh(treeGeos[t], treeMat, list.length)
          list.forEach((i, k) => place(mesh, k, i))
          mesh.computeBoundingSphere()
          mesh.castShadow = true
          mesh.visible = false
          group.add(mesh)
          entry.treesNear.push(mesh)
        })
        const far = new THREE.InstancedMesh(farGeo, treeMat, count)
        for (let i = 0; i < count; i++) place(far, i, i)
        far.computeBoundingSphere()
        group.add(far)
        entry.treesFar = far
      }
      this.group.add(group)
      this.chunks.push(entry)
    }
  }

  setShadows(on) {
    for (const ch of this.chunks) {
      for (const mesh of [ch.major, ch.minor]) if (mesh) { mesh.castShadow = on; mesh.receiveShadow = on }
    }
  }

  /** Distance-based level of detail; call a few times per second. */
  updateLod(camera, { altitude = 2, low = false } = {}) {
    const cx = camera.position.x, cz = camera.position.z
    const half = this.meta.chunkSize * 0.7
    const minorDist = (low ? 900 : 2200) + altitude * (low ? 0.6 : 1.4)
    const nearTrees = (low ? 220 : 380) + altitude * 0.4
    const propDist = (low ? 0 : 300) + altitude * 0.3
    const lampDist = (low ? 300 : 600) + altitude * 0.5
    const night = globalUniforms.uNight.value > 0.3
    for (const lc of this.lampCells || []) {
      const d = Math.max(0, Math.hypot(lc.x - cx, lc.z - cz) - half)
      lc.poles.visible = d < lampDist
      // glowing heads read from much further away after dark
      lc.heads.visible = d < (night ? lampDist * 2.5 : lampDist)
    }
    const farTrees = (low ? 1800 : 3800) + altitude * 1.2
    const farFraction = altitude > 1200 ? 0.35 : altitude > 400 ? 0.6 : 1
    for (const ch of this.chunks) {
      const d = Math.max(0, Math.hypot(ch.x - cx, ch.z - cz) - half)
      if (ch.minor) ch.minor.visible = d < minorDist
      const near = d < nearTrees
      for (const t of ch.treesNear) t.visible = near
      const propsOn = d < propDist && altitude < 600
      for (const pm of ch.props) pm.visible = propsOn
      if (ch.treesFar) {
        ch.treesFar.visible = !near && d < farTrees
        ch.treesFar.count = Math.max(1, Math.floor(ch.treesFar.instanceMatrix.count * farFraction))
      }
    }
  }

  // ─── queries ──────────────────────────────────────────
  isWater(x, z) {
    const w = this.waterGrid
    const i = Math.floor((x - w.x0) / w.cell), j = Math.floor((z - w.z0) / w.cell)
    if (i < 0 || j < 0 || i >= w.w || j >= w.h) return z > this.bounds.maxZ // the open ocean lies south
    const k = j * w.w + i
    return (w.bits[k >> 3] & (1 << (k & 7))) !== 0
  }

  _indexDecks(decks) {
    this.decks = decks
    this.deckGrid = new Map()
    const C = 40
    for (let i = 0; i < decks.length / 7; i++) {
      const x0 = decks[i * 7], z0 = decks[i * 7 + 2], x1 = decks[i * 7 + 3], z1 = decks[i * 7 + 5], r = decks[i * 7 + 6]
      for (let gx = Math.floor((Math.min(x0, x1) - r) / C); gx <= Math.floor((Math.max(x0, x1) + r) / C); gx++) {
        for (let gz = Math.floor((Math.min(z0, z1) - r) / C); gz <= Math.floor((Math.max(z0, z1) + r) / C); gz++) {
          const k = gx * 100003 + gz
          let l = this.deckGrid.get(k)
          if (!l) { l = []; this.deckGrid.set(k, l) }
          l.push(i)
        }
      }
    }
  }

  /** Height of a bridge deck under (x,z) that is reachable from `fromY`, or null. */
  deckAt(x, z, fromY, step = 1.6) {
    const l = this.deckGrid.get(Math.floor(x / 40) * 100003 + Math.floor(z / 40))
    if (!l) return null
    const d = this.decks
    let best = null
    for (const i of l) {
      const ax = d[i * 7], ay = d[i * 7 + 1], az = d[i * 7 + 2], bx = d[i * 7 + 3], by = d[i * 7 + 4], bz = d[i * 7 + 5], r = d[i * 7 + 6]
      const vx = bx - ax, vz = bz - az, len2 = vx * vx + vz * vz || 1
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / len2))
      const px = ax + vx * t, pz = az + vz * t
      if ((x - px) ** 2 + (z - pz) ** 2 > (r + 0.3) ** 2) continue
      const y = ay + (by - ay) * t
      if (Math.abs(y - fromY) <= step && (best === null || Math.abs(y - fromY) < Math.abs(best - fromY))) best = y
    }
    return best
  }

  _segGrid(ch) {
    if (ch.grid) return ch.grid
    const C = 20, grid = new Map(), s = ch.segs
    for (let i = 0; i < s.length / 5; i++) {
      const x0 = s[i * 5], z0 = s[i * 5 + 1], x1 = s[i * 5 + 2], z1 = s[i * 5 + 3]
      for (let gx = Math.floor(Math.min(x0, x1) / C); gx <= Math.floor(Math.max(x0, x1) / C); gx++) {
        for (let gz = Math.floor(Math.min(z0, z1) / C); gz <= Math.floor(Math.max(z0, z1) / C); gz++) {
          const k = gx * 100003 + gz
          let l = grid.get(k)
          if (!l) { l = []; grid.set(k, l) }
          l.push(i)
        }
      }
    }
    ch.grid = grid
    return grid
  }

  _chunkAt(x, z) {
    const cs = this.meta.chunkSize
    const cx = Math.floor(x / cs), cz = Math.floor(z / cs)
    if (!this._chunkIndex) {
      this._chunkIndex = new Map()
      for (const ch of this.chunks) this._chunkIndex.set(`${ch.cx},${ch.cz}`, ch)
    }
    return this._chunkIndex.get(`${cx},${cz}`)
  }

  /** Push a circle out of building walls and landmark colliders. Returns adjusted {x, z, hit}. */
  resolveCircle(x, z, r) {
    let hit = false
    const near = new Set()
    for (const [ox, oz] of [[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]]) {
      const ch = this._chunkAt(x + ox, z + oz)
      if (ch) near.add(ch)
    }
    for (let it = 0; it < 3; it++) {
      for (const ch of near) {
        const grid = this._segGrid(ch), s = ch.segs
        const gx0 = Math.floor((x - r) / 20), gx1 = Math.floor((x + r) / 20), gz0 = Math.floor((z - r) / 20), gz1 = Math.floor((z + r) / 20)
        for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
          const l = grid.get(gx * 100003 + gz)
          if (!l) continue
          for (const i of l) {
            const ax = s[i * 5], az = s[i * 5 + 1], bx = s[i * 5 + 2], bz = s[i * 5 + 3]
            const vx = bx - ax, vz = bz - az, len2 = vx * vx + vz * vz || 1
            const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / len2))
            const px = ax + vx * t, pz = az + vz * t
            const dx = x - px, dz = z - pz, d2 = dx * dx + dz * dz
            if (d2 < r * r) {
              const d = Math.sqrt(d2) || 1e-4
              x = px + dx / d * r; z = pz + dz / d * r
              hit = true
            }
          }
        }
      }
      for (const c of this.colliders) {
        // circle {x, z, r} or capsule {x, z, bx, bz, r}
        let cx = c.x, cz = c.z
        if (c.bx !== undefined) {
          const vx = c.bx - c.x, vz = c.bz - c.z, len2 = vx * vx + vz * vz || 1
          const t = Math.max(0, Math.min(1, ((x - c.x) * vx + (z - c.z) * vz) / len2))
          cx = c.x + vx * t; cz = c.z + vz * t
        }
        const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), min = c.r + r
        if (d < min) { const k = min / (d || 1e-4); x = cx + dx * k; z = cz + dz * k; hit = true }
      }
    }
    return { x, z, hit }
  }

  /**
   * Fraction (0..1) along the segment where it first crosses a building wall; 1 = clear.
   * With heights (y0 → y1) a wall only counts if it rises above the sight line at that point.
   */
  rayWalls(x0, z0, x1, z1, y0, y1) {
    let best = 1
    const dx = x1 - x0, dz = z1 - z0
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 10))
    const tested = new Set()
    for (let i = 0; i <= steps; i++) {
      const x = x0 + dx * i / steps, z = z0 + dz * i / steps
      const ch = this._chunkAt(x, z)
      if (!ch) continue
      const l = this._segGrid(ch).get(Math.floor(x / 20) * 100003 + Math.floor(z / 20))
      if (!l) continue
      const sg = ch.segs
      for (const k of l) {
        const key = k * 1000 + ch.cx * 31 + ch.cz
        if (tested.has(key)) continue
        tested.add(key)
        const ax = sg[k * 5], az = sg[k * 5 + 1], ex = sg[k * 5 + 2] - ax, ez = sg[k * 5 + 3] - az
        const den = dx * ez - dz * ex
        if (Math.abs(den) < 1e-9) continue
        const t = ((ax - x0) * ez - (az - z0) * ex) / den
        const u = ((ax - x0) * dz - (az - z0) * dx) / den
        if (t < 0 || t > 1 || u < 0 || u > 1 || t >= best) continue
        if (y0 !== undefined && sg[k * 5 + 4] < y0 + (y1 - y0) * t) continue
        best = t
      }
    }
    return best
  }

  /** Is (x,z) inside a building footprint? (ray-cast against the chunk's walls) */
  insideBuilding(x, z) {
    const ch = this._chunkAt(x, z)
    if (!ch) return false
    const s = ch.segs
    let crossings = 0
    for (let i = 0; i < s.length / 5; i++) {
      const ax = s[i * 5], az = s[i * 5 + 1], bx = s[i * 5 + 2], bz = s[i * 5 + 3]
      if ((az > z) !== (bz > z) && x < ax + (z - az) / (bz - az) * (bx - ax)) crossings++
    }
    return crossings % 2 === 1
  }

  _indexDrive(pts, index) {
    this.drivePts = pts
    this.driveLines = []
    for (let i = 0; i < index.length / 4; i++) {
      const start = index[i * 4], count = index[i * 4 + 1]
      let len = 0
      for (let k = 1; k < count; k++) {
        const a = (start + k - 1) * 3, b = (start + k) * 3
        len += Math.hypot(pts[b] - pts[a], pts[b + 2] - pts[a + 2])
      }
      this.driveLines.push({ start, count, cls: index[i * 4 + 2], bridge: (index[i * 4 + 3] & 1) !== 0, oneway: (index[i * 4 + 3] & 2) !== 0, len })
    }
    // coarse spatial index: 400 m cell -> lines touching it
    this.driveCells = new Map()
    this.driveLines.forEach((line) => {
      for (let k = 0; k < line.count; k++) {
        const a = (line.start + k) * 3
        const key = Math.floor(pts[a] / 400) * 100003 + Math.floor(pts[a + 2] / 400)
        let set = this.driveCells.get(key)
        if (!set) { set = new Set(); this.driveCells.set(key, set) }
        set.add(line)
      }
    })
  }

  linesNear(x, z, radius) {
    const out = new Set()
    for (let gx = Math.floor((x - radius) / 400); gx <= Math.floor((x + radius) / 400); gx++) {
      for (let gz = Math.floor((z - radius) / 400); gz <= Math.floor((z + radius) / 400); gz++) {
        const set = this.driveCells.get(gx * 100003 + gz)
        if (set) for (const l of set) out.add(l)
      }
    }
    return [...out]
  }

  /** Sample a point (and heading) on a drivable road. */
  pointOnLine(line, s) {
    const p = this.drivePts
    let acc = 0
    for (let k = 1; k < line.count; k++) {
      const a = (line.start + k - 1) * 3, b = (line.start + k) * 3
      const seg = Math.hypot(p[b] - p[a], p[b + 2] - p[a + 2])
      if (acc + seg >= s || k === line.count - 1) {
        const t = seg ? Math.min(1, Math.max(0, (s - acc) / seg)) : 0
        return { x: p[a] + (p[b] - p[a]) * t, y: p[a + 1] + (p[b + 1] - p[a + 1]) * t, z: p[a + 2] + (p[b + 2] - p[a + 2]) * t, heading: Math.atan2(p[b] - p[a], p[b + 2] - p[a + 2]) }
      }
      acc += seg
    }
    return { x: p[line.start * 3], y: p[line.start * 3 + 1], z: p[line.start * 3 + 2], heading: 0 }
  }

  randomRoadPoint(rand = Math.random, { maxCls = 5, near = null, radius = Infinity, allowBridge = true } = {}) {
    const pool = near && radius < 5000 ? this.linesNear(near.x, near.z, radius) : this.driveLines
    if (!pool.length) return null
    for (let tries = 0; tries < 60; tries++) {
      const line = pool[Math.floor(rand() * pool.length)]
      if (line.cls > maxCls || line.len < 30 || (!allowBridge && line.bridge)) continue
      const pt = this.pointOnLine(line, rand() * line.len)
      if (near && Math.hypot(pt.x - near.x, pt.z - near.z) > radius) continue
      return { ...pt, line }
    }
    return null
  }

  nearestRoadPoint(x, z, maxCls = 5, radius = 600) {
    const p = this.drivePts
    let best = null, bd = Infinity
    for (const line of this.linesNear(x, z, radius)) {
      if (line.cls > maxCls) continue
      for (let k = 1; k < line.count; k++) {
        const a = (line.start + k - 1) * 3, b = (line.start + k) * 3
        const ax = p[a], az = p[a + 2], vx = p[b] - ax, vz = p[b + 2] - az
        if (Math.abs(ax - x) > 600 && Math.abs(p[b] - x) > 600) continue
        const len2 = vx * vx + vz * vz || 1
        const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / len2))
        const px = ax + vx * t, pz = az + vz * t, d = (px - x) ** 2 + (pz - z) ** 2
        if (d < bd) { bd = d; best = { x: px, y: p[a + 1] + (p[b + 1] - p[a + 1]) * t, z: pz, heading: Math.atan2(vx, vz), line } }
      }
    }
    return best
  }

  nearestStreet(x, z) {
    let best = null, bd = Infinity
    for (const s of this.meta.streets) {
      for (const l of s.lines) {
        for (let i = 1; i < l.length; i++) {
          const [ax, az] = l[i - 1], [bx, bz] = l[i]
          if (Math.abs(ax - x) > 400 && Math.abs(bx - x) > 400) continue
          const vx = bx - ax, vz = bz - az, len2 = vx * vx + vz * vz || 1
          const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / len2))
          const d = (ax + vx * t - x) ** 2 + (az + vz * t - z) ** 2
          if (d < bd) { bd = d; best = s }
        }
      }
    }
    return best && bd < 60 * 60 ? best.name : null
  }

  dispose() {
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose())
    })
  }
}
