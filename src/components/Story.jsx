/**
 * A Magazine story (/things-to-do/:slug), laid out like a news feature: kicker, headline and date,
 * then the photo, a bold opening line, short paragraphs with photos, each stop as a link to the place on
 * Wanda, and a short "Plan it" card at the end. Sources stay in the data, never on the page.
 */
import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ChevronRightRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { STORIES, storyBySlug } from '../data/stories.js'
import { img } from '../lib/imageOptimizer.js'
import SEO from './SEO.jsx'
import './stories.css'

const SITE = 'https://visitnaija.online'
const abs = (u) => (/^https?:/.test(u) ? u : `${SITE}${u}`)
const longDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })

/** A story in a list: photo, kicker and headline. */
export function StoryRow({ s }) {
  return (
    <Link to={`/things-to-do/${s.slug}`} className="st-row">
      <span className="st-row-text"><small>{s.kicker}</small><b>{s.title}</b></span>
      <span className="st-row-img"><img src={img(s.cover, 240)} alt="" loading="lazy" decoding="async" /></span>
    </Link>
  )
}

/** A story in a row of cards: Home and Things to do. */
export function StoryCard({ s }) {
  return (
    <Link to={`/things-to-do/${s.slug}`} className="st-card">
      <span className="st-card-img"><img src={img(s.cover, 480)} alt="" loading="lazy" decoding="async" /></span>
      <small>{s.kicker}</small>
      <b>{s.title}</b>
    </Link>
  )
}

/** The lead story: a big photo, then the words under it. */
export function StoryLead({ s }) {
  return (
    <Link to={`/things-to-do/${s.slug}`} className="st-lead">
      <span className="st-lead-img"><img src={img(s.cover, 1200)} alt={s.coverAlt} fetchPriority="high" /></span>
      <small>{s.kicker}</small>
      <b>{s.title}</b>
      <span className="st-lead-dek">{s.dek}</span>
    </Link>
  )
}

/** Short paragraphs, like a news site: a long paragraph becomes pairs of sentences (no lookbehind: iOS 15). */
function short(text) {
  const parts = String(text).match(/[^.!?]+(?:[.!?]+["”’)]*|$)\s*/g) || [text]
  const out = []
  for (const x of parts.map((t) => t.trim()).filter(Boolean)) {
    const last = out[out.length - 1]
    if (last && last.n < 2 && last.t.length + x.length < 260) { last.t += ` ${x}`; last.n += 1 } else out.push({ t: x, n: 1 })
  }
  return out.map((o) => o.t)
}

// Photos for the place and event cards in a story, fetched once: { 'p:id': url, 'e:slug': url }.
function useThumbs(body) {
  const [thumbs, setThumbs] = useState({})
  useEffect(() => {
    if (!supabase) return undefined
    let live = true
    const places = body.filter((b) => b.place).map((b) => b.place)
    const events = body.filter((b) => b.event).map((b) => b.event)
    Promise.all([
      places.length ? supabase.from('cms_listings').select('id, photo, photos').in('id', places) : { data: [] },
      events.length ? supabase.from('events').select('slug, image_url').in('slug', events) : { data: [] },
    ]).then(([p, e]) => {
      if (!live) return
      const out = {}
      for (const r of p.data || []) { const u = r.photos?.[0] || r.photo; if (u) out[`p:${r.id}`] = u }
      for (const r of e.data || []) if (r.image_url) out[`e:${r.slug}`] = r.image_url
      setThumbs(out)
    }).catch(() => {})
    return () => { live = false }
  }, [body])
  return thumbs
}

function Stop({ to, kind, name, meta, photo, cta }) {
  return (
    <Link to={to} className={`st-stop st-stop--${kind}`}>
      {photo && <span className="st-stop-img"><img src={img(photo, 240)} alt="" loading="lazy" decoding="async" /></span>}
      <span className="st-stop-txt">
        <small className="st-stop-kind">{kind === 'event' ? 'Event' : 'Place'}</small>
        <b>{name}</b>
        {meta && <small>{meta}</small>}
      </span>
      <span className="st-stop-cta">{cta}<ChevronRightRegular aria-hidden="true" /></span>
    </Link>
  )
}

// X's mark, drawn plainly so the card reads like the post it quotes.
const XMark = () => <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.8-6.3L6.4 22H3.3l7.3-8.3L1 2h6.3l4.4 5.8L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z" /></svg>

/** A social post, set like a screenshot of it: who, handle, the words, the date, and a way to open it. */
function Post({ b }) {
  const body = (
    <>
      <header className="st-post-head">
        <span className="st-post-av" aria-hidden="true">{b.name[0]}</span>
        <span className="st-post-who"><b>{b.name}</b><small>@{b.handle}</small></span>
        <span className="st-post-mark">{b.post === 'x' ? <XMark /> : null}</span>
      </header>
      <p className="st-post-text">{b.text.split('\n').map((l, i) => <span key={i}>{l}</span>)}</p>
      <footer className="st-post-foot"><time>{b.date}</time>{b.url && <span>{b.media ? 'Watch on X' : 'View on X'}</span>}</footer>
    </>
  )
  return b.url
    ? <a className="st-post" href={b.url} target="_blank" rel="noopener noreferrer">{body}</a>
    : <blockquote className="st-post">{body}</blockquote>
}

function Block({ b, thumbs }) {
  if (b.h) return <h2>{b.h}</h2>
  if (b.p) return short(b.p).map((t, i) => <p key={i}>{t}</p>)
  if (b.img) return <figure><img src={img(b.img, 1000)} alt={b.alt} loading="lazy" decoding="async" />{b.cap && <figcaption>{b.cap}</figcaption>}</figure>
  if (b.post) return <Post b={b} />
  if (b.voice) return <figure className="st-voice"><blockquote>{b.voice}</blockquote><figcaption><b>{b.who}</b>{b.role && <span>{b.role}</span>}</figcaption></figure>
  if (b.place) return <Stop to={`/explore/${b.place}`} kind="place" name={b.name} meta={b.meta} photo={thumbs[`p:${b.place}`]} cta="Open" />
  if (b.event) return <Stop to={`/pass/${b.event}`} kind="event" name={b.name} meta={b.meta} photo={thumbs[`e:${b.event}`]} cta="Tickets" />
  if (b.plan) {
    return (
      <section className="st-plan" aria-label="Plan it">
        <h2>Plan it</h2>
        <dl>{b.plan.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </section>
    )
  }
  return null
}

const NONE = []

export default function Story() {
  const { slug } = useParams()
  const s = storyBySlug(slug)
  const thumbs = useThumbs(s?.body || NONE)
  if (!s) return <Navigate to="/magazine" replace />
  const more = STORIES.filter((x) => x.slug !== s.slug).slice(0, 3)
  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'Article', headline: s.title, description: s.description,
      image: [abs(s.cover)], dateModified: s.updated, datePublished: s.updated,
      author: { '@type': 'Organization', name: 'Wanda', url: SITE }, publisher: { '@type': 'Organization', name: 'Wanda', url: SITE },
      mainEntityOfPage: `${SITE}/things-to-do/${s.slug}`,
    },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Magazine', item: `${SITE}/magazine` },
      { '@type': 'ListItem', position: 2, name: s.title, item: `${SITE}/things-to-do/${s.slug}` },
    ] },
  ]
  return (
    <article className="st">
      <SEO fullTitle={`${s.seo} | Wanda`} description={s.description} image={abs(s.cover)} type="article" jsonLd={jsonLd} />
      <header className="st-head">
        <Link to="/magazine" className="st-kicker">Magazine · {s.kicker}</Link>
        <h1>{s.title}</h1>
        <p className="st-meta">Wanda · {longDate(s.updated)}</p>
      </header>
      <figure className="st-cover"><img src={img(s.cover, 1600)} alt={s.coverAlt} fetchPriority="high" /></figure>
      <div className="st-body">
        <p className="st-intro">{s.dek}</p>
        {s.body.map((b, i) => <Block key={i} b={b} thumbs={thumbs} />)}
      </div>
      {more.length > 0 && (
        <aside className="st-more" aria-label="More stories">
          <h2>More to read</h2>
          {more.map((x) => <StoryRow key={x.slug} s={x} />)}
        </aside>
      )}
    </article>
  )
}
