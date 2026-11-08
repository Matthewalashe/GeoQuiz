import { useState, useEffect, useCallback } from 'react'
import { img } from '../lib/imageOptimizer.js'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Coins, CoinIcon } from './Coins.jsx'
import { CATEGORIES, REGIONS, getQuestionsByRegion } from '../data/questions.js'
import { openTopUp } from '../lib/topup.js'
import { trackFeature } from '../lib/analytics.js'
import { getXPData } from '../engine/xp.js'
import { cardCount, POSTCARDS } from '../world/game/album.js'
import GameSettings from './games/GameSettings.jsx'
import DailyRewards from './games/DailyRewards.jsx'
import './play.css'
import {
  getWallet, getStreak, getGameProgress, processDailyLogin, getUserRank,
} from '../lib/gameService.js'
import {
  MapRegular, CameraRegular, BrainCircuitRegular, TargetRegular, GlobeRegular, PlayRegular, SettingsRegular,
  CalendarLtrRegular, FlashRegular, TrophyRegular, ArrowLeftRegular, ArrowRightRegular, ImageMultipleRegular, FireRegular, StarRegular,
} from '@fluentui/react-icons'
import { toast } from '../lib/share.js'

const QUESTION_COUNTS = [10, 15, 20, 25, 30]
const DIFFICULTIES = [
  { id: 'all', label: 'All levels' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Medium' },
  { id: 'expert', label: 'Expert' },
]
const TIMER_OPTIONS = [
  { id: 0, label: 'Off' }, { id: 30, label: '30s' }, { id: 45, label: '45s' }, { id: 60, label: '60s' }, { id: 90, label: '90s' },
]

// The four 2D games, with real Lagos photos.
const GAMES = [
  { id: 'quiz', name: 'GeoQuiz', tagline: 'Read the clue, pin the place on the map', icon: <MapRegular />, image: '/images/world/postcards/tbs.jpg', engineSlug: 'map_quiz', route: null },
  { id: 'postcards', name: 'PostCards', tagline: 'Name the place in the photo', icon: <CameraRegular />, image: '/images/world/postcards/national-theatre.jpg', engineSlug: 'postcards', route: '/postcards' },
  { id: 'pinpoint', name: 'Pin Drop', tagline: 'Drop a pin on Lagos landmarks', icon: <TargetRegular />, image: '/images/world/postcards/link-bridge.jpg', engineSlug: 'pinpoint', route: '/pindrop' },
  { id: 'trivia', name: 'Trivia', tagline: 'Beat the clock on Naija knowledge', icon: <BrainCircuitRegular />, image: '/images/world/postcards/eyo.jpg', engineSlug: 'trivia', route: '/trivia' },
]

export default function CategorySelector({ session }) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const preselected = searchParams.get('cat')
  const [view, setView] = useState(preselected ? 'quiz-setup' : 'hub')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [xpNow, setXpNow] = useState(() => getXPData())

  // GeoQuiz setup
  const [selectedCats, setSelectedCats] = useState(preselected ? [preselected] : [])
  const [difficulty, setDifficulty] = useState('all')
  const [questionCount, setQuestionCount] = useState(10)
  const [timer, setTimer] = useState(0)
  const [region, setRegion] = useState('lagos')

  const [wallet, setWallet] = useState(null)
  const [streak, setStreak] = useState(null)
  const [progress, setProgress] = useState([])
  const [dailyResult, setDailyResult] = useState(null)
  const [userRank, setUserRank] = useState(null)
  // the account's streak, or this phone's if it's further along (it counts even where the server's can't)
  const streakDays = Math.max(streak?.current_streak || 0, xpNow.streakDays || 0)
  const userId = session?.user?.id
  const available = getQuestionsByRegion(region, selectedCats, difficulty)
  const album = { have: cardCount(), all: POSTCARDS.length }

  useEffect(() => {
    const onXp = () => setXpNow(getXPData())
    window.addEventListener('wanda:xp-changed', onXp)
    return () => window.removeEventListener('wanda:xp-changed', onXp)
  }, [])

  const refresh = useCallback(async () => {
    if (!userId) return
    try {
      const [w, p, s, rank] = await Promise.all([getWallet(userId), getGameProgress(userId), getStreak(userId), getUserRank(userId).catch(() => null)])
      if (w) setWallet(w)
      if (p) setProgress(p)
      if (s) setStreak(s)
      setUserRank(rank)
    } catch { /* keep what we have */ }
  }, [userId])

  useEffect(() => {
    let live = true
    if (userId) {
      processDailyLogin(userId).then((dr) => { if (live) setDailyResult(dr) }).catch(() => {}).then(refresh)
    }
    return () => { live = false }
  }, [userId, refresh])

  // stats follow the wallet and XP as games pay out, and when the page comes back into view
  useEffect(() => {
    if (!userId) return
    const onVis = () => { if (!document.hidden) refresh() }
    window.addEventListener('wanda:wallet-changed', refresh)
    window.addEventListener('wanda:xp-changed', refresh)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('wanda:wallet-changed', refresh)
      window.removeEventListener('wanda:xp-changed', refresh)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [userId, refresh])

  function toggleCat(id) { setSelectedCats((p) => (p.includes(id) ? p.filter((c) => c !== id) : [...p, id])) }

  function open(game) {
    trackFeature(`games.open_${game.id}`)
    if (game.route) navigate(game.route)
    else setView('quiz-setup')
  }

  function startGame() {
    trackFeature('games.quiz')
    if (available.length < 5) { toast('Not enough questions here yet. Try another region or category.'); return }
    navigate('/game', { state: { categories: selectedCats, difficulty, count: Math.min(questionCount, available.length), timer, region } })
  }

  function startDaily() {
    trackFeature('games.daily')
    const today = new Date().toISOString().slice(0, 10)
    const seed = today.split('-').reduce((a, b) => a * 31 + parseInt(b), 0)
    navigate('/game', { state: { categories: [], difficulty: 'all', count: 10, timer: 45, daily: true, seed } })
  }

  function startBlitz() {
    const pool = getQuestionsByRegion(region, [], 'all')
    navigate('/game', { state: { categories: [], difficulty: 'all', count: Math.min(30, pool.length), timer: 10, region, mode: 'blitz', totalTimer: 300 } })
  }

  // ══════════════════════════════════════════
  // GEOQUIZ SETUP
  // ══════════════════════════════════════════
  if (view === 'quiz-setup') {
    const count = (id) => getQuestionsByRegion(id, [], 'all').length
    const cats = CATEGORIES.filter((c) => getQuestionsByRegion(region, [c.id], 'all').length > 0)
    const n = Math.min(questionCount, available.length)
    return (
      <section className="play-page gq">
        <header className="gq-top">
          <button type="button" className="cv-icon" aria-label="Back to games" onClick={() => setView('hub')}><ArrowLeftRegular /></button>
          <div><h1>GeoQuiz</h1><p>Read the clue, drop your pin. The closer, the more you score.</p></div>
        </header>

        <div className="gq-quick">
          <button type="button" className="gq-q gq-q--daily" onClick={startDaily}>
            <CalendarLtrRegular /><span><b>Daily challenge</b><small>Find 10 places · 45 seconds each</small></span>
          </button>
          <button type="button" className="gq-q" onClick={startBlitz}>
            <FlashRegular /><span><b>Blitz</b><small>As many as you can in 5 minutes</small></span>
          </button>
        </div>

        <h2 className="gq-h">Where?</h2>
        <div className="gq-regions" role="radiogroup" aria-label="Region">
          {REGIONS.map((r) => (
            <button key={r.id} type="button" role="radio" aria-checked={region === r.id} className={`gq-region ${region === r.id ? 'on' : ''}`}
              onClick={() => { setRegion(r.id); setSelectedCats([]) }}>
              <b>{r.label}</b><small>{count(r.id)} places</small>
            </button>
          ))}
        </div>

        {cats.length > 1 && (
          <>
            <h2 className="gq-h">Topics <small>{selectedCats.length ? `${selectedCats.length} picked` : 'All topics'}</small></h2>
            <div className="gq-chips">
              {cats.map((c) => (
                <button key={c.id} type="button" className={selectedCats.includes(c.id) ? 'on' : ''} onClick={() => toggleCat(c.id)}>{c.label}</button>
              ))}
            </div>
          </>
        )}

        <h2 className="gq-h">Difficulty</h2>
        <div className="gq-seg">{DIFFICULTIES.map((d) => <button key={d.id} type="button" className={difficulty === d.id ? 'on' : ''} onClick={() => setDifficulty(d.id)}>{d.label}</button>)}</div>
        <h2 className="gq-h">Questions</h2>
        <div className="gq-seg">{QUESTION_COUNTS.map((q) => <button key={q} type="button" className={questionCount === q ? 'on' : ''} onClick={() => setQuestionCount(q)}>{q}</button>)}</div>
        <h2 className="gq-h">Timer per question</h2>
        <div className="gq-seg">{TIMER_OPTIONS.map((o) => <button key={o.id} type="button" className={timer === o.id ? 'on' : ''} onClick={() => setTimer(o.id)}>{o.label}</button>)}</div>

        <div className="gq-go">
          <button type="button" className="ui-btn ui-btn--gold" disabled={available.length < 5} onClick={startGame}>
            <PlayRegular /> {available.length < 5 ? 'Not enough questions here' : `Start · ${n} questions`}
          </button>
        </div>
      </section>
    )
  }

  // ══════════════════════════════════════════
  // GAME HUB
  // ══════════════════════════════════════════
  return (
    <section className="play-page pz">
      <header className="pz-top">
        <div>
          <h1>Play</h1>
          <p>Games about real Lagos and Nigeria. Earn XP and Wanda Coins as you learn.</p>
        </div>
        <div className="pz-top-actions">
          <Link to="/leaderboard" className="gk-icon" aria-label="Leaderboard" title="Leaderboard"><TrophyRegular /></Link>
          <button type="button" className="gk-icon" aria-label="Game settings" title="Sound, music and vibration" onClick={() => setSettingsOpen(true)}><SettingsRegular /></button>
        </div>
      </header>
      <GameSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {userId ? (
        <div className="pz-stats">
          <button type="button" className="pz-stat pz-stat--coins" onClick={() => openTopUp('coins')} title="Get coins"><CoinIcon /><b>{(wallet?.coins ?? 0).toLocaleString('en-NG')}</b><small>coins</small></button>
          <a href="#rewards" className="pz-stat"><FireRegular /><b>{streakDays}</b><small>day streak</small></a>
          <Link to="/leaderboard" className="pz-stat"><StarRegular /><b>{(xpNow.totalXP || 0).toLocaleString('en-NG')}</b><small>XP</small></Link>
          <Link to="/leaderboard" className="pz-stat"><TrophyRegular /><b>{userRank?.rank ? `#${userRank.rank}` : '-'}</b><small>rank</small></Link>
        </div>
      ) : (
        <Link to="/auth?redirect=%2Fplay" className="pz-join"><span><b>Sign in to keep your coins</b><small>Your XP, levels and postcards follow you to every device.</small></span><ArrowRightRegular /></Link>
      )}
      {dailyResult && !dailyResult.already_logged_in && dailyResult.daily_coins?.awarded && (
        <p className="pz-bonus">Daily login bonus: <Coins n={dailyResult.daily_coins.amount} sign="+" /></p>
      )}

      <DailyRewards streak={streakDays} />

      <button type="button" className="pz-daily" onClick={startDaily}>
        <span className="pz-daily-date" aria-hidden="true"><b>{new Date().getDate()}</b><small>{new Date().toLocaleDateString('en-NG', { month: 'short' })}</small></span>
        <span className="pz-daily-text"><small>Daily challenge</small><b>Find 10 Lagos places on the map</b><span>45 seconds each · same 10 for everyone today</span></span>
        <span className="pz-daily-go">Play</span>
      </button>

      <h2 className="pz-h">Games</h2>
      <div className="pz-grid">
        {GAMES.map((g) => {
          const prog = progress.find((p) => p.game_type === g.engineSlug)
          return (
            <button key={g.id} type="button" className="pz-game" onClick={() => open(g)}>
              <img src={img(g.image, 480)} alt="" loading="lazy" />
              <span className="pz-game-icon">{g.icon}</span>
              {prog && <span className="pz-game-level">Level {prog.highest_level_reached}</span>}
              <span className="pz-game-text"><b>{g.name}</b><small>{g.tagline}</small></span>
            </button>
          )
        })}
      </div>

      <Link to="/world" className="pz-world">
        <img src="/images/world-cover.jpg" alt="" />
        <span className="pz-world-text">
          <small><GlobeRegular /> Wanda World · 3D Lagos</small>
          <b>Explore Lagos, hunt its landmarks</b>
          <span>Walk or drive real streets, play Building Hunter and fill your album.</span>
        </span>
        <span className="pz-world-go"><PlayRegular /></span>
      </Link>

      <Link to="/world" className="pz-album">
        <ImageMultipleRegular />
        <span><b>Postcard album · {album.have} of {album.all}</b><small>Name or find a Lagos landmark in any game to collect its postcard. Every 8 pay a coin bonus.</small></span>
        <span className="pz-album-bar"><i style={{ width: `${Math.round((album.have / Math.max(1, album.all)) * 100)}%` }} /></span>
      </Link>

      <div className="pz-how">
        <div><CoinIcon /><b>Earn</b><span>Right answers, finished rounds and album milestones pay Wanda Coins.</span></div>
        <div><FlashRegular /><b>Spend</b><span>Photo hints in Pin Drop, rides and repairs in Wanda World.</span></div>
        <div><MapRegular /><b>Go for real</b><span>Every place is real. Find it on Explore and visit.</span></div>
      </div>
    </section>
  )
}
