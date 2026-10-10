import { useEffect, useRef, useState, useCallback, lazy, Suspense } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import './world.css'
import { useWorld, worldStore } from './store.js'
import { EngineContext } from './ui/engineContext.js'
import { Loading, Menu, Toast } from './ui/Menu.jsx'
import { ExploreHud } from './ui/ExploreHud.jsx'
import { RoundHud, Results } from './ui/RoundHud.jsx'
import { refreshBalance } from './game/rewards.js'
import { trackFeature } from '../lib/analytics.js'
import { trackAd } from './game/businesses.js'
import { initialHudMin } from './ui/hud.js'
import { Album } from './ui/Album.jsx'
import WandaLogo from '../components/WandaLogo.jsx'

const BusinessDetail = lazy(() => import('../components/BusinessDetail.jsx'))
// Wanda pages that can open on top of the paused game (?page=…)
const PAGES = {
  handymen: { title: 'Artisans on Wanda', C: lazy(() => import('../components/Handymen.jsx')) },
  explore: { title: 'Places on Wanda', C: lazy(() => import('../components/Explore.jsx')) },
}

function hasWebGL2() {
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}

function defaultQuality() {
  try {
    const saved = localStorage.getItem('wanda_world_quality')
    if (saved) return saved
  } catch { /* ignore */ }
  const coarse = window.matchMedia?.('(pointer: coarse)').matches
  const mem = navigator.deviceMemory || 8
  return coarse || mem <= 4 ? 'low' : 'high'
}

async function createMode(kind, engine) {
  const [{ ExploreMode }, { StreetDetectiveMode, PinDropMode }, { BuildingHunterMode, FlyoverMode }] = await Promise.all([
    import('./game/explore.js'), import('./game/roundModes.js'), import('./game/skillModes.js'),
  ])
  const M = { explore: ExploreMode, detective: StreetDetectiveMode, pindrop: PinDropMode, hunter: BuildingHunterMode, flyover: FlyoverMode }[kind]
  return new M(engine)
}

export default function WorldPage() {
  const stageRef = useRef(null)
  const [engine, setEngine] = useState(null)
  const phase = useWorld((s) => s.phase)
  const mode = useWorld((s) => s.mode)
  const error = useWorld((s) => s.error)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const bizId = params.get('biz')
  const pageId = PAGES[params.get('page')] ? params.get('page') : null
  const overlayOpen = !!(bizId || pageId)
  const overlay = useWorld((s) => s.overlay)

  useEffect(() => {
    if (!hasWebGL2()) {
      worldStore.set({ phase: 'error', error: 'Your browser or device does not support WebGL 2, which Wanda World needs.' })
      return
    }
    let cancelled = false
    let created = null
    const quality = defaultQuality()
    worldStore.set({ hudMin: initialHudMin(), phase: 'loading', loadProgress: 0, error: null, quality, mode: null, round: null, results: null, quiz: null })
    refreshBalance()
    Promise.all([import('./engine/Engine.js'), import('./game/common.js')]).then(async ([{ Engine }, { AttractMode }]) => {
      const eng = await Engine.create(stageRef.current, {
        quality,
        onProgress: (p, label) => worldStore.set({ loadProgress: p, loadLabel: label }),
      })
      if (cancelled) { eng.dispose(); return }
      created = eng
      if (import.meta.env.DEV) { window.__wandaWorld = eng; window.__wandaStore = worldStore } // handy for debugging in the console
      eng.setTimeOfDay(worldStore.get().timeOfDay)
      eng.setGameMode(new AttractMode(eng))
      setEngine(eng)
      worldStore.set({ phase: 'menu' })
    }).catch((err) => {
      console.error('[Wanda World]', err)
      if (!cancelled) worldStore.set({ phase: 'error', error: err?.message || 'Something went wrong loading the world.' })
    })
    return () => {
      cancelled = true
      created?.dispose()
      worldStore.set({ mode: null, round: null, results: null, quiz: null, mapOpen: false })
    }
  }, [])

  const start = useCallback(async (kind) => {
    if (!engine) return
    const m = await createMode(kind, engine)
    trackFeature(`world.${kind}`)
    worldStore.set({ phase: 'playing', mode: kind, results: null, overlay: null, chapter: null })
    engine.setGameMode(m)
  }, [engine])

  // Business pages open on top of the paused game; the browser's back button returns to play.
  useEffect(() => {
    if (!engine) return
    engine.setBusinessHandler((b) => {
      if (!b) return
      trackAd(b, 'tap')
      const bizId = b.cms ? b.businessId : b.house ? null : b.id
      if (bizId) { setParams((p) => { const n = new URLSearchParams(p); n.set('biz', bizId); return n }); return }
      if (!b.link) return
      if (/^https?:\/\//i.test(b.link)) window.open(b.link, '_blank', 'noopener,noreferrer')
      else navigate(b.link)
    })
    return () => engine.setBusinessHandler(null)
  }, [engine, navigate, setParams])
  // the wallet can change outside the game (server reconcile, top-up)
  useEffect(() => {
    window.addEventListener('wanda:wallet-changed', refreshBalance)
    return () => window.removeEventListener('wanda:wallet-changed', refreshBalance)
  }, [])
  useEffect(() => {
    if (!engine) return
    if (overlayOpen) engine.pause()
    else engine.start()
  }, [engine, overlayOpen])
  const closeBiz = useCallback(() => {
    // came from the game → go back; opened straight from a link → just drop the param
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
    else setParams((p) => { const n = new URLSearchParams(p); n.delete('biz'); n.delete('page'); return n }, { replace: true })
  }, [navigate, setParams])

  const toMenu = useCallback(async () => {
    if (!engine) return
    const { AttractMode } = await import('./game/common.js')
    engine.setGameMode(new AttractMode(engine))
    worldStore.set({ phase: 'menu', mode: null, results: null, round: null, quiz: null, mapOpen: false, overlay: null, chapter: null })
    refreshBalance()
  }, [engine])

  return (
    <div className="ww-root">
      <div ref={stageRef} className="ww-stage" />
      <div className="ww-attrib">Map data © OpenStreetMap contributors</div>
      <EngineContext.Provider value={engine}>
        {phase === 'loading' && <Loading />}
        {(phase === 'loading' || phase === 'playing') && !overlayOpen && (
          <button className="ww-exit" onClick={() => navigate('/')} aria-label="Leave Wanda World and go back to the Wanda app" title="Back to Wanda">
            <WandaLogo size={22} wordmark={false} animate={false} label="" />
          </button>
        )}
        {phase === 'error' && (
          <div className="ww-error">
            <div className="ww-card">
              <h2 className="ww-head">Wanda World couldn't start</h2>
              <p style={{ color: 'var(--muted)' }}>{error}</p>
              <div className="ww-card-foot">
                <button className="ww-btn" onClick={() => navigate('/play')}>Back to games</button>
                <button className="ww-btn ww-btn--primary" onClick={() => window.location.reload()}>Try again</button>
              </div>
            </div>
          </div>
        )}
        {engine && phase === 'menu' && <Menu onStart={start} />}
        {engine && phase === 'playing' && mode === 'explore' && <ExploreHud onMenu={toMenu} />}
        {engine && phase === 'playing' && mode !== 'explore' && <RoundHud onMenu={toMenu} />}
        {engine && phase === 'playing' && <Results onAgain={() => start(mode)} onMenu={toMenu} />}
        {engine && phase === 'menu' && overlay === 'album' && <Album onClose={() => worldStore.set({ overlay: null })} />}
        {engine && <Toast />}
        {overlayOpen && (
          <div className="ww-bizpage">
            <div className="ww-bizpage-bar">
              <button className="ww-btn ww-btn--primary" onClick={closeBiz}>← Back to Wanda World</button>
              <span>{bizId ? 'Exploring a Wanda business' : PAGES[pageId].title}: your game is paused</span>
            </div>
            <div className="ww-bizpage-body">
              <Suspense fallback={<div className="ww-muted" style={{ padding: 24 }}>Loading…</div>}>
                {bizId ? <BusinessDetail id={bizId} onBack={closeBiz} /> : (() => { const P = PAGES[pageId].C; return <P /> })()}
              </Suspense>
            </div>
          </div>
        )}
      </EngineContext.Provider>
    </div>
  )
}
