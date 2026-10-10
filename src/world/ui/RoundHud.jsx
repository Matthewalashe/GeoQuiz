import { HomeRegular, CheckmarkRegular, ArrowRightRegular, ArrowClockwiseRegular, EyeRegular, MapRegular } from '@fluentui/react-icons'
import { useWorld, worldStore } from '../store.js'
import { useEngine } from './engineContext.js'
import { Joystick } from './ExploreHud.jsx'

const isTouch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches

function Timer({ deadline, duration }) {
  if (!deadline || !duration) return null
  return <div className="ww-timer"><div key={deadline} style={{ animationDuration: `${duration}ms` }} /></div>
}

export function RoundHud({ onMenu }) {
  const engine = useEngine()
  const r = useWorld((s) => s.round)
  const splitView = useWorld((s) => s.splitView)
  if (!r) return null
  const mode = engine.mode
  const reveal = r.phase === 'reveal'
  const last = r.index + 1 >= r.total
  const narrow = window.innerWidth < 820
  const touch = isTouch()

  const setSplit = (v) => { worldStore.set({ splitView: v }); engine.setMobileSplit(v) }

  return (
    <div className="ww-hud">
      <div className="ww-panel ww-roundbar">
        <span className="ww-head" style={{ fontWeight: 700 }}>{r.title}</span>
        <span>Round {r.index + 1}/{r.total}</span>
        <span className="ww-score">{r.score.toLocaleString()} pts</span>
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
      {r.kind === 'detective' && touch && splitView === 'street' && !reveal && <Joystick high />}

      {r.kind === 'flyover' && !reveal && (
        <>
          <div className="ww-crosshair" />
          {r.compass ? (
            <div className="ww-panel ww-compass">
              <div className="ww-compass-arrow" style={{ transform: `rotate(${r.compass.angle}deg)` }}>↑</div>
              <b>{r.compass.dist}</b>
            </div>
          ) : (
            <div className="ww-panel ww-compass"><small>Compass unlocks in a few seconds…</small></div>
          )}
          {touch && <Joystick />}
        </>
      )}

      <div className="ww-panel ww-roundprompt" style={{ bottom: r.kind === 'flyover' && touch ? 240 : undefined }}>
        {!reveal ? (
          <>
            <h2 className="ww-head">{r.prompt}</h2>
            {r.hint && <p>{r.hint}</p>}
            {r.kind === 'flyover' && <p>{touch ? 'Joystick to fly · drag to look' : 'WASD to fly · Space/E climb · C/Q descend · Shift boost · drag to look'}</p>}
            {r.kind === 'hunter' && (
              <div className="ww-options" style={{ marginTop: 12 }}>
                {r.options.map((o, k) => <button key={o} className="ww-option" onClick={() => mode?.answer?.(k)}><b>{k + 1}</b>{o}</button>)}
              </div>
            )}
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
            <div className="ww-eyebrow">{r.result?.timeout ? 'Time\'s up' : r.kind === 'detective' ? 'You were at' : r.kind === 'flyover' ? 'Arrived' : 'Answer'}</div>
            <h2 className="ww-head">{r.result?.where}</h2>
            <p>{[r.result?.distance && `${r.result.distance} from your pin`, r.result?.note].filter(Boolean).join(' · ')}</p>
            <div className="ww-roundactions" style={{ alignItems: 'center' }}>
              <span className="ww-points ww-head" style={{ flex: 1 }}>+{r.result?.points.toLocaleString()}</span>
              <button className="ww-btn ww-btn--primary" onClick={() => mode?.next?.()}>{last ? 'See results' : 'Next round'} <ArrowRightRegular /></button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export function Results({ onAgain, onMenu }) {
  const res = useWorld((s) => s.results)
  if (!res) return null
  const pct = Math.round(res.score / res.max * 100)
  return (
    <div className="ww-modal">
      <div className="ww-card">
        <div className="ww-eyebrow">{res.title} · complete</div>
        <div className="ww-results-score ww-head">{res.score.toLocaleString()}<small style={{ fontSize: 18, color: 'var(--muted)' }}> / {res.max.toLocaleString()}</small></div>
        <div style={{ color: 'var(--muted)' }}>{pct >= 80 ? 'Omo! You know Lagos well.' : pct >= 50 ? 'Solid — Lagos is starting to know you too.' : 'Lagos is big. Keep exploring!'}</div>
        <div className="ww-results-row">
          <div className="ww-stat"><small>e-Naira earned</small><b style={{ color: 'var(--gold)' }}>₦{res.naira}</b></div>
          <div className="ww-stat"><small>XP</small><b>+{res.xp}</b></div>
          <div className="ww-stat"><small>Accuracy</small><b>{pct}%</b></div>
        </div>
        <ul className="ww-lines">
          {res.lines.map((l, i) => <li key={i}><span>{l.line}</span><b>+{l.points.toLocaleString()}</b></li>)}
        </ul>
        <div className="ww-card-foot">
          <button className="ww-btn" onClick={onMenu}><HomeRegular /> Menu</button>
          <button className="ww-btn ww-btn--primary" onClick={onAgain}><ArrowClockwiseRegular /> Play again</button>
        </div>
      </div>
    </div>
  )
}
