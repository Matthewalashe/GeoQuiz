/**
 * Unified input: keyboard, mouse, touch (drag-to-look, pinch-to-zoom), taps, and a virtual
 * joystick fed by the React HUD. The engine polls this every frame; nothing here touches React.
 */
export class Input {
  constructor(element) {
    this.el = element
    this.keys = new Set()
    this.look = { dx: 0, dy: 0 }
    this.pan = { dx: 0, dy: 0 }
    this.zoom = 0
    this.joystick = { x: 0, y: 0 }
    this.joyUp = 0
    this.stick2 = { x: 0, y: 0 } // left stick when flying (yaw, throttle)
    this.listeners = new Set()
    this.pointers = new Map()
    this.dragMode = 'look' // look | pan
    this.dragModeAt = null  // optional (x, y, w, h) => 'look' | 'pan', used by split screen
    this.enabled = true
    this._pinch = 0
    this._down = null

    this._onKeyDown = (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      if (!this.keys.has(k)) this.emit({ type: 'key', key: k })
      this.keys.add(k)
      if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault()
    }
    this._onKeyUp = (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      this.keys.delete(k)
    }
    this._onBlur = () => this.keys.clear()
    this._onPointerDown = (e) => {
      if (!this.enabled) return
      this.el.setPointerCapture?.(e.pointerId)
      const r = this.el.getBoundingClientRect()
      const mode = this.dragModeAt ? this.dragModeAt(e.clientX - r.left, e.clientY - r.top, r.width, r.height) : this.dragMode
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button, mode })
      if (this.pointers.size === 1) this._down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, button: e.button }
      if (this.pointers.size === 2) this._pinch = this._pinchDist()
    }
    this._onPointerMove = (e) => {
      const p = this.pointers.get(e.pointerId)
      if (!p) return
      const dx = e.clientX - p.x, dy = e.clientY - p.y
      p.x = e.clientX; p.y = e.clientY
      if (this._down) this._down.moved += Math.abs(dx) + Math.abs(dy)
      if (this.pointers.size === 2) {
        const d = this._pinchDist()
        if (this._pinch) this.zoom += (this._pinch - d) * 0.012
        this._pinch = d
        this.look.dx += dx * 0.5
        return
      }
      const rotate = p.button === 2 || p.mode === 'look'
      if (rotate) { this.look.dx += dx; this.look.dy += dy }
      else { this.pan.dx += dx; this.pan.dy += dy }
    }
    this._onPointerUp = (e) => {
      const d = this._down
      this.pointers.delete(e.pointerId)
      if (this.pointers.size < 2) this._pinch = 0
      if (d && this.pointers.size === 0) {
        if (d.moved < 8 && performance.now() - d.t < 500 && d.button === 0) {
          const r = this.el.getBoundingClientRect()
          this.emit({ type: 'tap', x: e.clientX - r.left, y: e.clientY - r.top, width: r.width, height: r.height })
        }
        this._down = null
      }
    }
    this._onWheel = (e) => { e.preventDefault(); this.zoom += Math.sign(e.deltaY) * Math.min(3, Math.abs(e.deltaY) / 60) }
    this._onContext = (e) => e.preventDefault()

    window.addEventListener('keydown', this._onKeyDown)
    window.addEventListener('keyup', this._onKeyUp)
    window.addEventListener('blur', this._onBlur)
    element.addEventListener('pointerdown', this._onPointerDown)
    element.addEventListener('pointermove', this._onPointerMove)
    element.addEventListener('pointerup', this._onPointerUp)
    element.addEventListener('pointercancel', this._onPointerUp)
    element.addEventListener('wheel', this._onWheel, { passive: false })
    element.addEventListener('contextmenu', this._onContext)
  }

  _pinchDist() {
    const [a, b] = [...this.pointers.values()]
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn) }
  emit(ev) { for (const l of this.listeners) l(ev) }

  down(...keys) { return keys.some((k) => this.keys.has(k)) }

  /** Movement intent in [-1,1]: x = strafe right, y = forward. */
  move() {
    let x = 0, y = 0
    if (this.down('w', 'ArrowUp')) y += 1
    if (this.down('s', 'ArrowDown')) y -= 1
    if (this.down('d', 'ArrowRight')) x += 1
    if (this.down('a', 'ArrowLeft')) x -= 1
    x += this.joystick.x; y += this.joystick.y
    const len = Math.hypot(x, y)
    if (len > 1) { x /= len; y /= len }
    return { x, y, run: this.down('Shift') || Math.hypot(this.joystick.x, this.joystick.y) > 0.92 }
  }

  /** Vertical intent for flying: +1 up, -1 down. */
  vertical() {
    return (this.down(' ', 'e') ? 1 : 0) - (this.down('c', 'q', 'Control') ? 1 : 0) + this.joyUp
  }

  /**
   * Drone-style controls (mode 2). Right stick: forward/back + strafe (WASD).
   * Left stick: climb/descend (Space-E / C-Q) + yaw (←/→ or Z/X).
   */
  flight() {
    let fwd = 0, side = 0
    if (this.down('w')) fwd += 1
    if (this.down('s')) fwd -= 1
    if (this.down('d')) side += 1
    if (this.down('a')) side -= 1
    fwd += this.joystick.y; side += this.joystick.x
    const climb = (this.down(' ', 'e', 'ArrowUp') ? 1 : 0) - (this.down('c', 'q', 'Control', 'ArrowDown') ? 1 : 0) + this.stick2.y
    const yaw = (this.down('ArrowRight', 'x') ? 1 : 0) - (this.down('ArrowLeft', 'z') ? 1 : 0) + this.stick2.x
    const clamp = (v) => Math.max(-1, Math.min(1, v))
    return { fwd: clamp(fwd), side: clamp(side), climb: clamp(climb), yaw: clamp(yaw), boost: this.down('Shift') }
  }

  consumeLook() { const l = { ...this.look }; this.look.dx = 0; this.look.dy = 0; return l }
  consumePan() { const p = { ...this.pan }; this.pan.dx = 0; this.pan.dy = 0; return p }
  consumeZoom() { const z = this.zoom; this.zoom = 0; return z }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown)
    window.removeEventListener('keyup', this._onKeyUp)
    window.removeEventListener('blur', this._onBlur)
    this.el.removeEventListener('pointerdown', this._onPointerDown)
    this.el.removeEventListener('pointermove', this._onPointerMove)
    this.el.removeEventListener('pointerup', this._onPointerUp)
    this.el.removeEventListener('pointercancel', this._onPointerUp)
    this.el.removeEventListener('wheel', this._onWheel)
    this.el.removeEventListener('contextmenu', this._onContext)
  }
}
