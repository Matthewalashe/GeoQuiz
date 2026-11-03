// Wanda game music: a small Web Audio beat machine playing Nigerian and West African styles.
// Everything is synthesised (no audio files): drums, shaker, bells, talking drum, bass, chords
// and a melody, sequenced on a 16-step grid with a look-ahead scheduler for steady timing.

import { getAudioContext, holdPlaybackChannel, setAudioSession } from './device.js'

let ctx = null
let master = null
let noise = null
let timer = null
let playing = false
let step = 0
let bar = 0
let nextTime = 0
let genre = null

// the shared context (woken by every tap, see device.js)
function audio() {
  ctx = getAudioContext()
  if (!ctx) throw new Error('Web Audio is not available')
  return ctx
}

// ── Settings ──
export function isMusicEnabled() {
  return localStorage.getItem('wanda_music') !== 'off'
}
export function toggleMusic() {
  const wasOn = isMusicEnabled()
  localStorage.setItem('wanda_music', wasOn ? 'off' : 'on')
  if (wasOn) stopMusic()
  return !wasOn
}

/** Music volume 0 to 100 (game settings). */
export function getMusicVolume() {
  const v = parseInt(localStorage.getItem('wanda_music_volume') || '70', 10)
  return Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 70
}
export function setMusicVolume(v) {
  try { localStorage.setItem('wanda_music_volume', String(Math.round(v))) } catch { /* storage blocked */ }
  if (master) master.gain.value = level()
}
const level = () => 0.32 * (getMusicVolume() / 100)

export const GENRES = [
  ['afrobeats', 'Afrobeats'], ['juju', 'Juju'], ['fuji', 'Fuji'], ['apala', 'Apala'], ['highlife', 'Highlife'], ['reggae', 'Reggae'],
]
export function getMusicGenre() {
  const g = localStorage.getItem('wanda_music_genre')
  return GENRES.some(([id]) => id === g) ? g : 'afrobeats'
}
/** Change style; if music is playing it switches straight away. */
export function setMusicGenre(id) {
  try { localStorage.setItem('wanda_music_genre', id) } catch { /* storage blocked */ }
  if (playing) { stopMusic(); startMusic() }
}

// ── Notes ──
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12)
// chord = root note (MIDI) + quality; each style lists four bars
const MAJ = [0, 4, 7], MIN = [0, 3, 7]

/**
 * A style: tempo, a 16-step pattern per instrument ('x' hit, 'o' soft hit, '.' rest),
 * chords for four bars, a bass rhythm (steps: chord-tone index) and a pentatonic melody.
 */
const STYLES = {
  afrobeats: {
    bpm: 104, swing: 0.08,
    kick: 'x.....x.x.....x.', snare: '....x.......x...', rim: '...x..x...x....x', shaker: 'oxoxoxoxoxoxoxox',
    bell: '................', talk: '..........x..x..',
    chords: [[57, MIN], [53, MAJ], [48, MAJ], [55, MAJ]], stab: '..x...x...x..x..', stabWave: 'triangle',
    bass: { 0: 0, 3: 0, 6: 2, 8: 1, 11: 0, 14: 2 }, lead: [69, 72, 74, 76, 79, 81], leadWave: 'sine', leadEvery: 2,
  },
  juju: {
    bpm: 112, swing: 0.05,
    kick: 'x.......x.......', snare: '........o.......', rim: '..x...x...x...x.', shaker: 'o.o.o.o.o.o.o.o.',
    bell: 'x.x.xx.x.x.xx.x.', talk: 'x..x..x...x.x..x',
    chords: [[48, MAJ], [53, MAJ], [55, MAJ], [48, MAJ]], arp: 'x.x.x.x.x.x.x.x.', stabWave: 'triangle',
    bass: { 0: 0, 4: 2, 8: 0, 12: 1 }, lead: [72, 74, 76, 79, 81, 84], leadWave: 'triangle', leadEvery: 2,
  },
  fuji: {
    bpm: 122, swing: 0.04,
    kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', rim: 'x.x.x.x.x.x.x.x.', shaker: 'xxxxxxxxxxxxxxxx',
    bell: 'x..x..x...x..x..', talk: 'x.x..xx.x.x..xx.',
    chords: [[50, MIN], [50, MIN], [48, MAJ], [50, MIN]], stab: '................', stabWave: 'square',
    bass: { 0: 0, 6: 0, 10: 2 }, lead: [62, 65, 67, 69, 72, 74], leadWave: 'triangle', leadEvery: 1,
  },
  apala: {
    bpm: 96, swing: 0.1,
    kick: 'x.......x.......', snare: '................', rim: '..x...x...x...x.', shaker: 'o.o.o.o.o.o.o.o.',
    bell: 'x...x..x.x..x...', talk: 'x..x.x..x..x.x..',
    chords: [[50, MIN], [48, MAJ], [50, MIN], [45, MIN]], stab: '................', stabWave: 'triangle',
    bass: { 0: 0, 3: 2, 6: 1, 8: 0, 11: 2, 14: 1 }, bassWave: 'triangle', lead: [62, 65, 67, 69, 72], leadWave: 'sine', leadEvery: 2,
  },
  highlife: {
    bpm: 126, swing: 0.03,
    kick: 'x.......x.......', snare: '....o.......o...', rim: '................', shaker: 'oxoxoxoxoxoxoxox',
    bell: 'x.x.xx.x.xx.x.x.', talk: '................',
    chords: [[48, MAJ], [53, MAJ], [48, MAJ], [55, MAJ]], arp: 'xxxxxxxxxxxxxxxx', horn: 'x.....x.........', stabWave: 'triangle',
    bass: { 0: 0, 4: 1, 6: 2, 8: 0, 12: 1, 14: 2 }, lead: [72, 74, 76, 79, 81, 84], leadWave: 'triangle', leadEvery: 2,
  },
  reggae: {
    bpm: 76, swing: 0.02,
    kick: '........x.......', snare: '........x.......', rim: '..............x.', shaker: '..o...o...o...o.',
    bell: '................', talk: '................',
    chords: [[57, MIN], [50, MIN], [57, MIN], [52, MIN]], stab: '..x...x...x...x.', skank: true, stabWave: 'square',
    bass: { 0: 0, 3: 0, 6: 2, 9: 1, 12: 0 }, lead: [69, 72, 74, 76, 79], leadWave: 'sine', leadEvery: 4,
  },
}

// ── Instruments ──
function noiseBuffer(c) {
  if (noise) return noise
  noise = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return noise
}
function env(c, t, peak, decay, attack = 0.004) {
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
  g.connect(master)
  return g
}
function tone(c, t, freq, { wave = 'sine', peak = 0.3, decay = 0.25, glideTo = null, glide = 0.12 } = {}) {
  const o = c.createOscillator()
  o.type = wave
  o.frequency.setValueAtTime(freq, t)
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + glide)
  o.connect(env(c, t, peak, decay))
  o.start(t); o.stop(t + decay + 0.05)
}
function hiss(c, t, { peak = 0.2, decay = 0.06, type = 'highpass', freq = 7000 } = {}) {
  const s = c.createBufferSource()
  s.buffer = noiseBuffer(c)
  const f = c.createBiquadFilter()
  f.type = type; f.frequency.value = freq
  s.connect(f); f.connect(env(c, t, peak, decay))
  s.start(t); s.stop(t + decay + 0.05)
}
const kick = (c, t, v) => tone(c, t, 150, { peak: 0.9 * v, decay: 0.32, glideTo: 42, glide: 0.18 })
const snare = (c, t, v) => { hiss(c, t, { peak: 0.45 * v, decay: 0.14, type: 'bandpass', freq: 1800 }); tone(c, t, 210, { peak: 0.2 * v, decay: 0.08 }) }
const rim = (c, t, v) => tone(c, t, 1700, { wave: 'square', peak: 0.08 * v, decay: 0.03 })
const shaker = (c, t, v) => hiss(c, t, { peak: 0.12 * v, decay: 0.045 })
const bell = (c, t, v, hi) => { tone(c, t, hi ? 1320 : 990, { peak: 0.12 * v, decay: 0.16 }); tone(c, t, hi ? 1980 : 1485, { peak: 0.05 * v, decay: 0.1 }) }
// talking drum: a low tone that bends in pitch like speech
const talk = (c, t, v, up) => tone(c, t, up ? 150 : 230, { wave: 'triangle', peak: 0.5 * v, decay: 0.24, glideTo: up ? 230 : 140, glide: 0.16 })
const chordFreqs = ([root, q], oct = 0) => q.map((i) => hz(root + i + 12 * oct))

// ── Sequencer ──
const hit = (pattern, s) => pattern?.[s] === 'x' ? 1 : pattern?.[s] === 'o' ? 0.55 : 0

function playStep(c, s, t, st) {
  const chord = st.chords[bar % st.chords.length]
  const v = (pat) => hit(pat, s)
  if (v(st.kick)) kick(c, t, v(st.kick))
  if (v(st.snare)) snare(c, t, v(st.snare))
  if (v(st.rim)) rim(c, t, v(st.rim))
  if (v(st.shaker)) shaker(c, t, v(st.shaker))
  if (v(st.bell)) bell(c, t, v(st.bell), s % 4 === 0)
  if (v(st.talk)) talk(c, t, v(st.talk), (s + bar) % 3 === 0)
  // bass on the chord's tones
  if (st.bass[s] !== undefined) tone(c, t, hz(chord[0] - 12 + chord[1][st.bass[s]]), { wave: st.bassWave || 'sine', peak: 0.42, decay: 0.28 })
  // chords: stabs, arpeggios or a reggae skank
  if (v(st.stab)) chordFreqs(chord, 1).forEach((f) => tone(c, t, f, { wave: st.stabWave, peak: st.skank ? 0.05 : 0.07, decay: st.skank ? 0.09 : 0.2 }))
  if (v(st.arp)) tone(c, t, chordFreqs(chord, 1)[s % 3] * (s % 6 > 2 ? 2 : 1), { wave: 'triangle', peak: 0.07, decay: 0.18 })
  if (v(st.horn)) chordFreqs(chord, 1).forEach((f) => tone(c, t, f, { wave: 'sawtooth', peak: 0.025, decay: 0.35 }))
  // a short pentatonic melody, different every bar
  if (s % (4 * st.leadEvery) === 0 && Math.random() > 0.25) {
    const n = st.lead[(bar * 3 + s / 2 + Math.floor(Math.random() * 3)) % st.lead.length]
    tone(c, t, hz(n), { wave: st.leadWave, peak: 0.1, decay: 0.35 })
  }
}

function schedule() {
  const c = audio()
  const st = STYLES[genre]
  const sixteenth = 60 / st.bpm / 4
  while (nextTime < c.currentTime + 0.12) {
    const swing = step % 2 ? sixteenth * st.swing : 0
    playStep(c, step, nextTime + swing, st)
    nextTime += sixteenth
    step = (step + 1) % 16
    if (step === 0) bar++
  }
}

// ── Public API ──

/** Start the background music in the player's chosen style. `gameType` is kept for callers. */
export function startMusic(gameType = 'default') { // eslint-disable-line no-unused-vars
  if (!isMusicEnabled()) return
  if (playing) stopMusic()
  try {
    const c = audio()
    master = c.createGain()
    master.gain.value = level()
    master.connect(c.destination)
    genre = getMusicGenre()
    step = 0; bar = 0; nextTime = c.currentTime + 0.05
    playing = true
    setAudioSession('playback')
    holdPlaybackChannel(true)
    schedule()
    timer = setInterval(schedule, 25)
  } catch (e) {
    console.warn('Music could not start:', e.message)
  }
}

/** Stop the music (fades out quickly). */
export function stopMusic() {
  playing = false
  setAudioSession('ambient')
  holdPlaybackChannel(false)
  if (timer) { clearInterval(timer); timer = null }
  if (master && ctx) {
    const m = master
    try { m.gain.setTargetAtTime(0, ctx.currentTime, 0.08) } catch { /* already gone */ }
    setTimeout(() => { try { m.disconnect() } catch { /* already gone */ } }, 400)
  }
  master = null
}

/** A few bars of a style, for the settings preview. */
export function previewGenre(id) {
  setMusicGenre(id)
  if (!playing && isMusicEnabled()) {
    startMusic()
    setTimeout(() => stopMusic(), 6000)
  }
}
