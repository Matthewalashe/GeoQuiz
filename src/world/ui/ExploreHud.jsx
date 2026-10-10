import { useEffect, useRef, useState } from 'react'
import { PersonWalkingRegular, VehicleBusRegular, AirplaneTakeOffRegular, MapRegular, HomeRegular, DismissRegular, ArrowUpRegular, ArrowDownRegular, ImageMultipleRegular, DirectionsRegular, BuildingShopRegular, StarFilled, ChevronDownRegular, ChevronUpRegular, BriefcaseRegular, AddRegular } from '@fluentui/react-icons'
import { openTopUp } from '../../lib/topup.js'
import { Coins, CoinIcon } from '../../components/Coins.jsx'
import { useWorld, worldStore } from '../store.js'
import { useEngine } from './engineContext.js'
import { formatDistance } from '../engine/geo.js'
import { Album, TrailsPanel, ChapterCard, StoryPanel, UnlockStrip, PostcardViewer } from './Album.jsx'
import { LANDMARKS } from '../game/landmarks.js'
import { cardCount } from '../game/album.js'
import { RideHud, ObjectiveChip, CrashCard, ServiceCard } from './Driving.jsx'
import { HudToggle } from './Declutter.jsx'
import { EnergyChip, ShopPrompt, ShopOverlay, JobChip, JobsPanel } from './Life.jsx'

const isTouch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches

export function ExploreHud({ onMenu }) {
  const engine = useEngine()
  const district = useWorld((s) => s.district)
  const districtColor = useWorld((s) => s.districtColor)
  const nearest = useWorld((s) => s.nearestLandmark)
  const travel = useWorld((s) => s.travel)
  const prompt = useWorld((s) => s.prompt)
  const balance = useWorld((s) => s.balance)
  const discovered = useWorld((s) => s.discovered)
  const total = useWorld((s) => s.totalLandmarks)
  const quiz = useWorld((s) => s.quiz)
  const mapOpen = useWorld((s) => s.mapOpen)
  const trail = useWorld((s) => s.trail)
  const chapter = useWorld((s) => s.chapter)
  const overlay = useWorld((s) => s.overlay)
  const bizPrompt = useWorld((s) => s.bizPrompt)
  const featured = useWorld((s) => s.featured)
  const hudMin = useWorld((s) => s.hudMin)
  const objective = useWorld((s) => s.objective)
  const shop = useWorld((s) => s.shop)
  const job = useWorld((s) => s.job)
  const minimapRef = useRef(null)
  const touch = isTouch()

  useEffect(() => {
    const c = minimapRef.current
    if (!c) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = c.height = Math.round(c.clientWidth * dpr)
    engine.setMinimapCanvas(c)
    return () => engine.setMinimapCanvas(null)
  }, [engine])

  const mode = engine.mode
  return (
    <div className={`ww-hud ${hudMin ? 'ww-hud--min' : ''}`}>
      {hudMin ? (
        <div className="ww-hud-tl">
          {/* one compact line: where you are and where you're heading */}
          <div className="ww-panel ww-pill">
            <span className="ww-district-dot" style={{ background: districtColor }} />
            <b>{district || 'Lagos'}</b>
            {(objective || trail) && <span className="ww-pill-sub">→ {objective ? `${objective.icon} ${formatDistance(objective.dist)} ${objective.dir}` : `${trail.stop} · ${formatDistance(trail.dist)}`}</span>}
          </div>
          <JobChip />
          <EnergyChip />
        </div>
      ) : (
      <div className="ww-hud-tl">
        <div className="ww-panel ww-district">
          <span className="ww-district-dot" style={{ background: districtColor }} />
          <div>
            <div className="ww-district-name ww-head">{district || 'Lagos'}</div>
            <div className="ww-district-sub">Discovered {discovered}/{total} landmarks</div>
          </div>
        </div>
        <JobChip />
        <ObjectiveChip />
        <EnergyChip />
        {trail ? (
          <button className="ww-panel ww-objective" onClick={() => worldStore.set({ overlay: 'trails' })}>
            <span className="ww-eyebrow">{trail.name} · {trail.step}/{trail.total}</span>
            <span><DirectionsRegular style={{ color: trail.color }} /> <b>{trail.stop}</b> · {formatDistance(trail.dist)} {trail.dir}</span>
          </button>
        ) : nearest && (
          <div className="ww-panel ww-nearest">
            <span style={{ color: nearest.color }}>●</span> <b>{nearest.name}</b> · {formatDistance(nearest.dist)} {nearest.dir}
          </div>
        )}
        {featured && !trail && <FeaturedChip id={featured} />}
      </div>
      )}

      <div className="ww-hud-tr">
        <button className="ww-panel ww-balance" title="Get coins" onClick={() => openTopUp('coins')}><CoinIcon /> <b>{balance.toLocaleString('en-NG')}</b><AddRegular className="ww-balance-add" /></button>
        <HudToggle />
        {!hudMin && <>
        <button className="ww-btn ww-hudbtn" title="Postcard album" onClick={() => worldStore.set({ overlay: 'album' })}><ImageMultipleRegular /><span>{cardCount()}</span></button>
        <button className="ww-btn ww-btn--icon" title="Story trails" onClick={() => worldStore.set({ overlay: 'trails' })}><DirectionsRegular /></button>
        <button className={`ww-btn ww-btn--icon ${job ? 'ww-btn--active' : ''}`} title="Jobs" onClick={() => worldStore.set({ overlay: 'jobs' })}><BriefcaseRegular /></button>
        <button className="ww-btn ww-btn--icon" title="Map (M)" onClick={() => mode?.toggleMap?.()}><MapRegular /></button>
        </>}
        <button className="ww-btn ww-btn--icon" title="Menu" onClick={onMenu}><HomeRegular /></button>
      </div>

      <canvas ref={minimapRef} className="ww-minimap" onClick={() => mode?.toggleMap?.()} />

      <ShopPrompt />
      {!prompt && bizPrompt && !quiz && (
        <div className="ww-panel ww-prompt ww-prompt--biz">
          <span>{!touch && <span className="ww-kbd">E</span>}<BuildingShopRegular /> {bizPrompt.name} · on Wanda</span>
          <button className="ww-btn ww-btn--primary" onClick={() => engine.onBusiness?.(engine.businesses.find((b) => b.id === bizPrompt.id))}>Visit</button>
        </div>
      )}
      {prompt && !quiz && (
        <div className="ww-panel ww-prompt">
          <span>{!touch && <span className="ww-kbd">E</span>}{prompt.text}</span>
          <button className="ww-btn ww-btn--primary" onClick={() => mode?.startQuiz?.()}>Start quiz</button>
        </div>
      )}

      <div className="ww-panel ww-travel">
        {[['walk', 'Walk', <PersonWalkingRegular key="w" />], ['drive', 'Danfo', <VehicleBusRegular key="d" />], ['drone', 'Drone', <AirplaneTakeOffRegular key="a" />]].map(([id, label, icon]) => (
          <button key={id} className={`ww-btn ${travel === id ? 'ww-btn--active' : ''}`} onClick={() => mode?.toggleTravel?.(id === 'walk' ? travel : id)} title={label}>
            {icon}<span>{label}</span>
          </button>
        ))}
      </div>

      {!touch && !hudMin && (
        <div className="ww-panel ww-controls-hint">
          <span className="ww-kbd">WASD</span>move · <span className="ww-kbd">Shift</span>run<br />
          <span className="ww-kbd">F</span>danfo · <span className="ww-kbd">G</span>drone · <span className="ww-kbd">M</span>map<br />
          Drag to look · scroll to zoom
        </div>
      )}

      {touch && !quiz && !mapOpen && !overlay && !chapter && !shop && <Joystick />}
      {touch && travel === 'drone' && !quiz && !mapOpen && !overlay && <UpDown />}
      {quiz && <QuizCard quiz={quiz} />}
      {chapter && !quiz && <ChapterCard chapter={chapter} />}
      <RideHud compact={hudMin} />
      <CrashCard />
      <ServiceCard />
      {mapOpen && <MapOverlay />}
      {overlay === 'album' && <Album onClose={() => worldStore.set({ overlay: null })} />}
      {overlay === 'trails' && <TrailsPanel onClose={() => worldStore.set({ overlay: null })} />}
      {overlay === 'jobs' && <JobsPanel onClose={() => worldStore.set({ overlay: null })} />}
      <ShopOverlay />
    </div>
  )
}

const LM_NAME = Object.fromEntries(LANDMARKS.map((l) => [l.id, l.name]))
function FeaturedChip({ id }) {
  return <div className="ww-panel ww-nearest ww-featured"><StarFilled style={{ color: 'var(--gold)' }} /> Postcard of the day: <b>{LM_NAME[id]}</b> pays ×2</div>
}

/** Virtual stick. `stick`: 'move' (default, right-hand) or 'left' (flight: yaw + climb). */
export function Joystick({ high = false, stick = 'move', label = null }) {
  const engine = useEngine()
  const set = (x, y) => (stick === 'left' ? engine.setJoystick2(x, y) : engine.setJoystick(x, y))
  const ref = useRef(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const active = useRef(null)
  const update = (e) => {
    const r = ref.current.getBoundingClientRect()
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2)
    let y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2)
    const l = Math.hypot(x, y)
    if (l > 1) { x /= l; y /= l }
    setKnob({ x, y })
    set(x, -y)
  }
  const end = () => { active.current = null; setKnob({ x: 0, y: 0 }); set(0, 0) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => set(0, 0), [engine])
  return (
    <div ref={ref} className={`ww-joy ${high ? 'ww-joy--high' : ''} ${stick === 'left' ? 'ww-joy--left' : ''}`} data-label={label || undefined}
      onPointerDown={(e) => { e.stopPropagation(); active.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); update(e) }}
      onPointerMove={(e) => { if (active.current === e.pointerId) update(e) }}
      onPointerUp={end} onPointerCancel={end}>
      <div className="ww-joy-knob" style={{ transform: `translate(${knob.x * 38}px, ${knob.y * 38}px)` }} />
    </div>
  )
}

function UpDown() {
  const engine = useEngine()
  const hold = (v) => ({
    onPointerDown: (e) => { e.stopPropagation(); engine.setVertical(v) },
    onPointerUp: () => engine.setVertical(0),
    onPointerCancel: () => engine.setVertical(0),
    onPointerLeave: () => engine.setVertical(0),
  })
  return (
    <div className="ww-updown">
      <button className="ww-btn ww-btn--icon" {...hold(1)} aria-label="Climb"><ArrowUpRegular /></button>
      <button className="ww-btn ww-btn--icon" {...hold(-1)} aria-label="Descend"><ArrowDownRegular /></button>
    </div>
  )
}

function QuizCard({ quiz }) {
  const engine = useEngine()
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState(null)
  const [correct, setCorrect] = useState(0)
  const [cards, setCards] = useState(null)
  const [view, setView] = useState(null)
  const [min, setMin] = useState(false)
  const q = quiz.questions[i]
  const done = i >= quiz.questions.length

  const pick = (idx) => {
    if (picked !== null) return
    setPicked(idx)
    const ok = idx === q.correctIndex
    if (ok) setCorrect((c) => c + 1)
    engine.mode?.answerQuiz?.(ok)
  }
  const next = () => {
    // the last answer is in: settle rewards and reveal postcards
    if (i + 1 >= quiz.questions.length) setCards(engine.mode?.completeQuiz?.(correct) || [])
    setPicked(null); setI((n) => n + 1)
  }
  const close = () => engine.mode?.finishQuiz?.(correct)

  useEffect(() => {
    const onKey = (e) => {
      if (!done && picked === null && ['1', '2', '3', '4'].includes(e.key)) pick(Number(e.key) - 1)
      else if (e.key === 'Enter') { if (done) close(); else if (picked !== null) next() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (min) {
    return (
      <div className="ww-panel ww-minibar ww-minibar--bottom">
        <button className="ww-minibar-expand" onClick={() => setMin(false)} aria-label="Expand"><ChevronUpRegular /></button>
        <div className="ww-minibar-body"><b>{quiz.name}</b> · {done ? 'results' : `question ${i + 1}/${quiz.questions.length}`}</div>
        <button className="ww-btn ww-chip ww-btn--primary" onClick={() => setMin(false)}>Continue</button>
      </div>
    )
  }
  return (
    <div className="ww-modal">
      <div className="ww-card" style={{ borderTop: `4px solid ${quiz.color}` }}>
        <div className="ww-card-head">
          <div>
            <div className="ww-eyebrow">Quiz station {done ? '' : `· ${i + 1} of ${quiz.questions.length}`}</div>
            <h2 className="ww-head">{quiz.name}</h2>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="ww-btn ww-btn--icon" onClick={() => setMin(true)} aria-label="Minimise" title="Minimise to look around"><ChevronDownRegular /></button>
            <button className="ww-btn ww-btn--icon" onClick={close} aria-label="Close"><DismissRegular /></button>
          </div>
        </div>
        {!done ? (
          <>
            <div className="ww-question">{q.q}</div>
            <div className="ww-options">
              {q.options.map((o, k) => {
                const cls = picked === null ? '' : k === q.correctIndex ? 'ww-option--good' : k === picked ? 'ww-option--bad' : ''
                return <button key={k} className={`ww-option ${cls}`} disabled={picked !== null} onClick={() => pick(k)}><b>{k + 1}</b>{o}</button>
              })}
            </div>
            {picked !== null && q.fact && <div className="ww-fact">{picked === q.correctIndex ? '✓ ' : '✗ '}{q.fact}</div>}
            <div className="ww-card-foot">
              <span className="ww-reward">{quiz.rewardPer ? <><Coins n={quiz.rewardPer} /> per correct answer</> : 'Practice round · XP only'}</span>
              {picked !== null && <button className="ww-btn ww-btn--primary" onClick={next}>{i + 1 < quiz.questions.length ? 'Next' : 'Finish'}</button>}
            </div>
          </>
        ) : (
          <>
            <div className="ww-question">You got {correct} of {quiz.questions.length} right.</div>
            <UnlockStrip cards={cards} onOpen={setView} />
            {correct < quiz.questions.length && <div className="ww-muted" style={{ fontSize: 13, marginTop: 10 }}>{correct === 0 ? 'Get at least one answer right to collect this place’s postcard — read the story and try again.' : `Score ${quiz.questions.length}/${quiz.questions.length} to unlock this place's archive postcards and the people behind its story.`}</div>}
            <div className="ww-eyebrow" style={{ marginTop: 16 }}>The story of {quiz.name}</div>
            <StoryPanel landmarkId={quiz.id} compact />
            <div className="ww-card-foot">
              <span className="ww-reward">{quiz.rewardPer ? <><Coins n={correct * quiz.rewardPer} sign="+" />{correct === quiz.questions.length ? ' + 100 bonus' : ''}</> : 'XP earned'}</span>
              <button className="ww-btn ww-btn--primary" onClick={close}>Keep exploring</button>
            </div>
          </>
        )}
      </div>
      {view && <PostcardViewer card={view} onClose={() => setView(null)} />}
    </div>
  )
}

function MapOverlay() {
  const engine = useEngine()
  const ref = useRef(null)
  const xf = useRef(null)
  const [hover, setHover] = useState(null)
  const mode = engine.mode

  useEffect(() => {
    let raf
    const draw = () => {
      const c = ref.current
      if (!c) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr)
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
      const data = mode?.mapData?.()
      xf.current = { ...engine.minimap.drawFull(c.getContext('2d'), w, h, { ...data, highlight: hover }), dpr }
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [engine, mode, hover])

  const landmarkAt = (e) => {
    const t = xf.current, c = ref.current
    if (!t || !c) return null
    const r = c.getBoundingClientRect()
    const px = ((e.clientX - r.left) * t.dpr - t.ox) / t.s, py = ((e.clientY - r.top) * t.dpr - t.oy) / t.s
    let best = null, bd = (14 * t.dpr / t.s) ** 2
    for (const it of engine.landmarks.items) {
      const [lx, ly] = engine.minimap.toPx(it.station.x, it.station.z)
      const d = (lx - px) ** 2 + (ly - py) ** 2
      if (d < bd) { bd = d; best = it }
    }
    return best
  }

  const items = [...engine.landmarks.items].sort((a, b) => a.lm.name.localeCompare(b.lm.name))
  return (
    <div className="ww-mapview" onPointerDown={(e) => e.stopPropagation()}>
      <canvas ref={ref}
        onPointerMove={(e) => setHover(landmarkAt(e)?.lm.id ?? null)}
        onClick={(e) => { const it = landmarkAt(e); if (it) mode?.travelTo?.(it.lm.id) }} />
      <div className="ww-mapside">
        <div className="ww-card-head">
          <h3 className="ww-head">Lagos map</h3>
          <button className="ww-btn ww-btn--icon" onClick={() => worldStore.set({ mapOpen: false })} aria-label="Close map"><DismissRegular /></button>
        </div>
        <p>Tap a landmark to travel there.</p>
        {items.map((it) => (
          <button key={it.lm.id} className="ww-lmrow" onMouseEnter={() => setHover(it.lm.id)} onClick={() => mode?.travelTo?.(it.lm.id)}>
            <i style={{ background: it.color }} />{it.lm.name}<small>{it.lm.district}</small>
          </button>
        ))}
      </div>
      <button className="ww-btn ww-btn--icon" style={{ position: 'absolute', top: 14, left: 14 }} onClick={() => worldStore.set({ mapOpen: false })} aria-label="Close map"><DismissRegular /></button>
    </div>
  )
}
