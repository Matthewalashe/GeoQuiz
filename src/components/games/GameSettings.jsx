import { useEffect, useRef, useState } from 'react'
import { DismissRegular, MusicNote2Regular, Speaker2Regular, PhoneVibrateRegular, CubeRegular, ArrowResetRegular } from '@fluentui/react-icons'
import { isSoundEnabled, toggleSound, isVibrationEnabled, toggleVibration, getSoundVolume, setSoundVolume, playButtonTap, vibrateTap } from '../../engine/audio.js'
import { isMusicEnabled, toggleMusic, getMusicVolume, setMusicVolume, GENRES, getMusicGenre, previewGenre } from '../../engine/music.js'
import { toast } from '../../lib/share.js'
import './gameSettings.css'

const LEVEL_KEYS = ['wanda_trivia_level', 'wanda_postcards_level', 'wanda_pinpoint_level', 'wanda_mapquiz_level']
const USED_KEYS = ['wanda_trivia_used', 'wanda_postcards_used', 'wanda_pinpoint_used']
const QUALITIES = [['auto', 'Auto'], ['low', 'Light'], ['medium', 'Balanced'], ['high', 'Sharp']]
const QUALITY_HINT = { auto: 'Wanda picks what your device can handle', low: 'Smoothest on older phones', medium: 'A good mix of looks and speed', high: 'Sharpest picture, for newer phones and computers' }
const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator

function Toggle({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`gs-switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)}>
      <i aria-hidden="true" />
    </button>
  )
}

/** A volume slider that shows its level. */
function Volume({ label, value, onChange, onDone }) {
  return (
    <label className="gs-vol">
      <span>Volume</span>
      <input type="range" min="0" max="100" step="5" value={value} aria-label={label} style={{ '--v': `${value}%` }}
        onChange={(e) => onChange(Number(e.target.value))} onPointerUp={onDone} onKeyUp={onDone} />
      <output>{value}%</output>
    </label>
  )
}

/**
 * Game settings: music, sound effects, vibration, Wanda World graphics, and starting levels over.
 * Saved on this device; every game reads them. A sheet on phones, a dialog on computers.
 */
export default function GameSettings({ open, onClose }) {
  const [music, setMusic] = useState(isMusicEnabled)
  const [sound, setSound] = useState(isSoundEnabled)
  const [buzz, setBuzz] = useState(isVibrationEnabled)
  const [musicVol, setMusicVol] = useState(getMusicVolume)
  const [genre, setGenre] = useState(getMusicGenre)
  const [soundVol, setSoundVol] = useState(getSoundVolume)
  const [quality, setQuality] = useState(() => { try { return localStorage.getItem('wanda_world_quality') || 'auto' } catch { return 'auto' } })
  const [confirmReset, setConfirmReset] = useState(false)
  const panel = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = before }
  }, [open, onClose])
  if (!open) return null

  const pickQuality = (q) => {
    setQuality(q)
    try { if (q === 'auto') localStorage.removeItem('wanda_world_quality'); else localStorage.setItem('wanda_world_quality', q) } catch { /* storage blocked */ }
  }
  const resetLevels = () => {
    try { [...LEVEL_KEYS, ...USED_KEYS].forEach((k) => localStorage.removeItem(k)) } catch { /* storage blocked */ }
    setConfirmReset(false)
    toast('Levels reset. Your XP and coins are unchanged.')
  }

  return (
    <div className="gs-dim" onClick={onClose}>
      <div className="gs-panel" role="dialog" aria-modal="true" aria-labelledby="gs-title" tabIndex={-1} ref={panel} onClick={(e) => e.stopPropagation()}>
        <span className="gs-grab" aria-hidden="true" />
        <header className="gs-head">
          <h2 id="gs-title">Game settings</h2>
          <button type="button" className="gs-close" aria-label="Close settings" onClick={onClose}><DismissRegular /></button>
        </header>

        <h3 className="gs-label">Sound</h3>
        <div className="gs-card">
          <div className="gs-item">
            <div className="gs-row">
              <span className="gs-ico" aria-hidden="true"><MusicNote2Regular /></span>
              <span className="gs-text"><b>Music</b><small>Background music while you play</small></span>
              <Toggle label="Music" on={music} onChange={() => setMusic(toggleMusic())} />
            </div>
            {music && (
              <div className="gs-more">
                <Volume label="Music volume" value={musicVol} onChange={(v) => { setMusicVol(v); setMusicVolume(v) }} />
                <div className="gs-sub">Style <small>tap one to hear it</small></div>
                <div className="gs-chips" role="radiogroup" aria-label="Music style">
                  {GENRES.map(([id, label]) => (
                    <button key={id} type="button" role="radio" aria-checked={genre === id} className={genre === id ? 'on' : ''}
                      onClick={() => { setGenre(id); previewGenre(id) }}>{label}</button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="gs-item">
            <div className="gs-row">
              <span className="gs-ico" aria-hidden="true"><Speaker2Regular /></span>
              <span className="gs-text"><b>Sound effects</b><small>Right, wrong, timers and rewards</small></span>
              <Toggle label="Sound effects" on={sound} onChange={() => { const v = toggleSound(); setSound(v); if (v) playButtonTap() }} />
            </div>
            {sound && (
              <div className="gs-more">
                <Volume label="Sound effects volume" value={soundVol} onChange={(v) => { setSoundVol(v); setSoundVolume(v) }} onDone={() => playButtonTap()} />
              </div>
            )}
          </div>

          {canVibrate && (
            <div className="gs-item">
              <div className="gs-row">
                <span className="gs-ico" aria-hidden="true"><PhoneVibrateRegular /></span>
                <span className="gs-text"><b>Vibration</b><small>A buzz on answers and rewards</small></span>
                <Toggle label="Vibration" on={buzz} onChange={() => { const v = toggleVibration(); setBuzz(v); if (v) vibrateTap() }} />
              </div>
            </div>
          )}
        </div>

        <h3 className="gs-label">Wanda World</h3>
        <div className="gs-card">
          <div className="gs-item">
            <div className="gs-row">
              <span className="gs-ico" aria-hidden="true"><CubeRegular /></span>
              <span className="gs-text"><b>Graphics</b><small>{QUALITY_HINT[quality] || QUALITY_HINT.auto}</small></span>
            </div>
            <div className="gs-seg" role="radiogroup" aria-label="Wanda World graphics">
              {QUALITIES.map(([q, label]) => (
                <button key={q} type="button" role="radio" aria-checked={quality === q} className={quality === q ? 'on' : ''} onClick={() => pickQuality(q)}>{label}</button>
              ))}
            </div>
          </div>
        </div>

        <h3 className="gs-label">Progress</h3>
        <div className="gs-card">
          {confirmReset ? (
            <div className="gs-item gs-confirm" role="alertdialog" aria-label="Start game levels over?">
              <b>Start every game from level 1?</b>
              <small>GeoQuiz, PostCards, Pin Drop and Trivia go back to the start. Your XP and Wanda Coins stay.</small>
              <div className="gs-confirm-btns">
                <button type="button" className="gs-btn" onClick={() => setConfirmReset(false)}>Cancel</button>
                <button type="button" className="gs-btn gs-btn--strong" onClick={resetLevels}>Start over</button>
              </div>
            </div>
          ) : (
            <button type="button" className="gs-item gs-action" onClick={() => setConfirmReset(true)}>
              <span className="gs-ico" aria-hidden="true"><ArrowResetRegular /></span>
              <span className="gs-text"><b>Start game levels over</b><small>Your XP and coins stay</small></span>
            </button>
          )}
        </div>

        <p className="gs-foot">Saved on this device</p>
      </div>
    </div>
  )
}
