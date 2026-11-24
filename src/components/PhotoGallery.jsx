import { useState, useEffect, useRef, useCallback } from 'react'
import { DismissRegular, ChevronLeftRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { img } from '../lib/imageOptimizer.js'

/* Swipeable photo strip for listing pages, and the fullscreen viewer it opens. */

// ── Fullscreen Image Viewer ──
export function FullscreenViewer({ images, startIndex, onClose }) {
  const [idx, setIdx] = useState(startIndex || 0)
  const touchStartX = useRef(0)

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') setIdx(i => Math.max(0, i - 1))
      if (e.key === 'ArrowRight') setIdx(i => Math.min(images.length - 1, i + 1))
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleKey)
    }
  }, [images.length, onClose])

  function handleTouchStart(e) { touchStartX.current = e.touches[0].clientX }
  function handleTouchEnd(e) {
    const diff = touchStartX.current - e.changedTouches[0].clientX
    if (Math.abs(diff) > 50) {
      if (diff > 0) setIdx(i => Math.min(images.length - 1, i + 1))
      else setIdx(i => Math.max(0, i - 1))
    }
  }

  return (
    <div className="fs-viewer-overlay" onClick={onClose}
      onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} data-no-swipe>
      <button className="fs-viewer-close" onClick={onClose}>
        <DismissRegular fontSize={24} />
      </button>
      <div className="fs-viewer-img-wrap" onClick={e => e.stopPropagation()}>
        <img src={img(images[idx], 1600)} alt={`Photo ${idx + 1}`}
          onError={e => { e.currentTarget.style.visibility = 'hidden' }} />
      </div>
      {images.length > 1 && (
        <>
          {idx > 0 && (
            <button className="fs-viewer-arrow fs-viewer-arrow-l"
              onClick={e => { e.stopPropagation(); setIdx(i => i - 1) }}>
              <ChevronLeftRegular fontSize={28} />
            </button>
          )}
          {idx < images.length - 1 && (
            <button className="fs-viewer-arrow fs-viewer-arrow-r"
              onClick={e => { e.stopPropagation(); setIdx(i => i + 1) }}>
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
          {idx > 0 && <button className="ld-gallery-arrow ld-gallery-arrow-left" onClick={prev}><ChevronLeftRegular fontSize={20} /></button>}
          {idx < images.length - 1 && <button className="ld-gallery-arrow ld-gallery-arrow-right" onClick={next}><ChevronRightRegular fontSize={20} /></button>}
          <div className="ld-gallery-dots">
            {images.map((_, i) => <button key={i} className={`ld-gallery-dot${i === idx ? ' active' : ''}`} onClick={() => goTo(i)} />)}
          </div>
          <span className="ld-gallery-counter">{idx + 1} / {images.length}</span>
        </>
      )}
    </div>
  )
}

