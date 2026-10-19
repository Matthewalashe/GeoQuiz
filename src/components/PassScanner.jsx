import { useEffect, useRef, useState } from 'react'
import { DismissRegular, FlashRegular } from '@fluentui/react-icons'

/** The pass id inside a scanned Wanda QR (".../pass/<slug>?ticket=<id>" or ".../ticket?t=<id>"). */
function passIdFrom(text) {
  try {
    const u = new URL(text)
    return u.searchParams.get('ticket') || u.searchParams.get('t') || null
  } catch {
    return /^[0-9a-f-]{36}$/i.test(String(text).trim()) ? String(text).trim() : null
  }
}

/**
 * Scan guests' passes inside Wanda (so the organiser stays signed in, unlike the phone camera app,
 * which opens a browser). Uses the browser's own QR reader where there is one (Android Chrome) and
 * jsQR elsewhere (iPhone). onPass(id) for each pass; keeps scanning until closed.
 */
export default function PassScanner({ onPass, onClose, result }) {
  const video = useRef(null)
  const [error, setError] = useState('')
  const [torch, setTorch] = useState(null) // null: no torch on this camera
  const last = useRef({ id: '', at: 0 })
  const stream = useRef(null)
  const onPassRef = useRef(onPass)
  useEffect(() => { onPassRef.current = onPass }, [onPass])

  useEffect(() => {
    let stop = false
    let raf = 0
    ;(async () => {
      try {
        stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false })
      } catch {
        setError('Allow camera access to scan passes. You can also search the guest list by name.')
        return
      }
      if (stop) { stream.current.getTracks().forEach((t) => t.stop()); return }
      const v = video.current
      v.srcObject = stream.current
      v.setAttribute('playsinline', '')
      await v.play().catch(() => {})
      const track = stream.current.getVideoTracks()[0]
      if (track?.getCapabilities?.().torch) setTorch(false)

      const detector = 'BarcodeDetector' in window ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null
      const jsQR = detector ? null : (await import('jsqr')).default
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d', { willReadFrequently: true })

      const seen = (text) => {
        const id = passIdFrom(text)
        if (!id) return
        const now = Date.now()
        if (id === last.current.id && now - last.current.at < 4000) return // the same pass held up
        last.current = { id, at: now }
        try { navigator.vibrate?.(60) } catch { /* no vibration */ }
        onPassRef.current(id)
      }
      const tick = async () => {
        if (stop) return
        if (v.readyState >= 2) {
          try {
            if (detector) {
              const codes = await detector.detect(v)
              if (codes[0]) seen(codes[0].rawValue)
            } else {
              const w = 480, h = Math.round((v.videoHeight / v.videoWidth) * w) || 360
              canvas.width = w; canvas.height = h
              ctx.drawImage(v, 0, 0, w, h)
              const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })
              if (code) seen(code.data)
            }
          } catch { /* a bad frame */ }
        }
        raf = requestAnimationFrame(tick)
      }
      tick()
    })()
    return () => { stop = true; cancelAnimationFrame(raf); stream.current?.getTracks().forEach((t) => t.stop()) }
  }, [])

  async function toggleTorch() {
    const track = stream.current?.getVideoTracks()[0]
    if (!track) return
    try { await track.applyConstraints({ advanced: [{ torch: !torch }] }); setTorch(!torch) } catch { setTorch(null) }
  }

  return (
    <div className="psc" role="dialog" aria-modal="true" aria-label="Scan passes">
      <video ref={video} muted playsInline className="psc-video" />
      <div className="psc-frame" aria-hidden="true"><i /><i /><i /><i /></div>
      <header className="psc-top">
        <button type="button" className="psc-btn" aria-label="Close scanner" onClick={onClose}><DismissRegular /></button>
        <b>Scan passes</b>
        {torch !== null ? <button type="button" className={`psc-btn ${torch ? 'on' : ''}`} aria-label="Torch" onClick={toggleTorch}><FlashRegular /></button> : <span className="psc-btn" aria-hidden="true" />}
      </header>
      {result ? (
        <div className={`psc-result ${result.tone}`} role="status" aria-live="assertive" key={result.at}>
          <b>{result.title}</b>
          {result.sub && <small>{result.sub}</small>}
          {result.action && <button type="button" className="ui-btn" onClick={result.action.run}>{result.action.label}</button>}
        </div>
      ) : <p className="psc-hint">{error || 'Point at a guest’s pass. Valid passes are checked in straight away.'}</p>}
    </div>
  )
}
