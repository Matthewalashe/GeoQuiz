import { useState, useEffect, useRef, useCallback } from 'react'
import { DismissRegular, ChevronLeftRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { img } from '../lib/imageOptimizer.js'

/* Swipeable photo strip for listing pages, and the fullscreen viewer it opens. */

// ── Fullscreen Image Viewer ──
// Like X: the photos slide with your finger and snap into place, the page behind stays still,
// a tap outside the photo or the X closes it. Arrows only where there's a mouse.
export function FullscreenViewer({ images, startIndex, onClose }) {
  const [idx, setIdx] = useState(startIndex || 0)
  const track = useRef(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose }, [onClose])

  // open on the photo they tapped
  useEffect(() => {
    const t = track.current
    if (t) t.scrollLeft = (startIndex || 0) * t.clientWidth
  }, [startIndex])

  const go = useCallback((i) => {
    const t = track.current; if (!t) return
    const n = Math.max(0, Math.min(images.length - 1, i))
    t.scrollTo({ left: n * t.clientWidth, behavior: 'smooth' })
  }, [images.length])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close.current()
      if (e.key === 'ArrowLeft') go(Math.round((track.current?.scrollLeft || 0) / (track.current?.clientWidth || 1)) - 1)
      if (e.key === 'ArrowRight') go(Math.round((track.current?.scrollLeft || 0) / (track.current?.clientWidth || 1)) + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const onScroll = () => { const t = track.current; if (t) setIdx(Math.round(t.scrollLeft / t.clientWidth)) }

  return (
    <div className="fs-viewer-overlay" role="dialog" aria-modal="true" aria-label="Photos" data-no-swipe>
      <div className="fs-viewer-track" ref={track} onScroll={onScroll}>
        {images.map((src, i) => (
          <div key={`${src}-${i}`} className="fs-viewer-slide" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
            <img src={img(src, 1600)} alt={`Photo ${i + 1} of ${images.length}`} draggable={false}
              loading={Math.abs(i - (startIndex || 0)) <= 1 ? 'eager' : 'lazy'}
              onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
          </div>
        ))}
      </div>
      <button type="button" className="fs-viewer-close" onClick={onClose} aria-label="Close">
        <DismissRegular fontSize={24} />
      </button>
      {images.length > 1 && (
        <>
          {idx > 0 && (
            <button type="button" className="fs-viewer-arrow fs-viewer-arrow-l" aria-label="Previous photo" onClick={() => go(idx - 1)}>
              <ChevronLeftRegular fontSize={28} />
            </button>
          )}
          {idx < images.length - 1 && (
            <button type="button" className="fs-viewer-arrow fs-viewer-arrow-r" aria-label="Next photo" onClick={() => go(idx + 1)}>
              <ChevronRightRegular fontSize={28} />
            </button>
          )}
          <div className="fs-viewer-counter">{idx + 1} / {images.length}</div>
        </>
      )}
    </div>
  )
}

export default function PhotoGallery({ photos, name, onPhotoClick }) {
  const [idx, setIdx] = useState(0)
  const trackRef = useRef(null)
  const touchStartX = useRef(0)
  const images = photos?.length > 0 ? photos : ['']

  const goTo = useCallback((i) => {
    const clamped = Math.max(0, Math.min(i, images.length - 1))
    setIdx(clamped)
    if (trackRef.current) trackRef.current.style.transform = `translateX(-${clamped * 100}%)`
  }, [images.length])

  const prev = () => goTo(idx - 1)
  const next = () => goTo(idx + 1)

  function handleTouchStart(e) { touchStartX.current = e.touches[0].clientX }
  function handleTouchEnd(e) {
    const diff = touchStartX.current - e.changedTouches[0].clientX
    if (Math.abs(diff) > 50) diff > 0 ? next() : prev()
  }

  return (
    <div className="ld-gallery" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} data-no-swipe>
      <div className="ld-gallery-track" ref={trackRef} style={{ transform: `translateX(-${idx * 100}%)` }}>
        {images.map((src, i) => (
          <div className="ld-gallery-slide" key={i} onClick={() => onPhotoClick && onPhotoClick(i)}
            style={{ cursor: 'pointer' }}>
            <img src={img(src, 1280)} alt={`${name} photo ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} decoding="async"
              onError={e => { e.currentTarget.style.visibility = 'hidden' }} />
          </div>
        ))}
      </div>
      {images.length > 1 && (
        <>
          {idx > 0 && <button className="ld-gallery-arrow ld-gallery-arrow-left" aria-label="Previous photo" onClick={prev}><ChevronLeftRegular fontSize={20} /></button>}
          {idx < images.length - 1 && <button className="ld-gallery-arrow ld-gallery-arrow-right" aria-label="Next photo" onClick={next}><ChevronRightRegular fontSize={20} /></button>}
          <div className="ld-gallery-dots">
            {images.map((_, i) => <button key={i} className={`ld-gallery-dot${i === idx ? ' active' : ''}`} aria-label={`Photo ${i + 1}`} onClick={() => goTo(i)} />)}
          </div>
          <span className="ld-gallery-counter">{idx + 1} / {images.length}</span>
        </>
      )}
    </div>
  )
}

