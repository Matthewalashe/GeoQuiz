import { useEffect, useRef, useState } from 'react'
import { DismissRegular, SearchRegular } from '@fluentui/react-icons'
import { STICKERS, gifsAvailable, searchGifs } from '../lib/media.js'
import './mediaPicker.css'

const GIF_TOPICS = ['Happy', 'Thank you', 'LOL', 'Wow', 'Yes', 'Dance', 'Sad', 'Love', 'Clap', 'Hungry']

/**
 * GIFs and stickers, in a sheet like X and WhatsApp. onPick({ type, url, w, h, label }).
 * `only` limits it to 'gif' or 'sticker'.
 */
export default function MediaPicker({ onPick, onClose, only }) {
  const tabs = only ? [only] : ['gif', 'sticker']
  const [tab, setTab] = useState(tabs[0] === 'gif' && !gifsAvailable() && !only ? 'sticker' : tabs[0])
  const [q, setQ] = useState('')
  const [gifs, setGifs] = useState(null)
  const timer = useRef(null)
  const abort = useRef(null)

  useEffect(() => {
    if (tab !== 'gif' || !gifsAvailable()) return
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      abort.current?.abort()
      abort.current = new AbortController()
      setGifs(await searchGifs(q, { signal: abort.current.signal }))
    }, q ? 350 : 0)
    return () => clearTimeout(timer.current)
  }, [q, tab])

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const pick = (m) => { onPick({ type: m.type, url: m.url, w: m.w, h: m.h, label: m.label }); onClose() }

  return (
    <div className="mp-scrim" onClick={onClose}>
      <div className="mp" role="dialog" aria-modal="true" aria-label="GIFs and stickers" onClick={(e) => e.stopPropagation()}>
        <header className="mp-top">
          {tabs.length > 1 ? (
            <div className="mp-tabs" role="tablist">
              <button role="tab" aria-selected={tab === 'gif'} className={tab === 'gif' ? 'on' : ''} onClick={() => setTab('gif')}>GIFs</button>
              <button role="tab" aria-selected={tab === 'sticker'} className={tab === 'sticker' ? 'on' : ''} onClick={() => setTab('sticker')}>Stickers</button>
            </div>
          ) : <b>{tab === 'gif' ? 'GIFs' : 'Stickers'}</b>}
          <button type="button" className="mp-x" aria-label="Close" onClick={onClose}><DismissRegular /></button>
        </header>

        {tab === 'gif' && (
          gifsAvailable() ? (
            <>
              <label className="mp-search"><SearchRegular /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search GIFs" autoFocus /></label>
              {!q && <div className="mp-topics">{GIF_TOPICS.map((t) => <button key={t} type="button" onClick={() => setQ(t)}>{t}</button>)}</div>}
              <div className="mp-gifs">
                {gifs === null ? Array.from({ length: 8 }, (_, i) => <span key={i} className="mp-skel" />)
                  : gifs.length === 0 ? <p className="mp-empty">No GIFs found. Try another word.</p>
                    : gifs.map((g) => (
                      <button key={g.url} type="button" className="mp-gif" onClick={() => pick(g)} aria-label={g.label}
                        style={{ aspectRatio: g.w && g.h ? `${g.w} / ${g.h}` : '1' }}>
                        <img src={g.preview} alt="" loading="lazy" />
                      </button>
                    ))}
              </div>
              <small className="mp-credit">Powered by Tenor</small>
            </>
          ) : <p className="mp-empty">GIFs are switching on soon. Try a sticker for now.</p>
        )}

        {tab === 'sticker' && (
          <div className="mp-stickers">
            {STICKERS.map((s) => (
              <button key={s.id} type="button" className="mp-sticker" onClick={() => pick(s)} aria-label={s.label} title={s.label}>
                <img src={s.url} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/** A GIF or sticker in a comment, message or update, with its space kept before it loads. */
export function MediaView({ media, max = 260 }) {
  if (!media?.url) return null
  const sticker = media.type === 'sticker'
  const card = media.type === 'card' // a greeting card from Wanda: a picture, no GIF label
  const ratio = media.w && media.h ? `${media.w} / ${media.h}` : sticker ? '1' : '4 / 3'
  return (
    <span className={`mdv ${sticker ? 'mdv--sticker' : card ? 'mdv--gif mdv--card' : 'mdv--gif'}`} style={{ aspectRatio: ratio, maxWidth: sticker ? Math.min(max, 150) : max }}>
      <img src={media.url} alt={media.label || (sticker ? 'Sticker' : card ? 'Card' : 'GIF')} loading="lazy" decoding="async" />
      {!sticker && !card && <i className="mdv-tag">GIF</i>}
    </span>
  )
}
