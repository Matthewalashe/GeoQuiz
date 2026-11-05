import { useEffect, useRef, useState } from 'react'
import { ArrowLeftRegular } from '@fluentui/react-icons'
import { INTRO_KEY } from '../lib/intro.js'
import './intro.css'

// Three screens before the sign-in page, once per device. Real photos only.
const SLIDES = [
  { img: '/onboarding/discover.jpg', pos: '50% 60%', title: 'Discover your city', text: 'Places worth visiting, what each one offers, and directions in one tap.', credit: 'Lekki Conservation Centre · Photo: Ashinze, CC BY-SA 4.0' },
  { img: '/onboarding/shop.jpg', pos: '50% 40%', title: 'Shop Nigerian-made', text: 'Brands, makers and markets near you. Follow shops for new stock and offers.', credit: 'Balogun Market · Photo: Yellowcrunchy, CC BY-SA 4.0' },
  { img: '/onboarding/play.jpg', pos: '50% 22%', title: 'Play, invite and win', text: 'Quick games, a leaderboard and your own promo code. Bring friends and win prizes.', credit: '' },
]

export default function Intro({ onDone }) {
  const [i, setI] = useState(0)
  const touch = useRef(null)
  const last = i === SLIDES.length - 1
  const finish = (mode) => { try { localStorage.setItem(INTRO_KEY, '1') } catch { /* private mode */ } onDone(mode) }
  const go = (n) => setI(Math.max(0, Math.min(SLIDES.length - 1, n)))
  useEffect(() => {
    const k = (e) => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1) }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [i])
  // the photos are ready before you swipe to them
  useEffect(() => { SLIDES.forEach((s) => { const im = new Image(); im.src = s.img }) }, [])

  return (
    <div className="in" role="region" aria-roledescription="carousel" aria-label="Welcome to Wanda"
      onTouchStart={(e) => { touch.current = e.touches[0].clientX }}
      onTouchEnd={(e) => { if (touch.current == null) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)) }}>
      <div className="in-card">
      <div className="in-top">
        {i > 0 ? <button type="button" className="in-icon" aria-label="Back" onClick={() => go(i - 1)}><ArrowLeftRegular /></button> : <span className="in-logo"><img src="/wanda-logo.png?v=2" alt="Wanda" /></span>}
        {!last && <button type="button" className="in-skip" onClick={() => finish(null)}>Skip</button>}
      </div>
      <div className="in-view">
      <div className="in-track" style={{ transform: `translateX(${-i * 100}%)` }}>
        {SLIDES.map((s, n) => (
          <section key={s.img} className="in-slide" aria-roledescription="slide" aria-label={`${n + 1} of ${SLIDES.length}`} aria-hidden={n !== i}>
            <div className="in-photo" style={{ backgroundImage: `url(${s.img})`, backgroundPosition: s.pos }}>
              {s.credit && <small className="in-credit">{s.credit}</small>}
            </div>
            <div className="in-text">
              <h1>{s.title}</h1>
              <p>{s.text}</p>
            </div>
          </section>
        ))}
      </div>
      </div>
      <div className="in-foot">
        <div className="in-dots" aria-hidden="true">{SLIDES.map((_, n) => <span key={n} className={n === i ? 'on' : ''} />)}</div>
        {last ? (
          <div className="in-final">
            <button type="button" className="ui-btn ui-btn--primary in-main" onClick={() => finish('signup')}>Create a free account</button>
            <button type="button" className="in-link" onClick={() => finish('login')}>I already have an account</button>
          </div>
        ) : (
          <button type="button" className="ui-btn ui-btn--primary in-main" onClick={() => go(i + 1)}>Next</button>
        )}
      </div>
      </div>
    </div>
  )
}
