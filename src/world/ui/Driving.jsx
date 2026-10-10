import { useState } from 'react'
import { DismissRegular, WrenchRegular, FoodRegular, VehicleCarRegular, PersonWrenchRegular, CheckmarkCircleFilled } from '@fluentui/react-icons'
import { useWorld, worldStore, toast } from '../store.js'
import { useEngine } from './engineContext.js'
import { formatDistance } from '../engine/geo.js'
import { RIDES } from '../engine/player.js'
import { rideState, repairQuote, repair, buyRide, TOW_FEE } from '../game/driving.js'
import { useWandaOverlay } from './overlay.js'
import { Coins } from '../../components/Coins.jsx'

const matches = (b, re) => re.test(`${b.category} ${b.name} ${b.description}`)
const FIND = {
  mechanic: /\b(mechanics?|auto ?(repairs?|works|care)|vulcani[sz]ers?|panel ?beat\w*|motors?|tyres?|tires?|garage|rewire)\b/i,
  cool: /\b(food|restaurants?|catering|caf[eé]s?|bars?|lounges?|grill|kitchen|suya|drinks?|cakes?|snacks?|bakery|eatery|buka)\b/i,
  showroom: /\b(cars?|autos?|motors?|vehicles?|dealers?|dealership)\b/i,
}

/** Real Wanda listings that match what the player needs right now. */
function WandaPicks({ kind, title }) {
  const engine = useEngine()
  const { openBusiness } = useWandaOverlay()
  const picks = (engine.businesses || []).filter((b) => matches(b, FIND[kind])).slice(0, 4)
  if (!picks.length) return null
  return (
    <div className="ww-picks">
      <div className="ww-eyebrow">{title}</div>
      {picks.map((b) => (
        <button key={b.id} className="ww-pick" onClick={() => openBusiness(b.id)}>
          {b.logo ? <img src={b.logo} alt="" /> : <span className="ww-pick-ini">{b.name[0]}</span>}
          <span><b>{b.name}</b><small>{[b.category, b.area].filter(Boolean).join(' · ')}</small></span>
        </button>
      ))}
    </div>
  )
}

function Meter({ value, label, kind }) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div className={`ww-meter ww-meter--${kind}`}>
      <span>{label}</span>
      <div className="ww-meter-bar"><div style={{ width: `${pct}%` }} /></div>
      <b>{Math.round(pct)}</b>
    </div>
  )
}

/** Condition of your ride + your wahala level (shown while driving or when something is wrong). */
export function RideHud({ compact = false }) {
  const engine = useEngine()
  const ride = useWorld((s) => s.ride)
  const travel = useWorld((s) => s.travel)
  if (!ride || (travel !== 'drive' && ride.health >= 100 && ride.wahala < 30)) return null
  if (compact && !ride.broken) {
    // two slim bars only
    return (
      <div className="ww-panel ww-ridehud ww-ridehud--compact" title={`${ride.name}: condition ${ride.health}, wahala ${ride.wahala}`}>
        <Meter value={ride.health} label="🔧" kind={ride.health < 25 ? 'bad' : ride.health < 60 ? 'warn' : 'good'} />
        <Meter value={ride.wahala} label="😤" kind={ride.wahala > 70 ? 'bad' : ride.wahala > 35 ? 'warn' : 'calm'} />
      </div>
    )
  }
  return (
    <div className="ww-panel ww-ridehud">
      <div className="ww-ridehud-title"><VehicleCarRegular /> {ride.name}</div>
      <Meter value={ride.health} label="Condition" kind={ride.health < 25 ? 'bad' : ride.health < 60 ? 'warn' : 'good'} />
      <Meter value={ride.wahala} label="Wahala" kind={ride.wahala > 70 ? 'bad' : ride.wahala > 35 ? 'warn' : 'calm'} />
      {ride.broken && (
        <div className="ww-ridehud-broken">
          Broken down!
          <button className="ww-btn ww-chip ww-btn--primary" onClick={() => engine.mode?.tow?.()}>Tow <Coins n={TOW_FEE} /></button>
          <button className="ww-btn ww-chip" onClick={() => engine.mode?.goTo?.('mechanic')}>Walk to mechanic</button>
        </div>
      )}
    </div>
  )
}

/** Guidance to a service (mechanic, food spot, showroom). */
export function ObjectiveChip() {
  const engine = useEngine()
  const o = useWorld((s) => s.objective)
  if (!o) return null
  return (
    <div className="ww-panel ww-objective" style={{ borderLeftColor: o.color }}>
      <span className="ww-eyebrow">Heading to</span>
      <span>{o.icon} <b>{o.name}</b> · {formatDistance(o.dist)} {o.dir}</span>
      <button className="ww-objective-x" onClick={() => engine.mode?.cancelTarget?.()} aria-label="Cancel"><DismissRegular /></button>
    </div>
  )
}

/** What happened in a crash, what it cost, and where to go next. */
export function CrashCard() {
  const engine = useEngine()
  const c = useWorld((s) => s.crash)
  const { openPage } = useWandaOverlay()
  if (!c) return null
  const close = () => worldStore.set({ crash: null })
  return (
    <div className="ww-modal" onPointerDown={(e) => e.stopPropagation()}>
      <div className="ww-card ww-crash">
        <div className="ww-card-head">
          <div>
            <div className="ww-eyebrow">{c.kind === 'pedestrian' ? 'Accident · LASTMA report' : 'Accident'}</div>
            <h2 className="ww-head">{c.title}</h2>
          </div>
          <button className="ww-btn ww-btn--icon" onClick={close} aria-label="Close"><DismissRegular /></button>
        </div>
        <p className="ww-crash-who">{c.who}: <b className="ww-crash-fine"><Coins n={c.paid} sign="−" /></b>{c.paid < c.fine && <span className="ww-muted"> (you only had {c.paid} of {c.fine} coins)</span>}</p>
        <Meter value={c.health} label="Condition" kind={c.health < 25 ? 'bad' : c.health < 60 ? 'warn' : 'good'} />
        <Meter value={c.wahala} label="Wahala" kind={c.wahala > 70 ? 'bad' : c.wahala > 35 ? 'warn' : 'calm'} />
        {c.kind === 'pedestrian' && <p className="ww-muted" style={{ fontSize: 13 }}>They'll be fine — but slow down near pavements. Lagos pedestrians cross anywhere.</p>}
        <div className="ww-crash-actions">
          {c.broken
            ? <button className="ww-action" onClick={() => engine.mode?.tow?.()}><WrenchRegular /><span><b>Call a tow truck</b><small>{TOW_FEE} coins · straight to the nearest mechanic</small></span></button>
            : c.health < 100 && <button className="ww-action" onClick={() => engine.mode?.goTo?.('mechanic')}><WrenchRegular /><span><b>Find a mechanic</b><small>Fix the damage before it gets worse</small></span></button>}
          {c.wahala >= 30 && <button className="ww-action" onClick={() => engine.mode?.goTo?.('cool')}><FoodRegular /><span><b>Cool off</b><small>Grab food or a drink nearby — resets your wahala</small></span></button>}
          {c.kind === 'property' && <button className="ww-action" onClick={() => openPage('handymen')}><PersonWrenchRegular /><span><b>Hire an artisan on Wanda</b><small>Masons, welders and painters near you</small></span></button>}
          <button className="ww-action" onClick={() => engine.mode?.goTo?.('showroom')}><VehicleCarRegular /><span><b>Visit a car showroom</b><small>Upgrade to a sturdier ride</small></span></button>
        </div>
        <div className="ww-card-foot"><span /><button className="ww-btn ww-btn--primary" onClick={close}>Keep driving</button></div>
      </div>
    </div>
  )
}

/** At a mechanic, food spot or showroom. */
export function ServiceCard() {
  const engine = useEngine()
  const svc = useWorld((s) => s.service)
  const [, force] = useState(0)
  const { openPage } = useWandaOverlay()
  if (!svc) return null
  const close = () => worldStore.set({ service: null })
  const st = rideState()
  const refresh = () => { engine.mode?.refreshRide?.(); force((n) => n + 1) }
  let body = null
  if (svc.kind === 'mechanic') {
    const q = repairQuote(st.health)
    const fix = (kind) => {
      const r = repair(kind)
      if (!r.ok) { toast(`You need ${r.cost} coins for that`, 'info'); return }
      toast(r.health >= 100 ? 'Good as new!' : 'Patched up — drive gently', 'success')
      refresh()
    }
    body = (
      <>
        <p className="ww-muted">"Oga, bring am come. We go fix am sharp sharp."</p>
        <div className="ww-meterwrap"><span className="ww-muted">{RIDES[st.ride]?.name}</span></div>
        {st.health >= 100 ? <div className="ww-fact"><CheckmarkCircleFilled style={{ color: 'var(--good)' }} /> Your {RIDES[st.ride]?.name} is in perfect shape.</div> : (
          <div className="ww-crash-actions">
            <button className="ww-action" onClick={() => fix('full')}><WrenchRegular /><span><b>Full repair · <Coins n={q.full} /></b><small>Back to 100% condition</small></span></button>
            <button className="ww-action" onClick={() => fix('patch')}><WrenchRegular /><span><b>Quick patch · <Coins n={q.patch} /></b><small>Fixes half the damage</small></span></button>
          </div>
        )}
        <WandaPicks kind="mechanic" title="Real mechanics on Wanda" />
        <button className="ww-linkbtn" style={{ marginTop: 10 }} onClick={() => openPage('handymen')}>Browse all artisans on Wanda →</button>
      </>
    )
  } else if (svc.kind === 'cool') {
    body = (
      <>
        <div className="ww-fact">😌 You had a cold drink and some suya. Wahala {svc.was > 0 ? `${svc.was} → 0` : 'stays at 0'}.</div>
        <WandaPicks kind="cool" title="Find real spots on Wanda" />
        <button className="ww-linkbtn" style={{ marginTop: 10 }} onClick={() => openPage('explore')}>Explore places to eat on Wanda →</button>
      </>
    )
  } else if (svc.kind === 'showroom') {
    const choose = (id) => {
      const r = buyRide(id)
      if (!r.ok) { toast(r.short ? `You need ${r.short} more coins` : 'Not available', 'info'); return }
      toast(`Your ${RIDES[id].name} is ready!`, 'success')
      refresh()
    }
    body = (
      <>
        <div className="ww-rides">
          {Object.entries(RIDES).map(([id, r]) => {
            const owned = st.owned.includes(id), current = st.ride === id
            return (
              <div key={id} className={`ww-ride ${current ? 'ww-ride--current' : ''}`}>
                <b>{r.name}</b>
                <small>{r.blurb}</small>
                <div className="ww-ride-stats"><span>Top {Math.round(r.top * 3.6)} km/h</span><span>Toughness {Math.round(100 / r.toughness)}</span></div>
                <button className={`ww-btn ww-chip ${current ? '' : 'ww-btn--primary'}`} disabled={current} onClick={() => choose(id)}>
                  {current ? 'Driving' : owned ? 'Switch' : r.price ? <>Buy <Coins n={r.price} /></> : 'Free'}
                </button>
              </div>
            )
          })}
        </div>
        <WandaPicks kind="showroom" title="Real dealers on Wanda" />
      </>
    )
  }
  return (
    <div className="ww-modal" onPointerDown={(e) => e.stopPropagation()}>
      <div className="ww-card">
        <div className="ww-card-head">
          <div>
            <div className="ww-eyebrow">{svc.kind === 'mechanic' ? 'Mechanic workshop' : svc.kind === 'showroom' ? 'Car showroom' : 'Cooling off'}</div>
            <h2 className="ww-head">{svc.name}</h2>
          </div>
          <button className="ww-btn ww-btn--icon" onClick={close} aria-label="Close"><DismissRegular /></button>
        </div>
        {body}
        <div className="ww-card-foot"><span /><button className="ww-btn ww-btn--primary" onClick={close}>Back on the road</button></div>
      </div>
    </div>
  )
}
