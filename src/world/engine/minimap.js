const M_PER_PX = 8
const ROAD_STYLE = [[3.2, '#fbe3a1'], [2.6, '#fbe3a1'], [2.2, '#ffffff'], [1.8, '#ffffff'], [1.4, '#f4f1ea'], [0.8, '#ebe6dc']]

/**
 * Pre-renders the whole map (water + roads) once, then draws a rotating, player-centred
 * minimap or a full overview from it.
 */
export class Minimap {
  constructor(city) {
    this.city = city
    const b = city.bounds
    this.b = b
    const w = Math.ceil((b.maxX - b.minX) / M_PER_PX), h = Math.ceil((b.maxZ - b.minZ) / M_PER_PX)
    this.canvas = document.createElement('canvas')
    this.canvas.width = w; this.canvas.height = h
    const ctx = this.canvas.getContext('2d')
    // land + water from the water grid
    const img = ctx.createImageData(w, h)
    const land = [233, 226, 210], water = [126, 186, 204]
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const wx = b.minX + (x + 0.5) * M_PER_PX, wz = b.minZ + (y + 0.5) * M_PER_PX
      const c = city.isWater(wx, wz) ? water : land
      const i = (y * w + x) * 4
      img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    // roads, minor first
    const P = city.drivePts
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    for (let cls = 5; cls >= 0; cls--) {
      ctx.strokeStyle = ROAD_STYLE[cls][1]
      ctx.lineWidth = ROAD_STYLE[cls][0]
      ctx.beginPath()
      for (const line of city.driveLines) {
        if (line.cls !== cls) continue
        for (let k = 0; k < line.count; k++) {
          const a = (line.start + k) * 3
          const x = (P[a] - b.minX) / M_PER_PX, y = (P[a + 2] - b.minZ) / M_PER_PX
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
        }
      }
      ctx.stroke()
    }
  }

  toPx(x, z) { return [(x - this.b.minX) / M_PER_PX, (z - this.b.minZ) / M_PER_PX] }
  fromPx(px, py) { return { x: this.b.minX + px * M_PER_PX, z: this.b.minZ + py * M_PER_PX } }

  /** Heading-up minimap centred on the player. `yaw` = camera yaw. */
  drawLocal(ctx, size, player, yaw, landmarks = [], metresAcross = 900) {
    const scale = size / (metresAcross / M_PER_PX)
    const [px, py] = this.toPx(player.x, player.z)
    ctx.save()
    ctx.clearRect(0, 0, size, size)
    ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); ctx.clip()
    ctx.fillStyle = '#e9e2d2'; ctx.fillRect(0, 0, size, size)
    ctx.translate(size / 2, size / 2)
    ctx.rotate(yaw)
    ctx.scale(scale, scale)
    ctx.drawImage(this.canvas, -px, -py)
    for (const l of landmarks) {
      const [lx, ly] = this.toPx(l.station.x, l.station.z)
      ctx.fillStyle = l.color
      ctx.beginPath(); ctx.arc(lx - px, ly - py, 5 / scale, 0, Math.PI * 2); ctx.fill()
      ctx.lineWidth = 1.5 / scale; ctx.strokeStyle = '#fff'; ctx.stroke()
    }
    ctx.restore()
    // player arrow (always up)
    ctx.save()
    ctx.translate(size / 2, size / 2)
    ctx.fillStyle = '#111'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 6); ctx.lineTo(0, 3); ctx.lineTo(-6, 6); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.restore()
  }

  /** North-up overview fitted to (w, h). Returns the transform so clicks can be mapped back. */
  drawFull(ctx, w, h, { player, landmarks = [], highlight = null } = {}) {
    const s = Math.min(w / this.canvas.width, h / this.canvas.height)
    const ox = (w - this.canvas.width * s) / 2, oy = (h - this.canvas.height * s) / 2
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(this.canvas, ox, oy, this.canvas.width * s, this.canvas.height * s)
    for (const l of landmarks) {
      const [lx, ly] = this.toPx(l.station.x, l.station.z)
      const r = highlight === l.lm.id ? 9 : 6
      ctx.fillStyle = l.color
      ctx.beginPath(); ctx.arc(ox + lx * s, oy + ly * s, r, 0, Math.PI * 2); ctx.fill()
      ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke()
    }
    if (player) {
      const [x, y] = this.toPx(player.x, player.z)
      ctx.fillStyle = '#111'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3
      ctx.beginPath(); ctx.arc(ox + x * s, oy + y * s, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    }
    return { s, ox, oy }
  }
}
