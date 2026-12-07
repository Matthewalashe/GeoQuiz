import { useEffect, useRef, useState } from 'react'
import { ArrowRotateClockwiseRegular, DismissRegular, CheckmarkRegular, ArrowMaximizeRegular, ArrowMinimizeRegular } from '@fluentui/react-icons'
import { toast } from '../lib/share.js'
import { HEIC_ERROR, PHOTO_ERROR } from '../lib/imageOptimizer.js'
import './imageEditor.css'

const RATIOS = { original: null, '1:1': 1, '4:5': 4 / 5, '4:3': 4 / 3, '16:9': 16 / 9, '3:1': 3 }
const LABELS = { original: 'Original', '1:1': 'Square', '4:5': 'Portrait', '4:3': 'Photo', '16:9': 'Wide', '3:1': 'Banner' }
const BACKGROUNDS = [['#ffffff', 'White'], ['#0f1419', 'Black'], ['transparent', 'None']]

/**
 * Crop, zoom, rotate and fit a picture before it uploads. Drag to move, pinch or use the slider to
 * zoom; "Fit" shows the whole picture on a background (best for logos, so nothing is cut off).
 */
export default function ImageEditor({ src, opts, onDone }) {
  const ratios = opts.ratios || ['original', '1:1', '4:5', '16:9']
  const [ratio, setRatio] = useState(opts.ratio || ratios[0])
  const [img, setImg] = useState(null)
  const [rot, setRot] = useState(0)
  const [zoom, setZoom] = useState(1) // 1 = picture covers the frame
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [bg, setBg] = useState(opts.background || '#ffffff')
  const [busy, setBusy] = useState(false)
  const [stageW, setStageW] = useState(() => Math.min(window.innerWidth - 32, 440))
  const pointers = useRef(new Map())
  const gesture = useRef(null)

  useEffect(() => {
    const im = new Image()
    im.onload = () => { setImg(im); if (opts.fit) setZoom(fitZoom(im, 0, frameRatio(opts.ratio || ratios[0], im), opts.round)) }
    // a format this browser can't show (an iPhone HEIC outside Safari, a damaged file): say so, don't hang
    im.onerror = () => { toast(/\.(heic|heif)$/i.test(opts.name || '') || /hei[cf]/i.test(opts.type || '') ? HEIC_ERROR : PHOTO_ERROR); onDone(null) }
    im.src = src
    const onResize = () => setStageW(Math.min(window.innerWidth - 32, 440))
    window.addEventListener('resize', onResize)
    const onKey = (e) => { if (e.key === 'Escape') onDone(null) }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('resize', onResize); window.removeEventListener('keydown', onKey) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const iw = img ? (rot % 180 ? img.naturalHeight : img.naturalWidth) : 1
  const ih = img ? (rot % 180 ? img.naturalWidth : img.naturalHeight) : 1
  const r = frameRatio(ratio, img, rot)
  const maxH = Math.min(window.innerHeight * 0.52, 520)
  const W = Math.min(stageW, maxH * r)
  const H = W / r
  const cover = Math.max(W / iw, H / ih)
  const minZoom = Math.min(1, fitZoom(img, rot, r, opts.round))
  const scale = cover * zoom

  // keep the picture over the frame when it's bigger than it; centre it when it's smaller
  const clamp = (p, z = zoom) => {
    const sw = iw * cover * z, sh = ih * cover * z
    const mx = Math.max(0, (sw - W) / 2), my = Math.max(0, (sh - H) / 2)
    return { x: Math.max(-mx, Math.min(mx, p.x)), y: Math.max(-my, Math.min(my, p.y)) }
  }
  const setZoomClamped = (z) => { const nz = Math.max(minZoom, Math.min(4, z)); setZoom(nz); setPan((p) => clamp(p, nz)) }

  function down(e) {
    e.currentTarget.setPointerCapture?.(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pts = [...pointers.current.values()]
    gesture.current = pts.length === 2
      ? { kind: 'pinch', d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), zoom }
      : { kind: 'pan', x: e.clientX, y: e.clientY, pan }
  }
  function move(e) {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gesture.current
    if (!g) return
    if (g.kind === 'pinch') {
      const pts = [...pointers.current.values()]
      if (pts.length < 2) return
      setZoomClamped(g.zoom * (Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) / g.d))
    } else setPan(clamp({ x: g.pan.x + e.clientX - g.x, y: g.pan.y + e.clientY - g.y }))
  }
  function up(e) {
    pointers.current.delete(e.pointerId)
    const left = [...pointers.current.entries()]
    gesture.current = left.length === 1 ? { kind: 'pan', x: left[0][1].x, y: left[0][1].y, pan } : null
  }

  async function save() {
    if (!img) return
    setBusy(true)
    const max = opts.maxSize || 1600
    // about max × max pixels whatever the shape (a tall flyer stays readable), the long side at most 2 × max,
    // and never upscaled past the original's pixels
    const k = Math.min(max / Math.sqrt(W * H), (2 * max) / Math.max(W, H), Math.max(1 / scale, 1))
    const out = document.createElement('canvas')
    out.width = Math.round(W * k); out.height = Math.round(H * k)
    const ctx = out.getContext('2d')
    const transparent = bg === 'transparent'
    if (!transparent) { ctx.fillStyle = bg; ctx.fillRect(0, 0, out.width, out.height) }
    ctx.imageSmoothingQuality = 'high'
    ctx.translate(out.width / 2 + pan.x * k, out.height / 2 + pan.y * k)
    ctx.rotate((rot * Math.PI) / 180)
    ctx.scale(scale * k, scale * k)
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2)
    const type = transparent ? 'image/png' : 'image/jpeg'
    const blob = await new Promise((res) => out.toBlob(res, type, 0.9))
    setBusy(false)
    if (!blob) { onDone(null); return }
    const base = (opts.name || 'photo').replace(/\.[^.]+$/, '')
    onDone(new File([blob], `${base}.${transparent ? 'png' : 'jpg'}`, { type }))
  }

  const fitted = zoom <= minZoom + 0.001
  const showsBg = img && (iw * scale < W - 1 || ih * scale < H - 1)
  return (
    <div className="ie" role="dialog" aria-modal="true" aria-label={opts.title || 'Edit photo'}>
      <header className="ie-top">
        <button type="button" className="ie-icon" aria-label="Cancel" onClick={() => onDone(null)}><DismissRegular /></button>
        <b>{opts.title || 'Edit photo'}</b>
        <button type="button" className="ie-done" disabled={!img || busy} onClick={save}><CheckmarkRegular /> {busy ? 'Saving…' : 'Done'}</button>
      </header>

      <div className="ie-stage-wrap">
        <div
          className={`ie-stage ${opts.round ? 'round' : ''} ${bg === 'transparent' ? 'checker' : ''}`}
          style={{ width: W, height: H, background: bg === 'transparent' ? undefined : bg }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onWheel={(e) => setZoomClamped(zoom * (e.deltaY < 0 ? 1.06 : 0.94))}
        >
          {img && (
            <img src={src} alt="" draggable={false} style={{
              width: img.naturalWidth, height: img.naturalHeight,
              transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) rotate(${rot}deg) scale(${scale})`,
            }} />
          )}
          <span className="ie-grid" aria-hidden="true" />
        </div>
      </div>

      <div className="ie-tools">
        <div className="ie-zoom">
          <button type="button" className={`ie-chip ${fitted ? 'on' : ''}`} onClick={() => { setZoom(minZoom); setPan({ x: 0, y: 0 }) }}><ArrowMinimizeRegular /> Fit</button>
          <input type="range" min={minZoom} max={4} step={0.01} value={zoom} aria-label="Zoom" onChange={(e) => setZoomClamped(Number(e.target.value))} />
          <button type="button" className={`ie-chip ${zoom === 1 ? 'on' : ''}`} onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }) }}><ArrowMaximizeRegular /> Fill</button>
          <button type="button" className="ie-icon" aria-label="Rotate" onClick={() => { setRot((v) => (v + 90) % 360); setPan({ x: 0, y: 0 }) }}><ArrowRotateClockwiseRegular /></button>
        </div>
        {ratios.length > 1 && (
          <div className="ie-row" role="radiogroup" aria-label="Shape">
            {ratios.map((k) => (
              <button key={k} type="button" role="radio" aria-checked={ratio === k} className={`ie-chip ${ratio === k ? 'on' : ''}`}
                onClick={() => { setRatio(k); setPan({ x: 0, y: 0 }); setZoom((z) => Math.max(z, Math.min(1, fitZoom(img, rot, frameRatio(k, img, rot), opts.round)))) }}>
                <i className="ie-shape" style={{ aspectRatio: String(RATIOS[k] || (img ? img.naturalWidth / img.naturalHeight : 1)) }} />{LABELS[k]}
              </button>
            ))}
          </div>
        )}
        {(showsBg || opts.fit) && (
          <div className="ie-row" role="radiogroup" aria-label="Background">
            <small>Background</small>
            {BACKGROUNDS.map(([v, l]) => (
              <button key={v} type="button" role="radio" aria-checked={bg === v} className={`ie-chip ${bg === v ? 'on' : ''}`} onClick={() => setBg(v)}>
                <i className={`ie-dot ${v === 'transparent' ? 'checker' : ''}`} style={v === 'transparent' ? undefined : { background: v }} />{l}
              </button>
            ))}
          </div>
        )}
        <p className="ie-hint">Drag to move · pinch or slide to zoom</p>
      </div>
    </div>
  )
}

function frameRatio(key, img, rot = 0) {
  if (RATIOS[key]) return RATIOS[key]
  if (!img) return 1
  return rot % 180 ? img.naturalHeight / img.naturalWidth : img.naturalWidth / img.naturalHeight
}

// zoom at which the whole picture fits inside the frame (relative to "cover")
function fitZoom(img, rot, r, round) {
  if (!img) return 1
  const iw = rot % 180 ? img.naturalHeight : img.naturalWidth
  const ih = rot % 180 ? img.naturalWidth : img.naturalHeight
  const W = 1000, H = W / r
  // in a circle the corners are cut, so the picture's diagonal has to fit
  const fit = round ? Math.min(W, H) / Math.hypot(iw, ih) : Math.min(W / iw, H / ih)
  return fit / Math.max(W / iw, H / ih)
}

