// Wanda Background Music Engine, Web Audio API procedural looping music
// Generates ambient game music using oscillators (no external files needed)

const AudioCtx = window.AudioContext || window.webkitAudioContext
let musicCtx = null
let musicNodes = []
let musicInterval = null
let isMusicPlaying = false

function getMusicCtx() {
  if (!musicCtx) musicCtx = new AudioCtx()
  if (musicCtx.state === 'suspended') musicCtx.resume()
  return musicCtx
}

// ── Settings ──
export function isMusicEnabled() {
  return localStorage.getItem('wanda_music') !== 'off'
}
export function toggleMusic() {
  const wasOn = isMusicEnabled()
  localStorage.setItem('wanda_music', wasOn ? 'off' : 'on')
  if (wasOn) {
    stopMusic()
  }
  return !wasOn
}

/** Music volume 0 to 100 (Play → Settings). */
export function getMusicVolume() {
  const v = parseInt(localStorage.getItem('wanda_music_volume') || '70', 10)
  return Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 70
}
export function setMusicVolume(v) {
  try { localStorage.setItem('wanda_music_volume', String(Math.round(v))) } catch { /* storage blocked */ }
}
const mv = (vol) => vol * (getMusicVolume() / 70) // 70 is the level the styles were tuned at

// ── Music Styles ──
// Each style defines a chord progression, tempo, and tone color

const MUSIC_STYLES = {
  // Calm ambient: for puzzles, crosswords
  ambient: {
    chords: [
      [261.6, 329.6, 392.0],  // C major
      [220.0, 277.2, 329.6],  // A minor
      [349.2, 440.0, 523.3],  // F major
      [293.7, 370.0, 440.0],  // D minor
      [261.6, 329.6, 392.0],  // C major
      [246.9, 311.1, 370.0],  // B dim approx
      [293.7, 349.2, 440.0],  // Dm
      [329.6, 392.0, 493.9],  // Em
    ],
    tempo: 3000,  // ms per chord
    waveform: 'sine',
    volume: 0.04,
    padVolume: 0.02,
  },
  // Upbeat tropical: for trivia, postcards, flagstack
  tropical: {
    chords: [
      [349.2, 440.0, 523.3],  // F major
      [392.0, 493.9, 587.3],  // G major
      [329.6, 415.3, 493.9],  // E minor
      [440.0, 523.3, 659.3],  // A minor
      [349.2, 440.0, 523.3],  // F major
      [392.0, 493.9, 587.3],  // G major
      [261.6, 329.6, 392.0],  // C major
      [293.7, 370.0, 440.0],  // D minor
    ],
    tempo: 2200,
    waveform: 'triangle',
    volume: 0.035,
    padVolume: 0.018,
  },
  // Adventurous: for pinpoint, word game
  adventure: {
    chords: [
      [293.7, 370.0, 440.0],  // D minor
      [349.2, 440.0, 523.3],  // F major
      [261.6, 329.6, 392.0],  // C major
      [392.0, 493.9, 587.3],  // G major
      [329.6, 392.0, 493.9],  // E minor
      [440.0, 523.3, 659.3],  // A minor
      [349.2, 440.0, 523.3],  // F major
      [392.0, 493.9, 587.3],  // G major
    ],
    tempo: 2500,
    waveform: 'sine',
    volume: 0.04,
    padVolume: 0.02,
  },
  // Arcade: for flagstack fast levels
  arcade: {
    chords: [
      [329.6, 415.3, 493.9],  // E minor
      [349.2, 440.0, 523.3],  // F major
      [392.0, 493.9, 587.3],  // G major
      [440.0, 523.3, 659.3],  // A minor
      [493.9, 622.3, 740.0],  // B minor
      [440.0, 523.3, 659.3],  // A minor
      [392.0, 493.9, 587.3],  // G major
      [349.2, 440.0, 523.3],  // F major
    ],
    tempo: 1800,
    waveform: 'square',
    volume: 0.02,
    padVolume: 0.01,
  },
}

// Map game types to music styles
const GAME_MUSIC_MAP = {
  wordgame: 'adventure',
  trivia: 'tropical',
  postcards: 'tropical',
  pinpoint: 'adventure',
  crossword: 'ambient',
  puzzle: 'ambient',
  flagstack: 'arcade',
  default: 'ambient',
}

let currentChordIdx = 0
let currentStyle = null

function playPadChord(c, freqs, vol, waveform, duration) {
  vol = mv(vol)
  if (vol <= 0) return
  freqs.forEach(freq => {
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = waveform
    osc.frequency.value = freq
    // Soft attack, sustain, soft release
    const now = c.currentTime
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(vol, now + 0.3)
    gain.gain.setValueAtTime(vol, now + duration - 0.5)
    gain.gain.linearRampToValueAtTime(0, now + duration)
    osc.connect(gain)
    gain.connect(c.destination)
    osc.start(now)
    osc.stop(now + duration)
    musicNodes.push({ osc, gain })
  })
}

function playMelodyNote(c, freq, vol, waveform, delay) {
  vol = mv(vol)
  if (vol <= 0) return
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = waveform
  osc.frequency.value = freq
  const now = c.currentTime + delay
  gain.gain.setValueAtTime(0, now)
  gain.gain.linearRampToValueAtTime(vol * 0.6, now + 0.05)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8)
  osc.connect(gain)
  gain.connect(c.destination)
  osc.start(now)
  osc.stop(now + 0.9)
  musicNodes.push({ osc, gain })
}

function stepChord() {
  if (!isMusicPlaying || !currentStyle || !isMusicEnabled()) {
    stopMusic()
    return
  }
  try {
    const c = getMusicCtx()
    const style = currentStyle
    const chord = style.chords[currentChordIdx % style.chords.length]
    const duration = style.tempo / 1000

    // Play pad (sustained chord)
    playPadChord(c, chord, style.padVolume, style.waveform, duration)

    // Play a simple melody note from the chord (root or 5th, randomized)
    const melodyFreq = chord[Math.floor(Math.random() * chord.length)] * 2 // octave up
    const melodyDelay = Math.random() * 0.3
    playMelodyNote(c, melodyFreq, style.volume, 'sine', melodyDelay)

    // Occasional passing tone
    if (Math.random() > 0.6) {
      const passingFreq = chord[1] * 2
      playMelodyNote(c, passingFreq, style.volume * 0.5, 'sine', duration * 0.5)
    }

    currentChordIdx++
  } catch (e) {
    console.warn('Music step error:', e.message)
  }
}

// ── Public API ──

/**
 * Start background music for a game type.
 * @param {string} gameType - e.g. 'trivia', 'wordgame', 'flagstack'
 */
export function startMusic(gameType = 'default') {
  if (!isMusicEnabled()) return
  if (isMusicPlaying) stopMusic()

  const styleName = GAME_MUSIC_MAP[gameType] || GAME_MUSIC_MAP.default
  currentStyle = MUSIC_STYLES[styleName]
  currentChordIdx = 0
  isMusicPlaying = true

  // Play first chord immediately
  stepChord()
  // Then loop
  musicInterval = setInterval(stepChord, currentStyle.tempo)
}

/**
 * Stop all background music.
 */
export function stopMusic() {
  isMusicPlaying = false
  if (musicInterval) {
    clearInterval(musicInterval)
    musicInterval = null
  }
  // Fade out existing nodes
  musicNodes.forEach(({ osc, gain }) => {
    try {
      const now = getMusicCtx().currentTime
      gain.gain.linearRampToValueAtTime(0, now + 0.3)
      osc.stop(now + 0.4)
    } catch { /* already stopped */ }
  })
  musicNodes = []
  currentStyle = null
}

