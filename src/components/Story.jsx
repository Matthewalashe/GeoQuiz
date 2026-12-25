/**
 * A Things to do story (/things-to-do/:slug), laid out like a news feature: kicker, headline and date,
 * then the photo, a bold opening line, short paragraphs with photos, each stop as a link to the place on
 * Wanda, and a short "Plan it" card at the end. Sources stay in the data, never on the page.
 */
import { Link, Navigate, useParams } from 'react-router-dom'
import { ChevronRightRegular } from '@fluentui/react-icons'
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

function Block({ b }) {
  if (b.h) return <h2>{b.h}</h2>
  if (b.p) return short(b.p).map((t, i) => <p key={i}>{t}</p>)
  if (b.img) return <figure><img src={img(b.img, 1000)} alt={b.alt} loading="lazy" decoding="async" />{b.cap && <figcaption>{b.cap}</figcaption>}</figure>
  if (b.place) return <Link to={`/explore/${b.place}`} className="st-stop"><span><b>{b.name}</b><small>{b.meta}</small></span><ChevronRightRegular aria-hidden="true" /></Link>
  if (b.event) return <Link to={`/pass/${b.event}`} className="st-stop st-stop--event"><span><b>{b.name}</b><small>{b.meta}</small></span><ChevronRightRegular aria-hidden="true" /></Link>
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

export default function Story() {
  const { slug } = useParams()
  const s = storyBySlug(slug)
  if (!s) return <Navigate to="/explore?tab=todo" replace />
  const more = STORIES.filter((x) => x.slug !== s.slug).slice(0, 3)
  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'Article', headline: s.title, description: s.description,
      image: [abs(s.cover)], dateModified: s.updated, datePublished: s.updated,
      author: { '@type': 'Organization', name: 'Wanda', url: SITE }, publisher: { '@type': 'Organization', name: 'Wanda', url: SITE },
      mainEntityOfPage: `${SITE}/things-to-do/${s.slug}`,
    },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Things to do', item: `${SITE}/explore?tab=todo` },
      { '@type': 'ListItem', position: 2, name: s.title, item: `${SITE}/things-to-do/${s.slug}` },
    ] },
  ]
  return (
    <article className="st">
      <SEO fullTitle={`${s.seo} | Wanda`} description={s.description} image={abs(s.cover)} type="article" jsonLd={jsonLd} />
      <header className="st-head">
        <Link to="/explore?tab=todo" className="st-kicker">{s.kicker}</Link>
        <h1>{s.title}</h1>
        <p className="st-meta">Wanda · {longDate(s.updated)}</p>
      </header>
      <figure className="st-cover"><img src={img(s.cover, 1600)} alt={s.coverAlt} fetchPriority="high" /></figure>
      <div className="st-body">
        <p className="st-intro">{s.dek}</p>
        {s.body.map((b, i) => <Block key={i} b={b} />)}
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
