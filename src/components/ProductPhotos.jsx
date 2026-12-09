import { useRef, useState } from 'react'
import { img } from '../lib/imageOptimizer.js'
import './product-photos.css'

/** A product's photos: swipe through them (dots show where you are); one photo is just the photo. */
export default function ProductPhotos({ photos, alt = '', size = 900, eager = false, onOpen }) {
  const track = useRef(null)
  const [at, setAt] = useState(0)
  // a tap opens the photo full screen, when there's somewhere to open it
  const open = onOpen ? (i) => (e) => { e.stopPropagation(); onOpen(i) } : () => undefined
  if (photos.length <= 1) return photos[0] ? <img src={img(photos[0], size)} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} onClick={open(0)} className={onOpen ? 'prp-tap' : undefined} /> : null
  const onScroll = () => { const el = track.current; if (el) setAt(Math.round(el.scrollLeft / el.clientWidth)) }
  const go = (i) => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' })
  return (
    <span className="prp">
      <span className="prp-track" ref={track} onScroll={onScroll} data-no-swipe>
        {photos.map((u, i) => <img key={u} src={img(u, size)} alt={i === 0 ? alt : ''} loading={i === 0 && eager ? 'eager' : 'lazy'} decoding="async" draggable={false} onClick={open(i)} className={onOpen ? 'prp-tap' : undefined} />)}
      </span>
      <span className="prp-dots" role="tablist" aria-label="Photos">
        {photos.map((u, i) => <i key={u} role="tab" aria-selected={i === at} aria-label={`Photo ${i + 1} of ${photos.length}`} className={i === at ? 'on' : ''} onClick={(e) => { e.stopPropagation(); e.preventDefault(); go(i) }} />)}
      </span>
    </span>
  )
}
