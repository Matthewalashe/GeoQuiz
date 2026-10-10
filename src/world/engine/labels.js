import * as THREE from 'three'

const _v = new THREE.Vector3()

/**
 * DOM labels pinned to world positions. Positioned with transforms each frame (no React).
 * Each label belongs to a view ('main' or 'map') so split-screen works.
 */
export class Labels {
  constructor(container) {
    this.root = document.createElement('div')
    this.root.className = 'ww-labels'
    container.appendChild(this.root)
    this.items = new Set()
    this.enabled = true
  }

  /** `text`, or a ready-made DOM `node` (e.g. a clickable chip). */
  add({ text = '', node = null, pos, className = '', maxDist = 2500, view = 'main', minDist = 0 }) {
    const el = document.createElement('div')
    el.className = `ww-label ${className}`
    if (node) el.appendChild(node)
    else el.textContent = text
    this.root.appendChild(el)
    const item = { el, pos: pos.clone(), maxDist, minDist, view, visible: true, text }
    this.items.add(item)
    return item
  }

  setText(item, text) { if (item.text !== text) { item.text = text; item.el.textContent = text } }

  remove(item) {
    if (!item) return
    item.el.remove()
    this.items.delete(item)
  }

  /** views: { main: { camera, rect }, map?: { camera, rect } } — rect in CSS pixels. */
  update(views) {
    for (const it of this.items) {
      const v = views[it.view]
      if (!this.enabled || !it.visible || !v) { it.el.style.display = 'none'; continue }
      const d = v.camera.position.distanceTo(it.pos)
      _v.copy(it.pos).project(v.camera)
      if (_v.z > 1 || _v.z < -1 || d > it.maxDist || d < it.minDist || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) { it.el.style.display = 'none'; continue }
      const x = v.rect.x + (_v.x + 1) / 2 * v.rect.w, y = v.rect.y + (1 - _v.y) / 2 * v.rect.h
      it.el.style.display = ''
      it.el.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      it.el.style.opacity = String(Math.min(1, (it.maxDist - d) / (it.maxDist * 0.25)))
    }
  }

  dispose() { this.root.remove() }
}
