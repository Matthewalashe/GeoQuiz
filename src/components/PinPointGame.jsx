import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Polyline, useMapEvents, useMap, LayersControl, LayerGroup, ZoomControl } from 'react-leaflet'
import L from 'leaflet'
import { TargetRegular, CityRegular, MapRegular, ImageRegular, GlobeRegular } from '@fluentui/react-icons'
import { playCorrect, playWrong, playCelebration, vibrateTap, vibrateSuccess } from '../engine/audio.js'
import { addXP } from '../engine/xp.js'
import { finishGame } from '../engine/gameRewards.js'
import { spendCoins, getBalance } from '../engine/coinEconomy.js'
import { completeLevel } from '../lib/gameService.js'
import { supabase } from '../lib/supabase.js'
import { img } from '../lib/imageOptimizer.js'
import { toast } from '../lib/share.js'
import { LAGOS_PLACES } from '../lib/lagosPlaces.js'
import { unlockCards } from '../world/game/album.js'
import { useGameMusic } from '../engine/useGameMusic.js'
import { Coins } from './Coins.jsx'
import { GameHud, QuitDialog, NextBar, GameLobby, ChoiceCard, RoundEnd } from './games/kit.jsx'

// ── Places across Nigeria (CMS "PinPoint Places" join these) ──
const NIGERIA = [
  { name: 'Aso Rock', lat: 9.0579, lng: 7.4951 },
  { name: 'Third Mainland Bridge', lat: 6.4698, lng: 3.3982 },
  { name: 'Zuma Rock', lat: 9.1147, lng: 7.2384 },
  { name: 'Lekki Conservation Centre', lat: 6.4408, lng: 3.5346 },
  { name: 'Nike Art Gallery', lat: 6.4510, lng: 3.4791 },
  { name: 'National Theatre Lagos', lat: 6.4558, lng: 3.3901 },
  { name: 'Obudu Mountain Resort', lat: 6.3779, lng: 9.3595 },
  { name: 'Yankari Game Reserve', lat: 9.7500, lng: 10.5000 },
  { name: 'Osun-Osogbo Sacred Grove', lat: 7.7561, lng: 4.5567 },
  { name: 'Badagry Heritage Museum', lat: 6.4192, lng: 2.8806 },
  { name: 'Ogbunike Caves', lat: 6.1831, lng: 6.8564 },
  { name: 'Idanre Hills', lat: 7.1108, lng: 5.1154 },
  { name: 'University of Ibadan', lat: 7.4416, lng: 3.8989 },
  { name: 'Kainji Dam', lat: 9.8581, lng: 4.6328 },
  { name: 'Jos Wildlife Park', lat: 9.8500, lng: 8.8800 },
  { name: 'Millennium Park Abuja', lat: 9.0427, lng: 7.4689 },
  { name: 'Calabar Museum', lat: 4.9517, lng: 8.3217 },
  { name: 'Benin City Walls', lat: 6.3350, lng: 5.6270 },
  { name: 'Ikogosi Warm Springs', lat: 7.5897, lng: 4.9795 },
  { name: 'Gurara Falls', lat: 9.3328, lng: 7.1117 },
  { name: 'Erin Ijesha Waterfall', lat: 7.5011, lng: 4.8386 },
  { name: 'Kajuru Castle', lat: 10.3167, lng: 7.7000 },
  { name: 'Olumo Rock', lat: 7.1022, lng: 3.3456 },
  { name: 'Abuja National Mosque', lat: 9.0578, lng: 7.4891 },
]

// Lagos: the Wanda World landmarks, with real photos and stories
const LAGOS = LAGOS_PLACES.map((p) => ({ ...p, hintPhoto: p.photos[0] || null }))

const REGIONS = {
  lagos: { label: 'Lagos', center: [6.47, 3.42], zoom: 11, maxFit: 15, fitPad: 0.01 },
  nigeria: { label: 'Nigeria', center: [9.0, 8.0], zoom: 6, maxFit: 11, fitPad: 1 },
}
// Lagos is scored in metres, Nigeria in kilometres; "found" is 400 points or more either way
const SCORE = {
  lagos: (km) => (km < 0.3 ? 1000 : km < 1 ? 800 : km < 2.5 ? 600 : km < 5 ? 400 : km < 10 ? 200 : 50),
  nigeria: (km) => (km < 5 ? 1000 : km < 20 ? 800 : km < 50 ? 600 : km < 100 ? 400 : km < 200 ? 200 : 50),
}
const FOUND_WITHIN = { lagos: '5 km', nigeria: '100 km' }
const HINT_COINS = 25

const LEVEL_KEY = 'wanda_pinpoint_level'
const REGION_KEY = 'wanda_pindrop_region'
const usedKey = (region) => `wanda_pinpoint_used${region === 'lagos' ? '_lagos' : ''}`
const PER_ROUND = 8
const POINTS_MAX = 1000
const getStoredLevel = () => parseInt(localStorage.getItem(LEVEL_KEY) || '1', 10)
const setStoredLevel = (level) => localStorage.setItem(LEVEL_KEY, String(level))
function getUsed(region) {
  try { return JSON.parse(localStorage.getItem(usedKey(region)) || '[]') } catch { return [] }
}
function addUsed(region, names) {
  localStorage.setItem(usedKey(region), JSON.stringify([...new Set([...getUsed(region), ...names])].slice(-60)))
}
function levelConfig(level) {
  if (level <= 5) return { passThreshold: 4, timeLimit: 35 }
  if (level <= 15) return { passThreshold: 5, timeLimit: 28 }
  return { passThreshold: 6, timeLimit: 22 }
}
function pickPlaces(region, all) {
  const used = getUsed(region)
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
const formatDist = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`)

const pin = (kind) => L.divIcon({ className: 'gk-pin-wrap', html: `<div class="gk-pin gk-pin--${kind}"></div>`, iconSize: [30, 30], iconAnchor: [15, 30] })
const YOU = pin('you')
const ANSWER = pin('answer')

function MapClicks({ onTap, disabled }) {
  useMapEvents({ click: (e) => { if (!disabled) onTap(e.latlng) } })
  return null
}
function Fit({ bounds, maxZoom }) {
  const map = useMap()
  useEffect(() => { if (bounds) map.fitBounds(bounds, { padding: [70, 70], maxZoom }) }, [bounds, map, maxZoom])
  return null
}
function Reset({ round, region }) {
  const map = useMap()
  useEffect(() => { map.setView(REGIONS[region].center, REGIONS[region].zoom) }, [round, region, map])
  return null
}

/** Pin Drop: a place is named, you drop a pin on the map. Lagos landmarks or places across Nigeria. */
export default function PinPointGame() {
  const navigate = useNavigate()
  const [level, setLevel] = useState(() => getStoredLevel())
  const [region, setRegion] = useState(() => localStorage.getItem(REGION_KEY) || 'lagos')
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
  const [hint, setHint] = useState(false)
  const [cards, setCards] = useState(0)
  const [quitting, setQuitting] = useState(false)
  useGameMusic('pinpoint', started && phase === 'playing')
  const timerRef = useRef(null)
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
  const R = REGIONS[region]

  function begin(lvl = level, reg = region) {
    setLevel(lvl); setRegion(reg)
    try { localStorage.setItem(REGION_KEY, reg) } catch { /* storage blocked */ }
    const names = new Set(NIGERIA.map((p) => p.name))
    const pool = reg === 'lagos' ? LAGOS : [...NIGERIA, ...extra.filter((p) => !names.has(p.name))]
    setPlaces(pickPlaces(reg, pool))
    setQIndex(0); setYou(null); setRevealed(false); setResults([]); setStreak(0); setHint(false); setCards(0)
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

  function buyHint() {
    if (hint || !current?.hintPhoto) return
    const r = spendCoins(HINT_COINS, `Pin Drop: photo of ${current.name}`)
    if (!r.success) { toast(`A photo hint costs ${HINT_COINS} coins. You have ${getBalance()}.`); return }
    setHint(true)
  }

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
    const score = SCORE[region](distance)
    setResults((r) => [...r, { place: current, distance, score }])
    if (score >= 400) {
      setStreak((s) => s + 1)
      setEarnedXP((x) => x + (addXP('CORRECT_ANSWER')?.xpAdded || 0))
      // finding a Lagos landmark collects its postcard (the same album as Wanda World)
      if (current.card) {
        const fresh = unlockCards([current.card])
        if (fresh.length) { setCards((n) => n + 1); if (fresh.milestone) toast(`Album milestone: +${fresh.milestone} coins`) }
      }
      try { playCorrect(); if (score >= 800) vibrateSuccess() } catch { /* optional */ }
    } else {
      setStreak(0)
      try { playWrong() } catch { /* optional */ }
    }
  }
  useEffect(() => { reveal.current = lockPin })

  function next() {
    if (qIndex + 1 < places.length) {
      setQIndex((n) => n + 1); setYou(null); setRevealed(false); setHint(false); setTimeLeft(cfg.timeLimit)
      return
    }
    const correct = results.filter((r) => r.score >= 400).length
    const max = places.length * POINTS_MAX
    setEarnedXP((x) => x + (addXP('GAME_WIN')?.xpAdded || 0))
    const { coins } = finishGame({ game: 'pinpoint', score: total, maxScore: max, correct, total: places.length, label: `Pin Drop ${R.label}` })
    setEarnedCoins(coins)
    addUsed(region, places.map((p) => p.name))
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
      <GameLobby title="Pin Drop" subtitle="A place is named. Drop a pin where it is. The closer, the more you score." level={level}
        cover={LAGOS.find((p) => p.id === 'national-theatre')?.postcard?.src || '/images/postcards/zuma-rock.png'} onBack={() => navigate('/play')}
        footer={<button type="button" className="ui-btn ui-btn--gold" onClick={() => begin()}>Play {REGIONS[region].label} · level {level}</button>}>
        <h3>Where?</h3>
        <div className="gk-choices">
          <ChoiceCard icon={<CityRegular />} label="Lagos landmarks" desc={`${LAGOS.length} places from Wanda World, with real photos. Find one and its postcard joins your album.`} active={region === 'lagos'} onClick={() => setRegion('lagos')} />
          <ChoiceCard icon={<MapRegular />} label="Across Nigeria" desc="Rocks, falls, parks and cities from Lagos to Calabar." active={region === 'nigeria'} onClick={() => setRegion('nigeria')} />
        </div>
        <h3>How it works</h3>
        <div className="gk-choices">
          <ChoiceCard icon={<TargetRegular />} label={`${PER_ROUND} places a round`} desc={`${cfg.timeLimit} seconds each. Find ${cfg.passThreshold} within ${FOUND_WITHIN[region]} to pass.`} />
          <ChoiceCard icon={<ImageRegular />} label="Stuck? Buy a photo" desc={<>A real photo of the place for <Coins n={HINT_COINS} />.</>} />
        </div>
      </GameLobby>
    )
  }

  if (phase === 'end') {
    const correct = results.filter((r) => r.score >= 400).length
    return (
      <RoundEnd title={`Pin Drop · ${R.label}`} passed={correct >= cfg.passThreshold} level={level} score={total} maxScore={places.length * POINTS_MAX}
        correct={correct} total={places.length} passThreshold={cfg.passThreshold} xp={earnedXP} coins={earnedCoins}
        extra={cards > 0 ? `${cards} new postcard${cards > 1 ? 's' : ''} in your album` : null}
        onContinue={() => { const n = level + 1; setStoredLevel(n); begin(n) }}
        onReplay={() => begin(level)}
        onExit={() => navigate('/play')} />
    )
  }

  const last = revealed ? results[results.length - 1] : null
  const bounds = revealed && you ? L.latLngBounds([[you.lat, you.lng], [current.lat, current.lng]]) : null
  const pad = R.fitPad
  return (
    <section className="gk-screen">
      <div className="gk-map">
        <MapContainer center={R.center} zoom={R.zoom} zoomControl={false} attributionControl>
          <ZoomControl position="bottomright" />
          {/* street map by default so people can find their way; satellite (with place names) to switch to */}
          <LayersControl position="bottomright">
            <LayersControl.BaseLayer checked name="Street map">
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap contributors" maxZoom={19} />
            </LayersControl.BaseLayer>
            <LayersControl.BaseLayer name="Satellite">
              <LayerGroup>
                <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" attribution="Imagery © Esri, Maxar, Earthstar Geographics" maxZoom={18} />
                <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}" maxZoom={18} />
                <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}" maxZoom={18} />
              </LayerGroup>
            </LayersControl.BaseLayer>
          </LayersControl>
          <MapClicks disabled={revealed} onTap={(ll) => { setYou(ll); vibrateTap() }} />
          <Reset round={qIndex} region={region} />
          {you && <Marker position={[you.lat, you.lng]} icon={YOU} />}
          {revealed && (
            <>
              <Marker position={[current.lat, current.lng]} icon={ANSWER} />
              {you && <Polyline positions={[[you.lat, you.lng], [current.lat, current.lng]]} pathOptions={{ color: '#0f1419', weight: 3, dashArray: '8 6' }} />}
              <Fit maxZoom={R.maxFit} bounds={bounds || L.latLngBounds([[current.lat - pad, current.lng - pad], [current.lat + pad, current.lng + pad]])} />
            </>
          )}
        </MapContainer>
      </div>
      <GameHud floating title="Pin Drop" level={level} index={revealed ? qIndex + 1 : qIndex} total={places.length}
        score={total} streak={streak} timeLeft={revealed ? null : timeLeft} timeMax={cfg.timeLimit} onExit={() => setQuitting(true)} />
      <div className="gk-prompt">
        <TargetRegular />
        <span>Where is <b>{current.name}</b>?{current.blurb && !revealed && <small>{current.blurb}</small>}</span>
        {!revealed && current.hintPhoto && !hint && <button type="button" className="gk-hint-btn" onClick={buyHint}><ImageRegular /> Photo <Coins n={HINT_COINS} /></button>}
      </div>
      {hint && !revealed && current.hintPhoto && <img className="gk-hint-photo" src={img(current.hintPhoto.src, 480)} alt={`A clue to ${current.name}`} />}
      <div className="gk-bottom">
        {!revealed ? (
          <button type="button" className={`ui-btn ${you ? 'ui-btn--gold' : 'ui-btn--primary'}`} disabled={!you} onClick={lockPin}>
            {you ? 'Lock my pin' : 'Tap the map to drop a pin'}
          </button>
        ) : (
          <NextBar good={last.score >= 400}
            headline={last.distance === null ? 'Time’s up' : `+${last.score} · ${formatDist(last.distance)} away`}
            fact={current.postcard ? (
              <span className="gk-place">
                <img src={img(current.postcard.src, 320)} alt="" />
                <span>
                  <b>{current.name}</b>
                  {current.didYouKnow || current.blurb}
                  <Link to="/world" className="gk-place-link"><GlobeRegular /> See it in Wanda World</Link>
                </span>
              </span>
            ) : last.score >= 800 ? 'Spot on.' : `${current.name} is where the green pin is.`}
            label={qIndex + 1 >= places.length ? 'Results' : 'Next place'} onNext={next} />
        )}
      </div>
      <QuitDialog open={quitting} summary={`${results.length} of ${places.length} places, ${total} points. This round won’t count.`}
        onStay={() => setQuitting(false)} onQuit={() => navigate('/play')} />
    </section>
  )
}
