import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { PersonWalkingRegular, EyeRegular, TargetRegular, BuildingRegular, AirplaneTakeOffRegular, ArrowLeftRegular, ImageMultipleRegular, AddRegular } from '@fluentui/react-icons'
import { openTopUp } from '../../lib/topup.js'
import { CoinIcon } from '../../components/Coins.jsx'
import WandaLogo from '../../components/WandaLogo.jsx'
import { cardCount, POSTCARDS } from '../game/album.js'
import { useWorld, worldStore } from '../store.js'
import { useEngine } from './engineContext.js'

const TIPS = [
  'Hop into a yellow danfo with F — and yes, H honks.',
  'Glowing beacons are quiz stations. Each pays coins once a day.',
  'Street Detective drops you on a real Lagos street. Read the signs… well, the roads.',
  'Every building comes from OpenStreetMap — this is the real city layout.',
  'Press G to launch a drone and see the lagoon from above.',
]

export function Loading() {
  const progress = useWorld((s) => s.loadProgress)
  const label = useWorld((s) => s.loadLabel)
  const [tip, setTip] = useState(0)
  useEffect(() => { const t = setInterval(() => setTip((i) => (i + 1) % TIPS.length), 3500); return () => clearInterval(t) }, [])
  return (
    <div className="ww-loading">
      <div className="ww-loading-card">
        <WandaLogo size={112} loop label="Wanda World" className="ww-loading-logo" />
        <div className="ww-loading-world">World</div>
        <p className="ww-sub">Real Lagos, in 3D. Explore it, quiz it, earn Wanda Coins.</p>
        <div className="ww-progress" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <div className="ww-loading-label">{label} {Math.round(progress * 100)}%</div>
        <div className="ww-tip">{TIPS[tip]}</div>
      </div>
    </div>
  )
}

const MODES = [
  { id: 'explore', name: 'Explore Lagos', desc: 'Walk, drive a danfo or fly a drone through real Lagos. Find quiz stations and pick up coins on the streets.', tag: 'Free roam', icon: <PersonWalkingRegular />, color: '#e0a526' },
  { id: 'detective', name: 'Street Detective', desc: 'You\'re dropped on a real street. Look around, then pin where you are on the map.', tag: '5 rounds', icon: <EyeRegular />, color: '#e0475b' },
  { id: 'pindrop', name: 'Pin Drop 3D', desc: 'Find landmarks, markets and jetties on the 3D map — no labels to help you.', tag: '5 rounds', icon: <TargetRegular />, color: '#14a3a6' },
  { id: 'hunter', name: 'Building Hunter', desc: 'The camera circles a landmark. Name it before time runs out.', tag: '6 rounds', icon: <BuildingRegular />, color: '#3a6df0' },
  { id: 'flyover', name: 'Flying Car', desc: 'Take off from a Lagos street, clear the towers and masts, land on the pad and step out. Watch your battery, fuel and damage.', tag: '3 flights', icon: <AirplaneTakeOffRegular />, color: '#e07b2e' },
]

const TIMES = [['Morning', 9], ['Afternoon', 16.5], ['Sunset', 17.6], ['Night', 20.5]]
const QUALITIES = [['Low', 'low'], ['Medium', 'medium'], ['High', 'high']]

export function Menu({ onStart }) {
  const engine = useEngine()
  const navigate = useNavigate()
  const quality = useWorld((s) => s.quality)
  const time = useWorld((s) => s.timeOfDay)
  const balance = useWorld((s) => s.balance)

  const setTime = (h) => { engine.setTimeOfDay(h); worldStore.set({ timeOfDay: h }) }
  const setQuality = (q) => {
    engine.setQuality(q)
    worldStore.set({ quality: q })
    try { localStorage.setItem('wanda_world_quality', q) } catch { /* ignore */ }
  }

  return (
    <div className="ww-menu">
      <div className="ww-menu-top">
        <button className="ww-btn" onClick={() => navigate('/play')}><ArrowLeftRegular /> Back to Wanda</button>
        <div className="ww-menu-top-r">
          <button className="ww-btn" onClick={() => worldStore.set({ overlay: 'album' })}><ImageMultipleRegular /> Album {cardCount()}/{POSTCARDS.length}</button>
          <button className="ww-panel ww-balance" title="Get coins" onClick={() => openTopUp('coins')}><CoinIcon /> <b>{balance.toLocaleString('en-NG')}</b><AddRegular className="ww-balance-add" /></button>
        </div>
      </div>
      <div className="ww-menu-title">
        <h1 className="ww-head ww-menu-brand"><WandaLogo size={40} wordmark={false} animate={false} label="" /> Wanda World</h1>
        <p>Lagos Island, Ikoyi, Victoria Island, Lekki and the mainland shore — 170,000 real buildings, the real roads, the lagoon and its bridges.</p>
      </div>
      <div className="ww-modes">
        {MODES.map((m) => (
          <button key={m.id} className="ww-mode" onClick={() => onStart(m.id)}>
            <div className="ww-mode-icon" style={{ background: m.color }}>{m.icon}</div>
            <h3 className="ww-head">{m.name}</h3>
            <p>{m.desc}</p>
            <div className="ww-mode-tag">{m.tag}</div>
          </button>
        ))}
      </div>
      <div className="ww-panel ww-settings">
        <div className="ww-settings-group">
          <span className="ww-settings-label">Time</span>
          {TIMES.map(([label, h]) => (
            <button key={label} className={`ww-btn ww-chip ${time === h ? 'ww-btn--active' : ''}`} onClick={() => setTime(h)}>{label}</button>
          ))}
        </div>
        <div className="ww-settings-group">
          <span className="ww-settings-label">Graphics</span>
          {QUALITIES.map(([label, q]) => (
            <button key={q} className={`ww-btn ww-chip ${quality === q ? 'ww-btn--active' : ''}`} onClick={() => setQuality(q)}>{label}</button>
          ))}
        </div>
      </div>
    </div>
  )
}

export function Toast() {
  const t = useWorld((s) => s.toast)
  if (!t) return null
  return <div key={t.id} className={`ww-panel ww-toast ww-toast--${t.tone}`}>{t.text}</div>
}
