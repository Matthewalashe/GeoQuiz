import { useState } from 'react'
import { DismissRegular, ArrowDownloadRegular, ShareRegular, LockClosedRegular, MapRegular, CheckmarkCircleFilled, ChevronRightRegular } from '@fluentui/react-icons'
import { worldStore } from '../store.js'
import { useEngine } from './engineContext.js'
import { STORIES, FIGURES, TRAILS } from '../game/stories.js'
import { LANDMARKS } from '../game/landmarks.js'
import { POSTCARDS, POSTCARD_BY_ID, album, setActiveTrail, trailProgress, activeTrail } from '../game/album.js'
import { downloadPostcard, creditLine } from './postcard.js'
import { Coins } from '../../components/Coins.jsx'

const LM = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]))
const canShareFiles = () => typeof navigator !== 'undefined' && !!navigator.canShare

/** The story behind a landmark: chapters, a timeline, the people involved and fun facts. */
export function StoryPanel({ landmarkId, compact = false }) {
  const st = STORIES[landmarkId]
  const [open, setOpen] = useState(!compact)
  if (!st) return null
  const owned = album().cards
  return (
    <div className="ww-story">
      {(open ? st.story : st.story.slice(0, 1)).map((p, i) => <p key={i}>{p}</p>)}
      {compact && !open && st.story.length > 1 && (
        <button className="ww-linkbtn" onClick={() => setOpen(true)}>Read the full story <ChevronRightRegular /></button>
      )}
      {open && st.timeline.length > 0 && (
        <ol className="ww-timeline">
          {st.timeline.map(([y, t]) => <li key={y + t}><b>{y}</b><span>{t}</span></li>)}
        </ol>
      )}
      {open && st.people.length > 0 && (
        <div className="ww-people">
          {st.people.map((fid) => {
            const f = FIGURES[fid]
            const have = owned[f.card]
            return (
              <div key={fid} className="ww-person">
                {have ? <img src={`/images/world/postcards/${f.card}.jpg`} alt="" loading="lazy" /> : <span className="ww-person-lock"><LockClosedRegular /></span>}
                <div><b>{f.name}</b><small>{f.role} · {f.years}</small></div>
              </div>
            )
          })}
        </div>
      )}
      {open && st.didYouKnow.length > 0 && (
        <div className="ww-dyk"><span className="ww-eyebrow">Did you know?</span>{st.didYouKnow.map((d) => <p key={d}>{d}</p>)}</div>
      )}
    </div>
  )
}

/** Newly earned postcards, shown at the end of a quiz or trail. */
export function UnlockStrip({ cards, onOpen }) {
  if (!cards?.length) return null
  return (
    <div className="ww-unlock">
      <div className="ww-eyebrow">New postcard{cards.length > 1 ? 's' : ''} for your album{cards.milestone ? <> · album milestone <Coins n={cards.milestone} sign="+" /></> : ''}</div>
      <div className="ww-unlock-row">
        {cards.map((c) => (
          <button key={c.id} className="ww-unlock-card" onClick={() => onOpen(c)}>
            <img src={c.image} alt="" />
            <span>{c.title}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** A single postcard, full size, with its story and download / share actions. */
export function PostcardViewer({ card, onClose }) {
  const [busy, setBusy] = useState(false)
  const owned = album().cards[card.id]
  const fig = card.figure ? FIGURES[card.figure] : null
  const save = async (share) => {
    setBusy(true)
    try { await downloadPostcard(card, { collectedOn: owned, share }) } finally { setBusy(false) }
  }
  return (
    <div className="ww-modal ww-modal--top" onPointerDown={(e) => e.stopPropagation()}>
      <div className="ww-card ww-postcard-view">
        <div className="ww-postcard">
          <img src={card.image} alt={card.title} />
          <div className="ww-postcard-stamp"><span>₦</span>WANDA<br />WORLD</div>
        </div>
        <div className="ww-card-head" style={{ marginTop: 14 }}>
          <div>
            <div className="ww-eyebrow">{card.kind === 'people' ? 'People of Lagos' : card.kind === 'archive' ? 'From the archive' : 'Places'}{owned ? ` · collected ${owned}` : ''}</div>
            <h2 className="ww-head">{card.title}</h2>
          </div>
          <button className="ww-btn ww-btn--icon" onClick={onClose} aria-label="Close"><DismissRegular /></button>
        </div>
        <p className="ww-postcard-caption">{card.caption}</p>
        {fig && <div className="ww-story">{fig.bio.map((p) => <p key={p}>{p}</p>)}</div>}
        {card.landmark && card.kind === 'place' && <StoryPanel landmarkId={card.landmark} compact />}
        <a className="ww-credit" href={card.credit.source} target="_blank" rel="noreferrer">{creditLine(card.credit)}</a>
        <div className="ww-card-foot">
          <span className="ww-reward">{owned ? 'Yours to keep' : card.hint}</span>
          {owned && (
            <div style={{ display: 'flex', gap: 8 }}>
              {canShareFiles() && <button className="ww-btn" disabled={busy} onClick={() => save(true)}><ShareRegular /> Share</button>}
              <button className="ww-btn ww-btn--primary" disabled={busy} onClick={() => save(false)}><ArrowDownloadRegular /> Download</button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const TABS = [['all', 'All'], ['place', 'Places'], ['people', 'People'], ['archive', 'Archive']]

/** The postcard album: every collectible, owned ones in colour. */
export function Album({ onClose }) {
  const [tab, setTab] = useState('all')
  const [view, setView] = useState(null)
  const owned = album().cards
  const list = POSTCARDS.filter((c) => tab === 'all' || c.kind === tab)
  const have = POSTCARDS.filter((c) => owned[c.id]).length
  return (
    <div className="ww-sheet" onPointerDown={(e) => e.stopPropagation()}>
      <div className="ww-sheet-head">
        <div>
          <div className="ww-eyebrow">Wanda World</div>
          <h2 className="ww-head">Postcard album</h2>
          <div className="ww-album-progress"><div style={{ width: `${(have / POSTCARDS.length) * 100}%` }} /></div>
          <small className="ww-muted">{have} of {POSTCARDS.length} collected · finish station quizzes and story trails to earn more</small>
        </div>
        <button className="ww-btn ww-btn--icon" onClick={onClose} aria-label="Close album"><DismissRegular /></button>
      </div>
      <div className="ww-tabs">
        {TABS.map(([id, label]) => <button key={id} className={`ww-btn ww-chip ${tab === id ? 'ww-btn--active' : ''}`} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <div className="ww-album-grid">
        {list.map((c) => {
          const got = !!owned[c.id]
          return (
            <button key={c.id} className={`ww-album-card ${got ? '' : 'ww-album-card--locked'}`} onClick={() => setView(c)}>
              <img src={c.image} alt="" loading="lazy" />
              {!got && <span className="ww-album-lock"><LockClosedRegular /></span>}
              <span className="ww-album-title">{c.title}</span>
              {!got && <small>{c.hint}</small>}
            </button>
          )
        })}
      </div>
      {view && <PostcardViewer card={view} onClose={() => setView(null)} />}
    </div>
  )
}

/** Story trails: pick a route; the HUD then guides you stop by stop. */
export function TrailsPanel({ onClose }) {
  const engine = useEngine()
  const current = activeTrail()?.id
  const [, force] = useState(0)
  const start = (id) => {
    setActiveTrail(id)
    engine.mode?.refreshTrail?.()
    force((n) => n + 1)
    onClose()
  }
  return (
    <div className="ww-sheet" onPointerDown={(e) => e.stopPropagation()}>
      <div className="ww-sheet-head">
        <div>
          <div className="ww-eyebrow">Story trails</div>
          <h2 className="ww-head">Walk through Lagos history</h2>
          <small className="ww-muted">Visit each stop in order to hear its chapter. Finish a trail for coins and a special postcard.</small>
        </div>
        <button className="ww-btn ww-btn--icon" onClick={onClose} aria-label="Close trails"><DismissRegular /></button>
      </div>
      <div className="ww-trails">
        {TRAILS.map((t) => {
          const p = trailProgress(t.id)
          const card = POSTCARD_BY_ID[t.card]
          return (
            <div key={t.id} className={`ww-trail ${current === t.id ? 'ww-trail--active' : ''}`}>
              {card && <img src={card.image} alt="" loading="lazy" />}
              <div className="ww-trail-body">
                <h3 className="ww-head">{t.name} {p.done && <CheckmarkCircleFilled style={{ color: 'var(--good)' }} />}</h3>
                <p>{t.blurb}</p>
                <ol className="ww-trail-stops">
                  {t.stops.map((s, i) => <li key={s} className={i < p.visited.length ? 'done' : ''}>{LM[s]?.name}</li>)}
                </ol>
                <div className="ww-card-foot" style={{ marginTop: 10 }}>
                  <span className="ww-reward"><Coins n={t.reward} sign="+" /> · postcard</span>
                  {p.done ? <span className="ww-muted">Completed</span>
                    : current === t.id ? <span className="ww-muted">In progress — {p.visited.length}/{t.stops.length}</span>
                      : <button className="ww-btn ww-btn--primary" onClick={() => start(t.id)}><MapRegular /> {p.visited.length ? 'Continue' : 'Start trail'}</button>}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Shown when the player reaches the next stop of a story trail. */
export function ChapterCard({ chapter }) {
  const engine = useEngine()
  const [view, setView] = useState(null)
  const close = () => worldStore.set({ chapter: null })
  const quizHere = () => { close(); engine.mode?.startQuiz?.(chapter.landmark) }
  return (
    <div className="ww-modal" onPointerDown={(e) => e.stopPropagation()}>
      <div className="ww-card" style={{ borderTop: `4px solid ${chapter.color}` }}>
        <div className="ww-card-head">
          <div>
            <div className="ww-eyebrow">{chapter.trail.name} · chapter {chapter.chapter} of {chapter.total}</div>
            <h2 className="ww-head">{chapter.name}</h2>
          </div>
          <button className="ww-btn ww-btn--icon" onClick={close} aria-label="Close"><DismissRegular /></button>
        </div>
        <StoryPanel landmarkId={chapter.landmark} compact />
        {chapter.completed && <div className="ww-fact">🎉 Trail complete! <Coins n={chapter.reward} sign="+" /></div>}
        <UnlockStrip cards={chapter.cards} onOpen={setView} />
        <div className="ww-card-foot">
          <button className="ww-btn" onClick={quizHere}>Take the quiz here</button>
          <button className="ww-btn ww-btn--primary" onClick={close}>{chapter.completed ? 'Finish' : 'Next stop'}</button>
        </div>
      </div>
      {view && <PostcardViewer card={view} onClose={() => setView(null)} />}
    </div>
  )
}

export { POSTCARD_BY_ID }
