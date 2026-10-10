import { useEffect, useRef, useState } from 'react'
import { HomeRegular, CheckmarkRegular, ArrowRightRegular, ArrowClockwiseRegular, EyeRegular, MapRegular, LockClosedRegular, DismissRegular, LocationRegular, BuildingShopRegular } from '@fluentui/react-icons'
import { useWorld, worldStore } from '../store.js'
import { useEngine } from './engineContext.js'
import { Joystick } from './ExploreHud.jsx'
import { Collapsible, HudToggle } from './Declutter.jsx'
import { useWandaOverlay } from './overlay.js'
import { creditLine } from './postcard.js'
import { Coins } from '../../components/Coins.jsx'

const isTouch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
const HINT_COINS = 50 // keep in step with roundModes.js

function Timer({ deadline, duration }) {
  if (!deadline || !duration) return null
  return <div className="ww-timer"><div key={deadline} style={{ animationDuration: `${duration}ms` }} /></div>
}

/** Full-size photo with its credit. */
function Lightbox({ photo, onClose }) {
  if (!photo) return null
  return (
    <div className="ww-modal ww-modal--top" onPointerDown={(e) => e.stopPropagation()} onClick={onClose}>
      <figure className="ww-lightbox" onClick={(e) => e.stopPropagation()}>
        <img src={photo.src} alt="" />
        <figcaption><span>{creditLine(photo.credit)}</span><button className="ww-btn ww-btn--icon" onClick={onClose} aria-label="Close"><DismissRegular /></button></figcaption>
      </figure>
    </div>
  )
}

/** Four real photos of the answer. Each costs points (or coins) to open. */
function HintPhotos({ hints, cost, onOpen, onView }) {
  const [asking, setAsking] = useState(null) // locked hint the player tapped
  if (!hints?.length) return null
  const open = (how) => { onOpen(asking, how); setAsking(null) }
  return (
    <div className="ww-hints">
      <div className="ww-eyebrow">Real photo hints · tap one to open</div>
      <div className="ww-hints-row">
        {hints.map((h, k) => h.unlocked ? (
          <button key={h.src} className="ww-hint" onClick={() => onView(h)}><img src={h.src} alt={`Hint ${k + 1}`} loading="lazy" /></button>
        ) : (
          <button key={h.src} className={`ww-hint ww-hint--locked ${asking === k ? 'ww-hint--asking' : ''}`} onClick={() => setAsking(asking === k ? null : k)} aria-label={`Open photo hint ${k + 1}`}>
            <LockClosedRegular /><span>{k + 1}</span>
          </button>
        ))}
      </div>
      {asking !== null && (
        <div className="ww-hint-ask">
          <span>Open photo {asking + 1}?</span>
          <button className="ww-btn ww-chip" onClick={() => open('points')}>−{cost} pts</button>
          <button className="ww-btn ww-chip ww-btn--gold" onClick={() => open('coins')}>Pay <Coins n={HINT_COINS} /></button>
        </div>
      )}
    </div>
  )
}

/** What players learn after each round: photos, story, nearby Wanda businesses, how to visit. */
function PlaceCard({ info, onView }) {
  const { openBusiness } = useWandaOverlay()
  if (!info) return null
  return (
    <div className="ww-placecard">
      {info.photos.length > 0 && (
        <div className="ww-place-photos">
          {info.photos.map((p) => <button key={p.src} onClick={() => onView(p)}><img src={p.src} alt="" loading="lazy" /></button>)}
        </div>
      )}
      <p className="ww-place-blurb">{info.blurb}</p>
      {info.story[0] && <p className="ww-place-story">{info.story[0]}</p>}
      {info.didYouKnow && <div className="ww-dyk"><span className="ww-eyebrow">Did you know?</span><p>{info.didYouKnow}</p></div>}
      {info.businesses.length > 0 && (
        <div className="ww-picks">
          <div className="ww-eyebrow">On Wanda near {info.name}</div>
          {info.businesses.map((b) => (
            <button key={b.id} className="ww-pick" onClick={() => openBusiness(b.id)}>
              {b.logo ? <img src={b.logo} alt="" /> : <span className="ww-pick-ini">{b.name[0]}</span>}
              <span><b>{b.name}</b><small>{[b.category, `${(b.dist / 1000).toFixed(1)} km away`].filter(Boolean).join(' · ')}</small></span>
            </button>
          ))}
        </div>
      )}
      <a className="ww-linkbtn" href={info.mapsUrl} target="_blank" rel="noreferrer"><LocationRegular /> Plan a real visit</a>
    </div>
  )
}

function Gauge({ label, value, unit = '%', kind }) {
  return (
    <div className={`ww-gauge ww-gauge--${kind}`}>
      <span>{label}</span><b>{value}{unit}</b>
      {unit === '%' && <div className="ww-gauge-bar"><div style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>}
    </div>
  )
}

/** Heading-up minimap: the rim glows green on course, red when you drift off. */
function FlightMap({ target, onCourse, angle, dist }) {
  const engine = useEngine()
  const ref = useRef(null)
  useEffect(() => {
    let raf
    const draw = () => {
      const c = ref.current, m = engine.mode
      if (c && m?.pos) {
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const size = Math.round(c.clientWidth * dpr)
        if (c.width !== size) { c.width = c.height = size }
        engine.minimap.drawLocal(c.getContext('2d'), size, m.pos, engine.rig.yaw, target ? [target] : [], 2600)
      }
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [engine, target])
  return (
    <div className={`ww-flightmap ${onCourse ? 'ww-flightmap--on' : 'ww-flightmap--off'}`}>
      <canvas ref={ref} />
      <div className="ww-flightmap-compass"><span style={{ transform: `rotate(${angle}deg)` }}>↑</span><b>{dist}</b></div>
    </div>
  )
}

/** Flying car HUD: map + gauges on one side, warnings on top, two sticks on touch screens. */
function FlightHud({ r, onMenu }) {
  const engine = useEngine()
  const [open, setOpen] = useState(() => window.innerWidth >= 820) // gauges start folded on phones
  const fl = r.flight || {}
  const touch = isTouch()
  const target = engine.mode?.target
  return (
    <div className="ww-hud ww-flight">
      <div className="ww-panel ww-roundbar">
        <span className="ww-head ww-roundbar-title" style={{ fontWeight: 700 }}>{r.prompt}</span>
        <span>{r.index + 1}/{r.total}</span>
        <span className="ww-score">{r.score.toLocaleString()} pts</span>
        <button className="ww-btn ww-btn--icon" onClick={onMenu} aria-label="Quit to menu"><HomeRegular /></button>
      </div>
      {fl.warning && <div className="ww-flight-warn">⚠ {fl.warning}</div>}
      <div className={`ww-panel ww-flightpanel ${open ? '' : 'ww-flightpanel--min'}`}>
        <FlightMap target={target} onCourse={fl.onCourse} angle={fl.angle || 0} dist={fl.dist} />
        {open && (
          <div className="ww-gauges">
            <Gauge label="Altitude" value={fl.alt ?? 0} unit=" m" kind={fl.alt > 250 ? 'bad' : fl.alt < 60 && !fl.grounded ? 'warn' : 'ok'} />
            <Gauge label="Speed" value={fl.speed ?? 0} unit=" km/h" kind="ok" />
            <Gauge label="Battery" value={fl.battery ?? 100} kind={fl.battery < 20 ? 'bad' : fl.battery < 45 ? 'warn' : 'ok'} />
            <Gauge label="Fuel" value={fl.fuel ?? 100} kind={fl.fuel < 15 ? 'bad' : fl.fuel < 40 ? 'warn' : 'ok'} />
            <Gauge label="Damage" value={fl.damage ?? 0} kind={fl.damage > 60 ? 'bad' : fl.damage > 25 ? 'warn' : 'ok'} />
          </div>
        )}
        <button className="ww-flightpanel-toggle" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Gauges'}</button>
      </div>
      <div className="ww-flight-action">
        {r.landed
          ? <button className="ww-btn ww-btn--gold ww-btn-big" onClick={() => engine.mode?.getOut?.()}>Get out at {target?.lm.name}</button>
          : fl.grounded ? <span className="ww-panel ww-pill">{touch ? 'Left stick up to take off' : 'Hold Space to take off · WASD fly · ←/→ turn'}</span> : null}
      </div>
      {touch && <><Joystick stick="left" label="climb · turn" /><Joystick label="fly" /></>}
    </div>
  )
}

export function RoundHud({ onMenu }) {
  const engine = useEngine()
  const r = useWorld((s) => s.round)
  const splitView = useWorld((s) => s.splitView)
  const promptMin = useWorld((s) => s.promptMin)
  const [photo, setPhoto] = useState(null)
  if (!r) return null
  const mode = engine.mode
  const reveal = r.phase === 'reveal'
  const last = r.index + 1 >= r.total
  const narrow = window.innerWidth < 820
  const touch = isTouch()

  if (r.kind === 'flyover' && !reveal) return <FlightHud r={r} onMenu={onMenu} />
  const setSplit = (v) => { worldStore.set({ splitView: v }); engine.setMobileSplit(v) }
  const toggle = () => worldStore.set({ promptMin: !promptMin })

  // what stays on screen when the panel is minimised: the question + its main action
  const bar = !reveal ? (
    <>
      <span className="ww-minibar-text">{r.prompt}</span>
      {(r.kind === 'detective' || r.kind === 'pindrop') && (
        <button className="ww-btn ww-chip ww-btn--primary" disabled={!r.canGuess} onClick={() => mode?.guess?.()}><CheckmarkRegular /> Lock in</button>
      )}
    </>
  ) : (
    <>
      <span className="ww-minibar-text"><b>{r.result?.where}</b> · +{r.result?.points.toLocaleString()}</span>
      <button className="ww-btn ww-chip ww-btn--primary" onClick={() => mode?.next?.()}>{last ? 'Results' : 'Next'} <ArrowRightRegular /></button>
    </>
  )

  return (
    <div className="ww-hud">
      <div className="ww-panel ww-roundbar">
        <span className="ww-head ww-roundbar-title" style={{ fontWeight: 700 }}>{r.title}</span>
        <span>{r.index + 1}/{r.total}</span>
        <span className="ww-score">{r.score.toLocaleString()} pts</span>
        <HudToggle />
        <button className="ww-btn ww-btn--icon" onClick={onMenu} aria-label="Quit to menu"><HomeRegular /></button>
      </div>

      {r.kind === 'detective' && !narrow && (
        <>
          <div className="ww-split-divider" />
          <div className="ww-panel ww-split-tag" style={{ left: 14 }}><EyeRegular /> Street view — drag to look, WASD to walk</div>
          <div className="ww-panel ww-split-tag" style={{ right: 14 }}><MapRegular /> Map — drag to pan, scroll to zoom, click to pin</div>
        </>
      )}
      {r.kind === 'detective' && narrow && (
        <div className="ww-panel ww-split-toggle">
          <button className={`ww-btn ww-chip ${splitView === 'street' ? 'ww-btn--active' : ''}`} onClick={() => setSplit('street')}><EyeRegular /> Street</button>
          <button className={`ww-btn ww-chip ${splitView === 'map' ? 'ww-btn--active' : ''}`} onClick={() => setSplit('map')}><MapRegular /> Map</button>
        </div>
      )}
      {r.kind === 'detective' && touch && splitView === 'street' && !reveal && <Joystick high={!promptMin} />}

      <Collapsible min={promptMin} onToggle={toggle} bar={bar} className={`ww-roundprompt ${reveal ? 'ww-roundprompt--reveal' : ''}`}>
        {!reveal ? (
          <>
            <h2 className="ww-head">{r.prompt}</h2>
            {r.hint && <p>{r.hint}</p>}
            {r.kind === 'hunter' && (
              <div className="ww-options ww-options--compact" style={{ marginTop: 12 }}>
                {r.options.map((o, k) => <button key={o} className="ww-option" onClick={() => mode?.answer?.(k)}><b>{k + 1}</b>{o}</button>)}
              </div>
            )}
            <HintPhotos hints={r.hints} cost={r.hintCost} onOpen={(k, how) => mode?.revealHint?.(k, how)} onView={setPhoto} />
            {(r.kind === 'detective' || r.kind === 'pindrop') && (
              <div className="ww-roundactions">
                {r.kind === 'detective' && narrow && splitView === 'street' && (
                  <button className="ww-btn" onClick={() => setSplit('map')}><MapRegular /> Open map to pin</button>
                )}
                <button className="ww-btn ww-btn--primary" disabled={!r.canGuess} onClick={() => mode?.guess?.()}>
                  <CheckmarkRegular /> {r.canGuess ? 'Lock in guess' : 'Tap the map to drop a pin'}
                </button>
              </div>
            )}
            <Timer deadline={r.deadline} duration={r.duration} />
          </>
        ) : (
          <>
            {r.kind === 'hunter' && (
              <div className="ww-options" style={{ marginBottom: 12 }}>
                {r.options.map((o, k) => (
                  <div key={o} className={`ww-option ${k === r.answer ? 'ww-option--good' : k === r.chosen ? 'ww-option--bad' : ''}`}><b>{k + 1}</b>{o}</div>
                ))}
              </div>
            )}
            <div className="ww-eyebrow">{r.result?.timeout ? 'Time\'s up' : r.kind === 'detective' ? 'You were at' : 'Answer'}</div>
            <div className="ww-reveal-head">
              <h2 className="ww-head">{r.result?.where}</h2>
              <span className="ww-points ww-head">+{r.result?.points.toLocaleString()}</span>
            </div>
            <p className="ww-muted" style={{ margin: '2px 0 0' }}>
              {[r.result?.distance && `${r.result.distance} from your pin`, r.result?.note, r.result?.penalty ? `−${r.result.penalty} for hints` : null].filter(Boolean).join(' · ')}
            </p>
            <PlaceCard info={r.result?.info} onView={setPhoto} />
            <div className="ww-roundactions">
              <button className="ww-btn ww-btn--primary" onClick={() => mode?.next?.()}>{last ? 'See summary' : 'Next round'} <ArrowRightRegular /></button>
            </div>
          </>
        )}
      </Collapsible>
      <Lightbox photo={photo} onClose={() => setPhoto(null)} />
    </div>
  )
}

/** End of a round game: score, payout, and everything learned — places and the businesses around them. */
export function Results({ onAgain, onMenu }) {
  const res = useWorld((s) => s.results)
  const { openBusiness } = useWandaOverlay()
  if (!res) return null
  const pct = Math.round(res.score / res.max * 100)
  const places = res.lines.filter((l) => l.info)
  const businesses = [...new Map(places.flatMap((l) => l.info.businesses).map((b) => [b.id, b])).values()]
  return (
    <div className="ww-modal" onPointerDown={(e) => e.stopPropagation()}>
      <div className="ww-card ww-summary">
        <div className="ww-eyebrow">{res.title} · complete</div>
        <div className="ww-results-score ww-head">{res.score.toLocaleString()}<small style={{ fontSize: 18, color: 'var(--muted)' }}> / {res.max.toLocaleString()}</small></div>
        <div style={{ color: 'var(--muted)' }}>{pct >= 80 ? 'Omo! You know Lagos well.' : pct >= 50 ? 'Solid — Lagos is starting to know you too.' : 'Lagos is big. Keep exploring!'}</div>
        <div className="ww-results-row">
          <div className="ww-stat"><small>Coins earned</small><b style={{ color: 'var(--gold)' }}><Coins n={res.coins} sign="+" /></b></div>
          <div className="ww-stat"><small>XP</small><b>+{res.xp}</b></div>
          <div className="ww-stat"><small>Accuracy</small><b>{pct}%</b></div>
        </div>
        {places.length > 0 ? (
          <>
            <div className="ww-eyebrow" style={{ marginTop: 8 }}>Places you discovered</div>
            <div className="ww-summary-places">
              {places.map((l) => (
                <div key={l.info.id} className="ww-summary-place">
                  {l.info.photos[l.info.photos.length - 1] && <img src={l.info.photos[l.info.photos.length - 1].src} alt="" loading="lazy" />}
                  <div>
                    <div className="ww-summary-name"><b>{l.info.name}</b><span>+{l.points.toLocaleString()}</span></div>
                    <p>{l.info.blurb}</p>
                    <a className="ww-linkbtn" href={l.info.mapsUrl} target="_blank" rel="noreferrer"><LocationRegular /> Visit for real</a>
                  </div>
                </div>
              ))}
            </div>
            {businesses.length > 0 && (
              <div className="ww-picks">
                <div className="ww-eyebrow"><BuildingShopRegular /> Wanda businesses near these places</div>
                {businesses.map((b) => (
                  <button key={b.id} className="ww-pick" onClick={() => openBusiness(b.id)}>
                    {b.logo ? <img src={b.logo} alt="" /> : <span className="ww-pick-ini">{b.name[0]}</span>}
                    <span><b>{b.name}</b><small>{b.category || 'On Wanda'}</small></span>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <ul className="ww-lines">
            {res.lines.map((l, i) => <li key={i}><span>{l.line}</span><b>+{l.points.toLocaleString()}</b></li>)}
          </ul>
        )}
        <div className="ww-card-foot">
          <button className="ww-btn" onClick={onMenu}><HomeRegular /> Menu</button>
          <button className="ww-btn ww-btn--primary" onClick={onAgain}><ArrowClockwiseRegular /> Play again</button>
        </div>
      </div>
    </div>
  )
}
