import { useEffect, useState } from 'react'
import { DismissRegular, MusicNote2Regular, Speaker2Regular, PhoneVibrateRegular, CubeRegular, ArrowResetRegular } from '@fluentui/react-icons'
import { isSoundEnabled, toggleSound, isVibrationEnabled, toggleVibration, getSoundVolume, setSoundVolume, playButtonTap, vibrateTap } from '../../engine/audio.js'
import { isMusicEnabled, toggleMusic, getMusicVolume, setMusicVolume, GENRES, getMusicGenre, previewGenre } from '../../engine/music.js'
import { toast } from '../../lib/share.js'

const LEVEL_KEYS = ['wanda_trivia_level', 'wanda_postcards_level', 'wanda_pinpoint_level', 'wanda_mapquiz_level']
const USED_KEYS = ['wanda_trivia_used', 'wanda_postcards_used', 'wanda_pinpoint_used']
const QUALITIES = [['low', 'Light'], ['medium', 'Balanced'], ['high', 'Sharp']]

function Toggle({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`gs-switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)}>
      <i aria-hidden="true" />
    </button>
  )
}

/**
 * Game settings: music, sound effects, vibration, Wanda World graphics, and starting levels over.
 * Saved on this device; every game reads them.
 */
export default function GameSettings({ open, onClose }) {
  const [music, setMusic] = useState(isMusicEnabled)
  const [sound, setSound] = useState(isSoundEnabled)
  const [buzz, setBuzz] = useState(isVibrationEnabled)
  const [musicVol, setMusicVol] = useState(getMusicVolume)
  const [genre, setGenre] = useState(getMusicGenre)
  const [soundVol, setSoundVol] = useState(getSoundVolume)
  const [quality, setQuality] = useState(() => { try { return localStorage.getItem('wanda_world_quality') || 'auto' } catch { return 'auto' } })

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null

  const pickQuality = (q) => {
    setQuality(q)
    try { localStorage.setItem('wanda_world_quality', q) } catch { /* storage blocked */ }
  }
  const resetLevels = () => {
    if (!window.confirm('Start GeoQuiz, PostCards, Pin Drop and Trivia from level 1? Your XP and coins stay.')) return
    try { [...LEVEL_KEYS, ...USED_KEYS].forEach((k) => localStorage.removeItem(k)) } catch { /* storage blocked */ }
    toast('Levels reset. Your XP and coins are unchanged.')
  }

  return (
    <div className="gs-dim" role="dialog" aria-modal="true" aria-label="Game settings" onClick={onClose}>
      <div className="gs-panel" onClick={(e) => e.stopPropagation()}>
        <header className="gs-head">
          <h2>Game settings</h2>
          <button type="button" className="gk-icon" aria-label="Close settings" onClick={onClose}><DismissRegular /></button>
        </header>

        <section className="gs-group">
          <div className="gs-row">
            <span className="gs-ico"><MusicNote2Regular /></span>
            <span className="gs-text"><b>Music</b><small>Background music in games. Tap a style to hear it.</small></span>
            <Toggle label="Music" on={music} onChange={() => setMusic(toggleMusic())} />
          </div>
          <input className="gs-range" type="range" min="0" max="100" step="5" value={musicVol} disabled={!music} aria-label="Music volume"
            onChange={(e) => { const v = Number(e.target.value); setMusicVol(v); setMusicVolume(v) }} />
          <div className="gs-seg gs-genres" role="radiogroup" aria-label="Music style">
            {GENRES.map(([id, label]) => (
              <button key={id} type="button" role="radio" aria-checked={genre === id} className={genre === id ? 'on' : ''} disabled={!music}
                onClick={() => { setGenre(id); previewGenre(id) }}>{label}</button>
            ))}
          </div>
          <div className="gs-row">
            <span className="gs-ico"><Speaker2Regular /></span>
            <span className="gs-text"><b>Sound effects</b><small>Right, wrong, timers and rewards</small></span>
            <Toggle label="Sound effects" on={sound} onChange={() => { const v = toggleSound(); setSound(v); if (v) playButtonTap() }} />
          </div>
          <input className="gs-range" type="range" min="0" max="100" step="5" value={soundVol} disabled={!sound} aria-label="Sound effects volume"
            onChange={(e) => { const v = Number(e.target.value); setSoundVol(v); setSoundVolume(v) }}
            onPointerUp={() => playButtonTap()} />
          <div className="gs-row">
            <span className="gs-ico"><PhoneVibrateRegular /></span>
            <span className="gs-text"><b>Vibration</b><small>Buzz on answers and rewards (phones)</small></span>
            <Toggle label="Vibration" on={buzz} onChange={() => { const v = toggleVibration(); setBuzz(v); if (v) vibrateTap() }} />
          </div>
        </section>

        <section className="gs-group">
          <div className="gs-row">
            <span className="gs-ico"><CubeRegular /></span>
            <span className="gs-text"><b>Wanda World graphics</b><small>Light runs smoother on older phones</small></span>
          </div>
          <div className="gs-seg" role="radiogroup" aria-label="Wanda World graphics">
            {[['auto', 'Auto'], ...QUALITIES].map(([q, label]) => (
              <button key={q} type="button" role="radio" aria-checked={quality === q} className={quality === q ? 'on' : ''}
                onClick={() => (q === 'auto' ? (() => { setQuality('auto'); try { localStorage.removeItem('wanda_world_quality') } catch { /* blocked */ } })() : pickQuality(q))}>{label}</button>
            ))}
          </div>
        </section>

        <section className="gs-group">
          <button type="button" className="gs-reset" onClick={resetLevels}><ArrowResetRegular /> Start game levels over</button>
        </section>
      </div>
    </div>
  )
}
