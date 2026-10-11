import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { FlagRegular, HomeRegular, PlayRegular, FlashRegular, TrophyRegular } from '@fluentui/react-icons'
import { playCorrect, playWrong, playCelebration, vibrateTap } from '../engine/audio.js'
import { addXP } from '../engine/xp.js'
import { calculateGameReward, addCoins } from '../engine/coinEconomy.js'
import { autoSubmitScore } from '../engine/leaderboard.js'
import GameContinueModal from './GameContinueModal.jsx'
import { completeLevel } from '../lib/gameService.js'
import { supabase } from '../lib/supabase.js'
import { useGameMusic } from '../engine/useGameMusic.js'

// ── LEVEL CONFIG ──
const LEVEL_KEY = 'wanda_flagstack_level'
function getStoredLevel() { return parseInt(localStorage.getItem(LEVEL_KEY) || '1', 10) }
function setStoredLevel(level) { localStorage.setItem(LEVEL_KEY, String(level)) }

function getFlagLevelConfig(level) {
  if (level <= 5) return { passScore: 500, baseSpeed: 4.0, pool: 'africa', lives: 3 }
  if (level <= 15) return { passScore: 800, baseSpeed: 3.2, pool: 'all', lives: 3 }
  return { passScore: 1200, baseSpeed: 2.5, pool: 'all', lives: 3 }
}

// ── FLAG DATA ──
const AFRICAN_FLAGS = [
  { country: 'Nigeria', code: 'ng', capital: 'Abuja' },
  { country: 'Ghana', code: 'gh', capital: 'Accra' },
  { country: 'South Africa', code: 'za', capital: 'Pretoria' },
  { country: 'Kenya', code: 'ke', capital: 'Nairobi' },
  { country: 'Egypt', code: 'eg', capital: 'Cairo' },
  { country: 'Morocco', code: 'ma', capital: 'Rabat' },
  { country: 'Ethiopia', code: 'et', capital: 'Addis Ababa' },
  { country: 'Tanzania', code: 'tz', capital: 'Dodoma' },
  { country: 'Cameroon', code: 'cm', capital: 'Yaoundé' },
  { country: 'Senegal', code: 'sn', capital: 'Dakar' },
  { country: 'Ivory Coast', code: 'ci', capital: 'Yamoussoukro' },
  { country: 'Algeria', code: 'dz', capital: 'Algiers' },
  { country: 'Uganda', code: 'ug', capital: 'Kampala' },
  { country: 'Rwanda', code: 'rw', capital: 'Kigali' },
  { country: 'Tunisia', code: 'tn', capital: 'Tunis' },
  { country: 'Zimbabwe', code: 'zw', capital: 'Harare' },
  { country: 'Angola', code: 'ao', capital: 'Luanda' },
  { country: 'Mozambique', code: 'mz', capital: 'Maputo' },
  { country: 'Mali', code: 'ml', capital: 'Bamako' },
  { country: 'Burkina Faso', code: 'bf', capital: 'Ouagadougou' },
  { country: 'Niger', code: 'ne', capital: 'Niamey' },
  { country: 'Chad', code: 'td', capital: "N'Djamena" },
  { country: 'Guinea', code: 'gn', capital: 'Conakry' },
  { country: 'Togo', code: 'tg', capital: 'Lomé' },
  { country: 'Sierra Leone', code: 'sl', capital: 'Freetown' },
  { country: 'Benin', code: 'bj', capital: 'Porto-Novo' },
  { country: 'Liberia', code: 'lr', capital: 'Monrovia' },
  { country: 'Gambia', code: 'gm', capital: 'Banjul' },
  { country: 'Botswana', code: 'bw', capital: 'Gaborone' },
  { country: 'Namibia', code: 'na', capital: 'Windhoek' },
  { country: 'Madagascar', code: 'mg', capital: 'Antananarivo' },
  { country: 'DR Congo', code: 'cd', capital: 'Kinshasa' },
  { country: 'Somalia', code: 'so', capital: 'Mogadishu' },
  { country: 'Zambia', code: 'zm', capital: 'Lusaka' },
  { country: 'Malawi', code: 'mw', capital: 'Lilongwe' },
  { country: 'Sudan', code: 'sd', capital: 'Khartoum' },
  { country: 'South Sudan', code: 'ss', capital: 'Juba' },
  { country: 'Libya', code: 'ly', capital: 'Tripoli' },
  { country: 'Eritrea', code: 'er', capital: 'Asmara' },
  { country: 'Djibouti', code: 'dj', capital: 'Djibouti' },
  { country: 'Gabon', code: 'ga', capital: 'Libreville' },
  { country: 'Congo', code: 'cg', capital: 'Brazzaville' },
  { country: 'Eswatini', code: 'sz', capital: 'Mbabane' },
  { country: 'Lesotho', code: 'ls', capital: 'Maseru' },
  { country: 'Mauritius', code: 'mu', capital: 'Port Louis' },
  { country: 'Equatorial Guinea', code: 'gq', capital: 'Malabo' },
  { country: 'Guinea-Bissau', code: 'gw', capital: 'Bissau' },
  { country: 'Comoros', code: 'km', capital: 'Moroni' },
  { country: 'Cabo Verde', code: 'cv', capital: 'Praia' },
  { country: 'São Tomé and Príncipe', code: 'st', capital: 'São Tomé' },
  { country: 'Seychelles', code: 'sc', capital: 'Victoria' },
  { country: 'Central African Republic', code: 'cf', capital: 'Bangui' },
  { country: 'Burundi', code: 'bi', capital: 'Gitega' },
  { country: 'Mauritania', code: 'mr', capital: 'Nouakchott' },
]

const WORLD_FLAGS = [
  ...AFRICAN_FLAGS,
  // Europe
  { country: 'United Kingdom', code: 'gb', capital: 'London' },
  { country: 'France', code: 'fr', capital: 'Paris' },
  { country: 'Germany', code: 'de', capital: 'Berlin' },
  { country: 'Italy', code: 'it', capital: 'Rome' },
  { country: 'Spain', code: 'es', capital: 'Madrid' },
  { country: 'Portugal', code: 'pt', capital: 'Lisbon' },
  { country: 'Netherlands', code: 'nl', capital: 'Amsterdam' },
  { country: 'Belgium', code: 'be', capital: 'Brussels' },
  { country: 'Switzerland', code: 'ch', capital: 'Bern' },
  { country: 'Austria', code: 'at', capital: 'Vienna' },
  { country: 'Sweden', code: 'se', capital: 'Stockholm' },
  { country: 'Norway', code: 'no', capital: 'Oslo' },
  { country: 'Denmark', code: 'dk', capital: 'Copenhagen' },
  { country: 'Finland', code: 'fi', capital: 'Helsinki' },
  { country: 'Ireland', code: 'ie', capital: 'Dublin' },
  { country: 'Poland', code: 'pl', capital: 'Warsaw' },
  { country: 'Czech Republic', code: 'cz', capital: 'Prague' },
  { country: 'Hungary', code: 'hu', capital: 'Budapest' },
  { country: 'Romania', code: 'ro', capital: 'Bucharest' },
  { country: 'Greece', code: 'gr', capital: 'Athens' },
  { country: 'Turkey', code: 'tr', capital: 'Ankara' },
  { country: 'Ukraine', code: 'ua', capital: 'Kyiv' },
  { country: 'Russia', code: 'ru', capital: 'Moscow' },
  { country: 'Iceland', code: 'is', capital: 'Reykjavik' },
  { country: 'Croatia', code: 'hr', capital: 'Zagreb' },
  { country: 'Serbia', code: 'rs', capital: 'Belgrade' },
  { country: 'Bulgaria', code: 'bg', capital: 'Sofia' },
  { country: 'Slovakia', code: 'sk', capital: 'Bratislava' },
  { country: 'Slovenia', code: 'si', capital: 'Ljubljana' },
  { country: 'Lithuania', code: 'lt', capital: 'Vilnius' },
  { country: 'Latvia', code: 'lv', capital: 'Riga' },
  { country: 'Estonia', code: 'ee', capital: 'Tallinn' },
  { country: 'Luxembourg', code: 'lu', capital: 'Luxembourg City' },
  { country: 'Malta', code: 'mt', capital: 'Valletta' },
  { country: 'Cyprus', code: 'cy', capital: 'Nicosia' },
  { country: 'Albania', code: 'al', capital: 'Tirana' },
  { country: 'North Macedonia', code: 'mk', capital: 'Skopje' },
  { country: 'Montenegro', code: 'me', capital: 'Podgorica' },
  { country: 'Bosnia and Herzegovina', code: 'ba', capital: 'Sarajevo' },
  { country: 'Moldova', code: 'md', capital: 'Chișinău' },
  { country: 'Georgia', code: 'ge', capital: 'Tbilisi' },
  { country: 'Armenia', code: 'am', capital: 'Yerevan' },
  { country: 'Azerbaijan', code: 'az', capital: 'Baku' },
  { country: 'Belarus', code: 'by', capital: 'Minsk' },
  // Americas
  { country: 'United States', code: 'us', capital: 'Washington, D.C.' },
  { country: 'Canada', code: 'ca', capital: 'Ottawa' },
  { country: 'Mexico', code: 'mx', capital: 'Mexico City' },
  { country: 'Brazil', code: 'br', capital: 'Brasília' },
  { country: 'Argentina', code: 'ar', capital: 'Buenos Aires' },
  { country: 'Colombia', code: 'co', capital: 'Bogotá' },
  { country: 'Chile', code: 'cl', capital: 'Santiago' },
  { country: 'Peru', code: 'pe', capital: 'Lima' },
  { country: 'Venezuela', code: 've', capital: 'Caracas' },
  { country: 'Ecuador', code: 'ec', capital: 'Quito' },
  { country: 'Cuba', code: 'cu', capital: 'Havana' },
  { country: 'Jamaica', code: 'jm', capital: 'Kingston' },
  { country: 'Trinidad and Tobago', code: 'tt', capital: 'Port of Spain' },
  { country: 'Costa Rica', code: 'cr', capital: 'San José' },
  { country: 'Panama', code: 'pa', capital: 'Panama City' },
  { country: 'Uruguay', code: 'uy', capital: 'Montevideo' },
  { country: 'Paraguay', code: 'py', capital: 'Asunción' },
  { country: 'Bolivia', code: 'bo', capital: 'La Paz' },
  { country: 'Guatemala', code: 'gt', capital: 'Guatemala City' },
  { country: 'Honduras', code: 'hn', capital: 'Tegucigalpa' },
  { country: 'El Salvador', code: 'sv', capital: 'San Salvador' },
  { country: 'Nicaragua', code: 'ni', capital: 'Managua' },
  { country: 'Haiti', code: 'ht', capital: 'Port-au-Prince' },
  { country: 'Dominican Republic', code: 'do', capital: 'Santo Domingo' },
  { country: 'Bahamas', code: 'bs', capital: 'Nassau' },
  { country: 'Barbados', code: 'bb', capital: 'Bridgetown' },
  { country: 'Guyana', code: 'gy', capital: 'Georgetown' },
  { country: 'Suriname', code: 'sr', capital: 'Paramaribo' },
  { country: 'Belize', code: 'bz', capital: 'Belmopan' },
  // Asia
  { country: 'China', code: 'cn', capital: 'Beijing' },
  { country: 'Japan', code: 'jp', capital: 'Tokyo' },
  { country: 'South Korea', code: 'kr', capital: 'Seoul' },
  { country: 'India', code: 'in', capital: 'New Delhi' },
  { country: 'Indonesia', code: 'id', capital: 'Jakarta' },
  { country: 'Thailand', code: 'th', capital: 'Bangkok' },
  { country: 'Vietnam', code: 'vn', capital: 'Hanoi' },
  { country: 'Philippines', code: 'ph', capital: 'Manila' },
  { country: 'Malaysia', code: 'my', capital: 'Kuala Lumpur' },
  { country: 'Singapore', code: 'sg', capital: 'Singapore' },
  { country: 'Pakistan', code: 'pk', capital: 'Islamabad' },
  { country: 'Bangladesh', code: 'bd', capital: 'Dhaka' },
  { country: 'Sri Lanka', code: 'lk', capital: 'Colombo' },
  { country: 'Nepal', code: 'np', capital: 'Kathmandu' },
  { country: 'Myanmar', code: 'mm', capital: 'Naypyidaw' },
  { country: 'Cambodia', code: 'kh', capital: 'Phnom Penh' },
  { country: 'Laos', code: 'la', capital: 'Vientiane' },
  { country: 'Mongolia', code: 'mn', capital: 'Ulaanbaatar' },
  { country: 'Saudi Arabia', code: 'sa', capital: 'Riyadh' },
  { country: 'United Arab Emirates', code: 'ae', capital: 'Abu Dhabi' },
  { country: 'Qatar', code: 'qa', capital: 'Doha' },
  { country: 'Kuwait', code: 'kw', capital: 'Kuwait City' },
  { country: 'Bahrain', code: 'bh', capital: 'Manama' },
  { country: 'Oman', code: 'om', capital: 'Muscat' },
  { country: 'Iraq', code: 'iq', capital: 'Baghdad' },
  { country: 'Iran', code: 'ir', capital: 'Tehran' },
  { country: 'Israel', code: 'il', capital: 'Jerusalem' },
  { country: 'Jordan', code: 'jo', capital: 'Amman' },
  { country: 'Lebanon', code: 'lb', capital: 'Beirut' },
  { country: 'Syria', code: 'sy', capital: 'Damascus' },
  { country: 'Yemen', code: 'ye', capital: "Sana'a" },
  { country: 'Afghanistan', code: 'af', capital: 'Kabul' },
  { country: 'Kazakhstan', code: 'kz', capital: 'Astana' },
  { country: 'Uzbekistan', code: 'uz', capital: 'Tashkent' },
  { country: 'Turkmenistan', code: 'tm', capital: 'Ashgabat' },
  { country: 'Tajikistan', code: 'tj', capital: 'Dushanbe' },
  { country: 'Kyrgyzstan', code: 'kg', capital: 'Bishkek' },
  // Oceania
  { country: 'Australia', code: 'au', capital: 'Canberra' },
  { country: 'New Zealand', code: 'nz', capital: 'Wellington' },
  { country: 'Fiji', code: 'fj', capital: 'Suva' },
  { country: 'Papua New Guinea', code: 'pg', capital: 'Port Moresby' },
  { country: 'Samoa', code: 'ws', capital: 'Apia' },
  { country: 'Tonga', code: 'to', capital: 'Nukuʻalofa' },
]

function getPoolForLevel(level) {
  const cfg = getFlagLevelConfig(level)
  return cfg.pool === 'africa' ? AFRICAN_FLAGS : WORLD_FLAGS
}

function generateRound(score, level) {
  const pool = getPoolForLevel(level)
  const cfg = getFlagLevelConfig(level)
  const answer = pool[Math.floor(Math.random() * pool.length)]
  const wrongs = pool.filter(f => f.code !== answer.code)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3)
  const all = [...wrongs, answer].sort(() => Math.random() - 0.5)
  const speed = Math.max(1.8, cfg.baseSpeed - Math.floor(score / 500) * 0.3)
  return {
    country: answer.country,
    answerCode: answer.code,
    capital: answer.capital,
    speed,
    flags: all.map((f, i) => ({
      id: Date.now() + i,
      code: f.code,
      country: f.country,
      capital: f.capital,
      correct: f.code === answer.code,
      left: 5 + (i * 23), // spread across 4 columns
      tapped: false,
    }))
  }
}

// ═══════════════════════════════════════════
// FLAGSTACK GAME
// ═══════════════════════════════════════════
export default function FlagStackGame() {
  const navigate = useNavigate()

  // Level progression
  const [level, setLevel] = useState(() => getStoredLevel())
  const levelCfg = getFlagLevelConfig(level)

  const [phase, setPhase] = useState('ready') // ready | playing | continue | gameover
  useGameMusic('flagstack', phase === 'playing')
  const [score, setScore] = useState(0)
  const [lives, setLives] = useState(3)
  const [streak, setStreak] = useState(0)
  const [bestStreak, setBestStreak] = useState(0)
  const [round, setRound] = useState(null)
  const [roundNum, setRoundNum] = useState(0)
  const [feedback, setFeedback] = useState(null) // null | 'correct' | 'wrong'
  const [tappedFlags, setTappedFlags] = useState(new Set())
  const [revealAll, setRevealAll] = useState(false) // shows correct flag on wrong answer
  const [roundDone, setRoundDone] = useState(false)
  const [coinsEarned, setCoinsEarned] = useState(0)
  const [xpEarned, setXpEarned] = useState(0)
  const feedbackTimer = useRef(null)
  const roundTimer = useRef(null)

  // Lock body scroll to prevent iOS rubber-band and viewport overflow
  useEffect(() => {
    const html = document.documentElement
    const body = document.body
    html.style.overflow = 'hidden'
    html.style.position = 'fixed'
    html.style.width = '100%'
    html.style.height = '100%'
    body.style.overflow = 'hidden'
    body.style.position = 'fixed'
    body.style.width = '100%'
    body.style.height = '100%'
    const preventZoom = (e) => { if (e.touches.length > 1) e.preventDefault() }
    document.addEventListener('touchmove', preventZoom, { passive: false })
    return () => {
      html.style.overflow = ''
      html.style.position = ''
      html.style.width = ''
      html.style.height = ''
      body.style.overflow = ''
      body.style.position = ''
      body.style.width = ''
      body.style.height = ''
      document.removeEventListener('touchmove', preventZoom)
    }
  }, [])

  // Start game
  function startGame() {
    setPhase('playing')
    setScore(0)
    setLives(levelCfg.lives)
    setStreak(0)
    setBestStreak(0)
    setRoundNum(0)
    setTappedFlags(new Set())
    setRevealAll(false)
    setRoundDone(false)
    setXpEarned(0)
    setCoinsEarned(0)
    nextRound(0)
  }

  function nextRound(currentScore) {
    const r = generateRound(currentScore, level)
    setRound(r)
    setRoundNum(n => n + 1)
    setTappedFlags(new Set())
    setRevealAll(false)
    setRoundDone(false)
  }

  // Finalize game: award XP, coins, submit score
  function finalizeGame(finalScore) {
    // Award XP
    try {
      const xpResult = addXP('COMPLETE_GAME')
      setXpEarned(prev => prev + (xpResult?.xpAdded || 100))
      if (finalScore >= 2000) addXP('FIRST_PERFECT_GAME')
    } catch {}
    // Award coins based on performance
    try {
      const pct = Math.min(100, Math.round((finalScore / Math.max(roundNum * 100, 1)) * 100))
      const coins = calculateGameReward(pct)
      if (coins > 0) {
        addCoins(coins, 'FlagStack game reward', { serverAwarded: true })
        setCoinsEarned(coins)
      }
    } catch {}
    // Submit to leaderboard
    try { autoSubmitScore({ gameType: 'flagstack', score: finalScore, maxScore: roundNum * 100, questionCount: roundNum }) } catch {}
    // Save to localStorage
    try {
      const prev = JSON.parse(localStorage.getItem('geoquiz_sessions') || '[]')
      prev.push({ date: new Date().toISOString(), score: finalScore, game: 'flagstack', rounds: roundNum })
      localStorage.setItem('geoquiz_sessions', JSON.stringify(prev.slice(-50)))
    } catch {}
    // Show continue modal instead of gameover
    setPhase('continue')
  }

  // Handle flag tap
  const handleTap = useCallback((flag) => {
    if (phase !== 'playing' || roundDone || tappedFlags.has(flag.id)) return

    setTappedFlags(prev => new Set(prev).add(flag.id))
    setRoundDone(true)

    if (flag.correct) {
      const pts = 100
      const newScore = score + pts
      setScore(newScore)
      setStreak(s => {
        const ns = s + 1
        setBestStreak(b => Math.max(b, ns))
        return ns
      })
      setFeedback('correct')
      try {
        playCorrect(); vibrateTap()
        const xpResult = addXP('CORRECT_ANSWER')
        setXpEarned(prev => prev + (xpResult?.xpAdded || 10))
      } catch {}

      clearTimeout(feedbackTimer.current)
      feedbackTimer.current = setTimeout(() => {
        setFeedback(null)
        nextRound(newScore)
      }, 800)
    } else {
      const newLives = lives - 1
      setLives(newLives)
      setStreak(0)
      setFeedback('wrong')
      setRevealAll(true) // Show the correct flag
      try { playWrong(); vibrateTap() } catch {}

      clearTimeout(feedbackTimer.current)
      feedbackTimer.current = setTimeout(() => {
        setFeedback(null)
        setRevealAll(false)
        if (newLives <= 0) {
          finalizeGame(score)
          try { if (score > 2000) playCelebration() } catch {}
        } else {
          nextRound(score)
        }
      }, 1500) // Longer delay so user can see correct answer
    }
  }, [phase, roundDone, tappedFlags, score, lives, level]) // eslint-disable-line

  // Flag missed (reached bottom)
  const handleMiss = useCallback(() => {
    if (phase !== 'playing' || roundDone) return
    setRoundDone(true)
    const newLives = lives - 1
    setLives(newLives)
    setStreak(0)
    setFeedback('wrong')
    setRevealAll(true) // Show the correct flag
    try { playWrong() } catch {}

    clearTimeout(feedbackTimer.current)
    feedbackTimer.current = setTimeout(() => {
      setFeedback(null)
      setRevealAll(false)
      if (newLives <= 0) {
        finalizeGame(score)
      } else {
        nextRound(score)
      }
    }, 1500) // Longer delay so user can see correct answer
  }, [phase, roundDone, lives, score]) // eslint-disable-line


  // ── Continue modal handlers ──
  const passed = score >= levelCfg.passScore

  async function syncLevelToDb(lvl) {
    try {
      if (!supabase) return
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user?.id) return
      await completeLevel(
        session.user.id,
        'flagstack',
        lvl,
        passed ? 1 : 0,
        1,
        []
      )
    } catch (e) {
      console.warn('Level sync failed (non-fatal):', e.message)
    }
  }

  function handleContinue() {
    const nextLevel = level + 1
    setStoredLevel(nextLevel)
    setLevel(nextLevel)
    syncLevelToDb(level)
    startGame()
  }

  function handleReplay() {
    syncLevelToDb(level)
    startGame()
  }

  // Cleanup
  useEffect(() => {
    return () => {
      clearTimeout(feedbackTimer.current)
      clearTimeout(roundTimer.current) // eslint-disable-line react-hooks/exhaustive-deps -- clear whichever timer is running when the game closes
    }
  }, [])

  // ── READY SCREEN ──
  if (phase === 'ready') {
 const poolName = levelCfg.pool === 'africa' ? ' African Flags' : ' World Flags'
    return (
      <section className="fs-ready">
        <div className="fs-ready-card glass glass-glow">
          <div className="fs-ready-icon"><FlagRegular /></div>
          <h1 className="fs-ready-title">FlagStack</h1>
          <p className="fs-ready-desc">
            Flags fall from the top. Tap the correct one before it reaches the bottom!
            Speed increases as you score. 3 misses = game over.
          </p>
          <div style={{ textAlign: 'center', marginBottom: '0.75rem' }}>
            <span style={{ color: '#a78bfa', fontWeight: 700, fontSize: '0.9rem' }}>Level {level}</span>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginLeft: '0.5rem' }}>{poolName}</span>
          </div>
          <div className="fs-ready-rules">
 <div className="fs-rule"><span className="fs-rule-icon"></span> Correct tap = +100 pts</div>
 <div className="fs-rule"><span className="fs-rule-icon"></span> Wrong tap = lose a life</div>
 <div className="fs-rule"><span className="fs-rule-icon"></span> Miss = lose a life</div>
 <div className="fs-rule"><span className="fs-rule-icon"></span> Speed increases over time</div>
 <div className="fs-rule"><span className="fs-rule-icon"></span> Pass: {levelCfg.passScore}+ pts</div>
          </div>
          <button className="fs-btn fs-btn-start" onClick={startGame}>
            <FlashRegular /> Start Level {level}
          </button>
          <Link to="/play" className="fs-btn fs-btn-outline">← Back to Games</Link>
        </div>
      </section>
    )
  }

  // ── Continue Modal ──
  if (phase === 'continue') {
    return (
      <GameContinueModal
        passed={passed}
        level={level}
        score={score}
        maxScore={Math.max(roundNum * 100, levelCfg.passScore)}
        correctCount={Math.floor(score / 100)}
        totalQuestions={roundNum}
        passThreshold={Math.ceil(levelCfg.passScore / 100)}
        gameTitle="FlagStack"
 gameEmoji=""
        xpEarned={xpEarned}
        coinsEarned={coinsEarned}
        onContinue={handleContinue}
        onReplay={handleReplay}
        onCancel={() => navigate('/play')}
      />
    )
  }

  // ── GAME OVER (legacy fallback) ──
  if (phase === 'gameover') {
    return (
      <section className="fs-gameover">
        <div className="fs-gameover-card glass glass-glow">
          <div className="fs-gameover-icon"><TrophyRegular /></div>
          <h2 className="fs-gameover-title">Game Over!</h2>
          <div className="fs-gameover-score">{score}<span> pts</span></div>
          <div className="fs-gameover-stats">
            <div className="fs-stat">
              <span className="fs-stat-value">{roundNum}</span>
              <span className="fs-stat-label">Rounds</span>
            </div>
            <div className="fs-stat">
 <span className="fs-stat-value"> {bestStreak}</span>
              <span className="fs-stat-label">Best Streak</span>
            </div>
            <div className="fs-stat">
              <span className="fs-stat-value">{Math.round(round?.speed * 10) / 10}s</span>
              <span className="fs-stat-label">Final Speed</span>
            </div>
            {coinsEarned > 0 && (
              <div className="fs-stat">
                <span className="fs-stat-value" style={{ color: '#eab308' }}>+{coinsEarned}</span>
                <span className="fs-stat-label">Coins</span>
              </div>
            )}
          </div>
          <div className="fs-gameover-actions">
            <button className="fs-btn fs-btn-start" onClick={startGame}>
              <PlayRegular /> Play Again
            </button>
            <Link to="/play" className="fs-btn fs-btn-outline"><HomeRegular /> Back to Games</Link>
          </div>
        </div>
      </section>
    )
  }

  // ── PLAYING ──
  return (
    <section className={`fs-game ${feedback ? 'fs-flash-' + feedback : ''}`}>
      {/* Header */}
      <div className="fs-header glass">
        <div className="fs-score"><FlashRegular /> {score}</div>
        <div className="fs-country">
          {round?.country}
          <span style={{ display: 'block', fontSize: '0.65rem', color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
            Capital: {round?.capital}
          </span>
        </div>
        <div className="fs-lives">
          {[...Array(levelCfg.lives)].map((_, i) => (
            <span key={i} className={`fs-heart ${i < lives ? 'fs-heart-alive' : 'fs-heart-dead'}`}>
 {i < lives ? '' : ''}
            </span>
          ))}
        </div>
      </div>

      {/* Streak */}
      {streak >= 3 && !revealAll && (
 <div className="fs-streak-badge"> {streak} streak!</div>
      )}

      {/* Game area */}
      <div className="fs-arena">
        {round?.flags.map(flag => {
          // Determine flag visual state
          let flagClass = ''
          if (revealAll) {
            // After wrong answer: highlight correct flag green, wrong tapped flag red
            if (flag.correct) flagClass = 'fs-flag-correct fs-flag-revealed'
            else if (tappedFlags.has(flag.id)) flagClass = 'fs-flag-wrong'
            else flagClass = 'fs-flag-dimmed'
          } else if (tappedFlags.has(flag.id)) {
            flagClass = flag.correct ? 'fs-flag-correct' : 'fs-flag-wrong'
          }

          return (
            <button
              key={flag.id}
              className={`fs-flag ${flagClass}`}
              style={{
                left: `${flag.left}%`,
                animationDuration: `${round.speed}s`,
                animationPlayState: revealAll ? 'paused' : 'running',
              }}
              onPointerDown={(e) => { e.preventDefault(); handleTap(flag) }}
              onAnimationEnd={() => {
                if (!tappedFlags.has(flag.id) && flag.correct) handleMiss()
              }}
            >
              <img
                src={`https://flagcdn.com/w80/${flag.code}.png`}
                alt={flag.country}
                className="fs-flag-img"
                draggable={false}
              />
              {revealAll && flag.correct && (
 <span className="fs-flag-label"> {flag.country}</span>
              )}
            </button>
          )
        })}
      </div>

      {/* Correct answer callout */}
      {revealAll && round && (
        <div className="fs-answer-callout glass">
          The correct flag was <strong>{round.country}</strong> (Capital: {round.capital})
        </div>
      )}

      {/* Round indicator */}
      <div className="fs-round-indicator glass-subtle">
        Lv.{level} · Round {roundNum}
      </div>
    </section>
  )
}
