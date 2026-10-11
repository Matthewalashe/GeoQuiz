import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Polyline, useMapEvents, useMap } from 'react-leaflet'
import L from 'leaflet'
import { TargetRegular, LocationRegular } from '@fluentui/react-icons'
import { playCorrect, playWrong, playCelebration, vibrateTap, vibrateSuccess } from '../engine/audio.js'
import { addXP } from '../engine/xp.js'
import { finishGame } from '../engine/gameRewards.js'
import { completeLevel } from '../lib/gameService.js'
import { supabase } from '../lib/supabase.js'
import { useGameMusic } from '../engine/useGameMusic.js'
import { GameHud, QuitDialog, NextBar, GameLobby, ChoiceCard, RoundEnd } from './games/kit.jsx'

// ── Places ──
const PLACES = [
  { name: 'Aso Rock', lat: 9.0579, lng: 7.4951 },
  { name: 'Third Mainland Bridge', lat: 6.4698, lng: 3.3982 },
  { name: 'Zuma Rock', lat: 9.1147, lng: 7.2384 },
  { name: 'Lekki Conservation Centre', lat: 6.4408, lng: 3.5346 },
  { name: 'Nike Art Gallery', lat: 6.4510, lng: 3.4791 },
  { name: 'National Theatre Lagos', lat: 6.4558, lng: 3.3901 },
  { name: 'Tafawa Balewa Square', lat: 6.4485, lng: 3.3979 },
  { name: 'Obudu Mountain Resort', lat: 6.3779, lng: 9.3595 },
  { name: 'Yankari Game Reserve', lat: 9.7500, lng: 10.5000 },
  { name: 'Osun-Osogbo Sacred Grove', lat: 7.7561, lng: 4.5567 },
  { name: 'Badagry Heritage Museum', lat: 6.4192, lng: 2.8806 },
  { name: 'Ogbunike Caves', lat: 6.1831, lng: 6.8564 },
  { name: 'Idanre Hills', lat: 7.1108, lng: 5.1154 },
  { name: 'Tinubu Square', lat: 6.4531, lng: 3.3904 },
  { name: 'University of Ibadan', lat: 7.4416, lng: 3.8989 },
  { name: 'Kainji Dam', lat: 9.8581, lng: 4.6328 },
  { name: 'Jos Wildlife Park', lat: 9.8500, lng: 8.8800 },
  { name: 'Millennium Park Abuja', lat: 9.0427, lng: 7.4689 },
  { name: 'Bar Beach Lagos', lat: 6.4210, lng: 3.4108 },
  { name: 'Calabar Museum', lat: 4.9517, lng: 8.3217 },
  { name: 'Benin City Walls', lat: 6.3350, lng: 5.6270 },
  { name: 'Ikogosi Warm Springs', lat: 7.5897, lng: 4.9795 },
  { name: 'Gurara Falls', lat: 9.3328, lng: 7.1117 },
  { name: 'Erin Ijesha Waterfall', lat: 7.5011, lng: 4.8386 },
  { name: 'Kajuru Castle', lat: 10.3167, lng: 7.7000 },
  { name: 'Olumo Rock', lat: 7.1022, lng: 3.3456 },
  { name: 'Freedom Park Lagos', lat: 6.4500, lng: 3.3950 },
  { name: 'Makoko Floating Village', lat: 6.4969, lng: 3.3882 },
  { name: 'Abuja National Mosque', lat: 9.0578, lng: 7.4891 },
  { name: 'Lekki-Ikoyi Link Bridge', lat: 6.4471, lng: 3.4485 },
]

// ── Levels ──
const LEVEL_KEY = 'wanda_pinpoint_level'
const USED_KEY = 'wanda_pinpoint_used'
const PER_ROUND = 8
const POINTS_MAX = 1000
const getStoredLevel = () => parseInt(localStorage.getItem(LEVEL_KEY) || '1', 10)
const setStoredLevel = (level) => localStorage.setItem(LEVEL_KEY, String(level))
function getUsed() {
  try { return JSON.parse(localStorage.getItem(USED_KEY) || '[]') } catch { return [] }
}
function addUsed(names) {
  localStorage.setItem(USED_KEY, JSON.stringify([...new Set([...getUsed(), ...names])].slice(-60)))
}
function levelConfig(level) {
  // a place counts as found within 100 km (400 points or more)
  if (level <= 5) return { passThreshold: 4, timeLimit: 30 }
  if (level <= 15) return { passThreshold: 5, timeLimit: 25 }
  return { passThreshold: 6, timeLimit: 20 }
}
function pickPlaces(all) {
  const used = getUsed()
  const fresh = all.filter((p) => !used.includes(p.name))
  const pool = fresh.length >= PER_ROUND ? fresh : all
  return [...pool].sort(() => Math.random() - 0.5).slice(0, PER_ROUND)
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
function scoreFromDistance(km) {
  if (km < 5) return 1000
  if (km < 20) return 800
  if (km < 50) return 600
  if (km < 100) return 400
  if (km < 200) return 200
  return 50
}
const formatDist = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`)

// pins drawn in CSS (the old ones were emoji and had become invisible)
const pin = (kind) => L.divIcon({ className: 'gk-pin-wrap', html: `<div class="gk-pin gk-pin--${kind}"></div>`, iconSize: [30, 30], iconAnchor: [15, 30] })
const YOU = pin('you')
const ANSWER = pin('answer')

function MapClicks({ onTap, disabled }) {
  useMapEvents({ click: (e) => { if (!disabled) onTap(e.latlng) } })
  return null
}
function Fit({ bounds }) {
  const map = useMap()
  useEffect(() => { if (bounds) map.fitBounds(bounds, { padding: [70, 70], maxZoom: 11 }) }, [bounds, map])
  return null
}
function Reset({ round }) {
  const map = useMap()
  useEffect(() => { map.setView([9.0, 8.0], 6) }, [round, map])
  return null
}

export default function PinPointGame() {
  const navigate = useNavigate()
  const [level, setLevel] = useState(() => getStoredLevel())
  const cfg = levelConfig(level)
  const [started, setStarted] = useState(false)
  const [places, setPlaces] = useState([])
  const [qIndex, setQIndex] = useState(0)
  const [you, setYou] = useState(null)
  const [revealed, setRevealed] = useState(false)
  const [results, setResults] = useState([])
  const [timeLeft, setTimeLeft] = useState(cfg.timeLimit)
  const [phase, setPhase] = useState('playing') // playing | end
  const [streak, setStreak] = useState(0)
  const [earnedXP, setEarnedXP] = useState(0)
  const [earnedCoins, setEarnedCoins] = useState(0)
  const [quitting, setQuitting] = useState(false)
  useGameMusic('pinpoint', started && phase === 'playing')
  const timerRef = useRef(null)
  // places added in the CMS (PinPoint Places) join the built-in list
  const [extra, setExtra] = useState([])
  useEffect(() => {
    if (!supabase) return
    supabase.from('cms_pinpoint').select('name, lat, lng').then(({ data }) => {
      setExtra((data || []).filter((r) => r.name && Number.isFinite(Number(r.lat)) && Number.isFinite(Number(r.lng)))
        .map((r) => ({ name: r.name, lat: Number(r.lat), lng: Number(r.lng) })))
    }, () => {})
  }, [])

  const current = places[qIndex]
  const total = results.reduce((s, r) => s + r.score, 0)

  function begin(lvl = level) {
    setLevel(lvl)
    const names = new Set(PLACES.map((p) => p.name))
    setPlaces(pickPlaces([...PLACES, ...extra.filter((p) => !names.has(p.name))]))
    setQIndex(0); setYou(null); setRevealed(false); setResults([]); setStreak(0)
    setTimeLeft(levelConfig(lvl).timeLimit); setEarnedXP(0); setEarnedCoins(0)
    setPhase('playing'); setStarted(true)
  }

  // countdown; when it runs out, lock whatever pin is down
  const reveal = useRef(null)
  useEffect(() => {
    if (!started || phase !== 'playing' || revealed) return
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) { clearInterval(timerRef.current); reveal.current?.(); return 0 }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(timerRef.current)
  }, [qIndex, phase, revealed, started])

  function lockPin() {
    clearInterval(timerRef.current)
    setRevealed(true)
    if (!you) {
      setResults((r) => [...r, { place: current, distance: null, score: 0 }])
      setStreak(0)
      try { playWrong() } catch { /* sound is optional */ }
      return
    }
    const distance = haversine(you.lat, you.lng, current.lat, current.lng)
    const score = scoreFromDistance(distance)
    setResults((r) => [...r, { place: current, distance, score }])
    if (score >= 400) {
      setStreak((s) => s + 1)
      setEarnedXP((x) => x + (addXP('CORRECT_ANSWER')?.xpAdded || 0))
      try { playCorrect(); if (score >= 800) vibrateSuccess() } catch { /* optional */ }
    } else {
      setStreak(0)
      try { playWrong() } catch { /* optional */ }
    }
  }
  useEffect(() => { reveal.current = lockPin })

  function next() {
    if (qIndex + 1 < places.length) {
      setQIndex((n) => n + 1); setYou(null); setRevealed(false); setTimeLeft(cfg.timeLimit)
      return
    }
    const correct = results.filter((r) => r.score >= 400).length
    const max = places.length * POINTS_MAX
    setEarnedXP((x) => x + (addXP('GAME_WIN')?.xpAdded || 0))
    const { coins } = finishGame({ game: 'pinpoint', score: total, maxScore: max, correct, total: places.length, label: 'PinPoint' })
    setEarnedCoins(coins)
    addUsed(places.map((p) => p.name))
    syncLevel(level, correct)
    try { if (total / max >= 0.7) playCelebration() } catch { /* optional */ }
    setPhase('end')
  }

  async function syncLevel(lvl, correct) {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user?.id) return
      await completeLevel(session.user.id, 'pinpoint', lvl, correct, places.length,
        results.map((r) => ({ question_id: r.place.name, was_correct: r.score >= 400 })))
    } catch { /* progress saves next time */ }
  }

  if (!started) {
    return (
      <GameLobby title="PinPoint" subtitle="A place name appears. Drop a pin on the map. Closer scores more." accent="#ef4444" level={level}
        cover="/images/postcards/zuma-rock.png" onBack={() => navigate('/play')}
        footer={<button type="button" className="ui-btn ui-btn--gold" onClick={() => begin()}>Play level {level}</button>}>
        <h3>How it works</h3>
        <div className="gk-choices">
          <ChoiceCard icon={<TargetRegular />} label={`${PER_ROUND} places a round`} desc={`${cfg.timeLimit} seconds each. Find ${cfg.passThreshold} within 100 km to pass.`} />
          <ChoiceCard icon={<LocationRegular />} label="Up to 1,000 points" desc="Within 5 km scores 1,000. Within 100 km still counts as found." />
        </div>
      </GameLobby>
    )
  }

  if (phase === 'end') {
    const correct = results.filter((r) => r.score >= 400).length
    return (
      <RoundEnd title="PinPoint" passed={correct >= cfg.passThreshold} level={level} score={total} maxScore={places.length * POINTS_MAX}
        correct={correct} total={places.length} passThreshold={cfg.passThreshold} xp={earnedXP} coins={earnedCoins}
        onContinue={() => { const n = level + 1; setStoredLevel(n); begin(n) }}
        onReplay={() => begin(level)}
        onExit={() => navigate('/play')} />
    )
  }

  const last = revealed ? results[results.length - 1] : null
  const bounds = revealed && you ? L.latLngBounds([[you.lat, you.lng], [current.lat, current.lng]]) : null
  return (
    <section className="gk-screen">
      <div className="gk-map">
        <MapContainer center={[9.0, 8.0]} zoom={6} zoomControl={false} attributionControl>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap" />
          <MapClicks disabled={revealed} onTap={(ll) => { setYou(ll); vibrateTap() }} />
          <Reset round={qIndex} />
          {you && <Marker position={[you.lat, you.lng]} icon={YOU} />}
          {revealed && (
            <>
              <Marker position={[current.lat, current.lng]} icon={ANSWER} />
              {you && <Polyline positions={[[you.lat, you.lng], [current.lat, current.lng]]} pathOptions={{ color: '#0f1419', weight: 3, dashArray: '8 6' }} />}
              {bounds ? <Fit bounds={bounds} /> : <Fit bounds={L.latLngBounds([[current.lat - 1, current.lng - 1], [current.lat + 1, current.lng + 1]])} />}
            </>
          )}
        </MapContainer>
      </div>
      <GameHud floating title="PinPoint" level={level} index={revealed ? qIndex + 1 : qIndex} total={places.length}
        score={total} streak={streak} timeLeft={revealed ? null : timeLeft} timeMax={cfg.timeLimit} onExit={() => setQuitting(true)} />
      <div className="gk-prompt"><TargetRegular /><span>Where is <b>{current.name}</b>?</span></div>
      <div className="gk-bottom">
        {!revealed ? (
          <button type="button" className={`ui-btn ${you ? 'ui-btn--gold' : 'ui-btn--primary'}`} disabled={!you} onClick={lockPin}>
            {you ? 'Lock my pin' : 'Tap the map to drop a pin'}
          </button>
        ) : (
          <NextBar good={last.score >= 400}
            headline={last.distance === null ? 'Time’s up' : `+${last.score} · ${formatDist(last.distance)} away`}
            fact={last.score >= 800 ? 'Spot on.' : last.score >= 400 ? `Close. ${current.name} is where the green pin is.` : `${current.name} is where the green pin is.`}
            label={qIndex + 1 >= places.length ? 'Results' : 'Next place'} onNext={next} />
        )}
      </div>
      <QuitDialog open={quitting} summary={`${results.length} of ${places.length} places, ${total} points. This round won’t count.`}
        onStay={() => setQuitting(false)} onQuit={() => navigate('/play')} />
    </section>
  )
}
