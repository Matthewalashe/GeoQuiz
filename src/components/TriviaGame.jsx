import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  SparkleRegular, CityRegular, CameraRegular, FlagRegular, EarthRegular, GlobeRegular, LightbulbRegular, BeakerRegular, HistoryRegular, BookOpenRegular,
} from '@fluentui/react-icons'
import { LANDMARK_TRIVIA, LAGOS_PLACES } from '../lib/lagosPlaces.js'
import { unlockCards } from '../data/landmarks/album.js'
import { playCorrect, playWrong, playTick, vibrate } from '../engine/audio.js'
import { addXP } from '../engine/xp.js'
import { finishGame } from '../engine/gameRewards.js'
import { getTriviaPacks } from '../lib/cms.js'
import { getQuestions } from '../engine/questionBank.js'
import { DEEP_TRIVIA } from '../data/questions-deep.js'
import { orderRound } from '../lib/rounds.js'
import { completeLevel } from '../lib/gameService.js'
import { supabase } from '../lib/supabase.js'
import { useGameMusic } from '../engine/useGameMusic.js'
import { syncSeen, markSeen, pickFresh } from '../lib/seen.js'
import { bankPick } from '../lib/bank.js'
import { img } from '../lib/imageOptimizer.js'
import { GameHud, QuitDialog, AnswerOptions, NextBar, GameLobby, ChoiceCard, GameLoading, GameError, RoundEnd } from './games/kit.jsx'
import Leaderboard from './Leaderboard.jsx'

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ── Levels ──
const LEVEL_KEY = 'wanda_trivia_level'
const getStoredLevel = () => parseInt(localStorage.getItem(LEVEL_KEY) || '1', 10)
const setStoredLevel = (level) => localStorage.setItem(LEVEL_KEY, String(level))
function levelConfig(level) {
  const questionsPerRound = 10
  if (level <= 5) return { passThreshold: 6, questionsPerRound, timerSecs: 20 }
  if (level <= 15) return { passThreshold: 7, questionsPerRound, timerSecs: 15 }
  return { passThreshold: 8, questionsPerRound, timerSecs: 12 }
}
const POINTS_MAX = 150 // a fast right answer

// Quick play pulls fresh questions from the question bank
// Quick play: curated questions with a story behind every answer (questions-deep.js and the
// Lagos landmarks); "World" adds flags, capitals and general knowledge from the question bank.
const QUICK = [
  { id: 'mixed', label: 'Naija mix', desc: 'Every topic, from easy to hard', icon: <SparkleRegular />, cats: null },
  { id: 'lagos', label: 'Lagos landmarks', desc: 'Real photos. Win the postcard for your album', icon: <CityRegular /> },
  { id: 'travel', label: 'Trips and wonders', desc: 'Waterfalls, museums and festivals across the states', icon: <EarthRegular />, cats: ['travel'] },
  { id: 'now', label: 'Nigeria now', desc: 'The last few years: politics, money, music, film and sport', icon: <SparkleRegular />, cats: ['now'] },
  { id: 'politics', label: 'Power and rights', desc: 'How Nigeria is governed, your vote and the fights for democracy', icon: <FlagRegular />, cats: ['politics'] },
  { id: 'history', label: 'History and heroes', desc: 'Empires, independence and the people who shaped Nigeria', icon: <HistoryRegular />, cats: ['history', 'heroes', 'politics'] },
  { id: 'culture', label: 'Culture, gods and food', desc: 'Orishas, festivals, dress, language and the kitchen', icon: <FlagRegular />, cats: ['culture', 'folklore', 'food'] },
  { id: 'arts', label: 'Music, film and books', desc: 'Afrobeat to Nollywood, Achebe to Adichie', icon: <BookOpenRegular />, cats: ['music', 'film', 'literature', 'arts'] },
  { id: 'sport', label: 'Sport', desc: 'Eagles, Falcons, Olympians and champions', icon: <LightbulbRegular />, cats: ['sport'] },
  { id: 'science', label: 'Science and money', desc: 'Inventors, satellites, oil and the naira', icon: <BeakerRegular />, cats: ['science', 'economy'] },
  { id: 'places', label: 'Places in Nigeria', desc: 'Rivers, rocks, cities and parks across the 36 states', icon: <EarthRegular />, cats: ['places'] },
  { id: 'africa', label: 'Africa', desc: 'Kingdoms, wonders and leaders of the continent', icon: <GlobeRegular />, cats: ['africa'] },
  { id: 'geography', label: 'World', desc: 'Flags, capitals and general knowledge', icon: <GlobeRegular />, bank: true },
]
const cleanLabel = (s) => String(s || '').replace(/^[^\p{L}\p{N}]+/u, '').trim() // CMS labels may start with an emoji

export default function TriviaGame() {
  const navigate = useNavigate()
  const [level, setLevel] = useState(() => getStoredLevel())
  const cfg = levelConfig(level)

  // curated packs from the CMS
  const [packs, setPacks] = useState({})
  const [cmsLoading, setCmsLoading] = useState(true)
  const [error, setError] = useState(null)
  function fetchPacks() {
    getTriviaPacks().then(({ data, error: e }) => {
      if (e) { setError(typeof e === 'string' ? e : 'Trivia packs didn’t load.'); setCmsLoading(false); return }
      setPacks(data || {})
      setCmsLoading(false)
    })
  }
  useEffect(() => { fetchPacks() }, [])
  const packList = Object.values(packs)

  const [source, setSource] = useState(null) // { quick: id } | { pack: id | 'all' }
  const [started, setStarted] = useState(false)
  useGameMusic('trivia', started)
  const [questions, setQuestions] = useState([])
  const [idx, setIdx] = useState(0)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [timer, setTimer] = useState(cfg.timerSecs)
  const [phase, setPhase] = useState('playing') // playing | answered | end
  const [picked, setPicked] = useState(null)
  const [results, setResults] = useState([])
  const [earnedXP, setEarnedXP] = useState(0)
  const [quitting, setQuitting] = useState(false)
  const [fetching, setFetching] = useState(false)
  const intervalRef = useRef(null)

  async function questionsFor(src, lvl) {
    const n = levelConfig(lvl).questionsPerRound
    const quick = QUICK.find((x) => x.id === src.quick)
    await syncSeen() // the account's history, so no question comes back on a new phone
    if (quick && !quick.bank) {
      // curated: fresh questions first, ordered easy → hard with the topics mixed
      const local = quick.id === 'lagos' ? LANDMARK_TRIVIA
        : quick.cats ? DEEP_TRIVIA.filter((r) => quick.cats.includes(r.category)) : [...DEEP_TRIVIA, ...LANDMARK_TRIVIA]
      // plus questions from the growing bank (Wikidata), unseen ones only
      const bankCats = quick.id === 'lagos' || quick.id === 'now' || quick.id === 'travel' ? [] : quick.cats
      const bank = bankCats && !bankCats.length ? [] : await bankPick(n * 3, bankCats).catch(() => [])
      const pool = [...local, ...bank]
      return orderRound(pickFresh(pool, n)).map((r) => {
        const options = shuffle(r.options) // stored with the answer first
        return {
          q: r.question, options, ans: options.indexOf(r.correct), fact: r.funFact || '', image: r.image || null, _id: r.id,
          tag: r.categoryLabel || (r.place ? 'Lagos landmarks' : null), card: r.place ? LAGOS_PLACES.find((p) => p.id === r.place)?.card : null,
        }
      })
    }
    if (src.quick) {
      const raw = (await getQuestions({ count: n * 5, category: src.quick })).filter((r) => r.options?.includes(r.correct))
      return pickFresh(raw, n, (r) => r.id || r.question).map((r) => ({ q: r.question, options: r.options, ans: r.options.indexOf(r.correct), fact: r.funFact || '', image: r.image || null, _id: r.id || r.question }))
    }
    const pool = src.pack === 'all' ? packList.flatMap((p) => p.questions) : (packs[src.pack]?.questions || [])
    return pickFresh(pool, n, (q) => q._id || q.q).map((q, i) => ({ ...q, _id: q._id || q.q || `trivia-${i}` }))
  }

  async function begin(src, lvl = level) {
    setFetching(true)
    try {
      const qs = await questionsFor(src, lvl)
      if (!qs.length) throw new Error('No questions here yet. Try another category.')
      setSource(src)
      setQuestions(qs)
      setIdx(0); setScore(0); setStreak(0); setResults([]); setPicked(null)
      setEarnedXP(0)
      setTimer(levelConfig(lvl).timerSecs)
      setPhase('playing'); setStarted(true)
    } catch (e) {
      setError(e.message || 'Questions didn’t load. Check your connection.')
    }
    setFetching(false)
  }

  // /trivia?play=mixed starts a round straight away (from the daily question's "Continue")
  const [params] = useSearchParams()
  const autoPlay = useRef(params.get('play'))
  useEffect(() => {
    const id = autoPlay.current
    autoPlay.current = null
    if (id && QUICK.some((x) => x.id === id && !x.bank)) begin({ quick: id })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // a question counts as seen the moment it is shown, even if the round is abandoned
  useEffect(() => {
    if (started && questions[idx]?._id) markSeen([questions[idx]._id])
  }, [started, idx, questions])

  // countdown for the current question
  const timeUp = useRef(null)
  useEffect(() => {
    timeUp.current = () => {
      playWrong(); vibrate([30, 50, 30])
      setStreak(0)
      setResults((r) => [...r, { correct: false, pts: 0 }])
      setPhase('answered')
    }
  })
  useEffect(() => {
    if (!started || phase !== 'playing') return
    intervalRef.current = setInterval(() => {
      setTimer((t) => {
        if (t <= 1) { clearInterval(intervalRef.current); timeUp.current?.(); return 0 }
        if (t <= 5) playTick()
        return t - 1
      })
    }, 1000)
    return () => clearInterval(intervalRef.current)
  }, [idx, phase, started])

  const q = questions[idx]

  function answer(i) {
    if (phase !== 'playing') return
    clearInterval(intervalRef.current)
    setPicked(i)
    if (i === q.ans) {
      const pts = Math.min(POINTS_MAX, Math.max(10, Math.round((timer / cfg.timerSecs) * POINTS_MAX)))
      playCorrect(); vibrate([50])
      setScore((s) => s + pts)
      setStreak((s) => s + 1)
      setResults((r) => [...r, { correct: true, pts }])
      const gained = (addXP('CORRECT_ANSWER')?.xpAdded || 0) + (addXP('GAME_CORRECT', pts / 10)?.xpAdded || 0)
      setEarnedXP((x) => x + gained)
      if (q.card) unlockCards([q.card]) // landmark questions collect the place's postcard
    } else {
      playWrong(); vibrate([30, 50, 30])
      setStreak(0)
      setResults((r) => [...r, { correct: false, pts: 0 }])
    }
    setPhase('answered')
  }

  function next() {
    if (idx + 1 < questions.length) {
      setIdx((n) => n + 1); setPicked(null); setTimer(cfg.timerSecs); setPhase('playing')
      return
    }
    const correct = results.filter((r) => r.correct).length
    const max = questions.length * POINTS_MAX
    const win = addXP('GAME_WIN', score > max * 0.6 ? 2 : score > max * 0.3 ? 1 : 0.5)
    setEarnedXP((x) => x + (win?.xpAdded || 0))
    finishGame({ game: 'trivia', score, maxScore: max, correct, total: questions.length, label: 'Trivia' })
    syncLevel(level, correct)
    setPhase('end')
  }

  async function syncLevel(lvl, correct) {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user?.id) return
      await completeLevel(session.user.id, 'trivia', lvl, correct, questions.length,
        results.map((r, i) => ({ question_id: questions[i]?._id || String(i), was_correct: r.correct })))
    } catch { /* progress saves next time */ }
  }

  const correctCount = results.filter((r) => r.correct).length
  const passed = correctCount >= cfg.passThreshold

  if (cmsLoading) return <GameLoading text="Loading trivia…" />
  if (error && !started) return <GameError message={error} onRetry={() => { setError(null); setCmsLoading(true); fetchPacks() }} onBack={() => navigate('/play')} />

  if (!started) {
    return (
      <GameLobby title="Trivia" subtitle="Beat the clock, or name the place in the photo." accent="#F5C518" level={level}
        cover="/images/postcards/egungun-festival.png" onBack={() => navigate('/play')}
        footer={packList.length > 0 && (
          <button type="button" className="ui-btn ui-btn--gold" disabled={!source?.pack || fetching} onClick={() => begin(source)}>
            {fetching ? 'Loading…' : source?.pack ? `Play level ${level}` : 'Pick a pack or a quick category'}
          </button>
        )}>
        <h3>Quick play</h3>
        <div className="gk-choices">
          <ChoiceCard icon={<CameraRegular />} label="Photos" desc="Name the place in the picture" disabled={fetching} onClick={() => navigate('/postcards')} />
          {QUICK.map((c) => (
            <ChoiceCard key={c.id} icon={c.icon} label={c.label} desc={c.desc} disabled={fetching} onClick={() => begin({ quick: c.id })} />
          ))}
        </div>
        {packList.length > 0 && (
          <>
            <h3>Curated packs</h3>
            <div className="gk-choices">
              <ChoiceCard icon={<BookOpenRegular />} label="All packs" desc="A mix from every pack" meta={`${packList.reduce((s, p) => s + p.questions.length, 0)} questions`}
                active={source?.pack === 'all'} onClick={() => setSource({ pack: 'all' })} />
              {packList.map((p) => (
                <ChoiceCard key={p.id} icon={<BookOpenRegular />} label={cleanLabel(p.label)} desc={p.desc} meta={`${p.questions.length} questions`}
                  active={source?.pack === p.id} onClick={() => setSource({ pack: p.id })} />
              ))}
            </div>
          </>
        )}
        <Leaderboard isEmbedded game="trivia" />
      </GameLobby>
    )
  }

  if (phase === 'end') {
    return (
      <RoundEnd title="Trivia" passed={passed} level={level} score={score} maxScore={questions.length * POINTS_MAX}
        correct={correctCount} total={questions.length} passThreshold={cfg.passThreshold} xp={earnedXP}
        onContinue={() => { const n = level + 1; setStoredLevel(n); setLevel(n); begin(source, n) }}
        onReplay={() => begin(source, level)}
        onExit={() => navigate('/play')} />
    )
  }

  const good = picked === q.ans
  return (
    <section className="gk-screen">
      <GameHud title="Trivia" level={level} index={phase === 'answered' ? idx + 1 : idx} total={questions.length}
        score={score} streak={streak} timeLeft={timer} timeMax={cfg.timerSecs} onExit={() => setQuitting(true)} />
      <div className="gk-body">
        <div className="gk-question">
          <small>Question {idx + 1}{q.tag ? ` · ${q.tag}` : ''}</small>
          {q.image && <img className="gk-question-img" src={img(q.image, 480)} alt="" />}
          <h2>{q.q}</h2>
        </div>
        <AnswerOptions options={q.options} correct={q.ans} picked={picked} revealed={phase === 'answered'} onPick={answer} />
        {phase === 'answered' && (
          <NextBar good={good}
            headline={good ? `Right! +${results[results.length - 1]?.pts || 0}` : picked === null ? 'Time’s up' : `It’s ${q.options[q.ans]}`}
            fact={q.fact}
            label={idx + 1 >= questions.length ? 'Results' : 'Next'}
            onNext={next} />
        )}
      </div>
      <QuitDialog open={quitting} summary={`${results.length} of ${questions.length} answered, ${score} points. This round won’t count.`}
        onStay={() => setQuitting(false)} onQuit={() => navigate('/play')} />
    </section>
  )
}
