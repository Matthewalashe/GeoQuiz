import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeftRegular, ShareRegular, OpenRegular, HatGraduationRegular, CalendarLtrRegular, MoneyRegular, LocationRegular, VideoRegular } from '@fluentui/react-icons'
import { listLearning, getLearning, applyLinks, deadline, closesOn, kindOf, KINDS } from '../lib/learning.js'
import { img } from '../lib/imageOptimizer.js'
import { shareLink } from '../lib/share.js'
import { goBack } from '../lib/nav.js'
import { trackFeature } from '../lib/analytics.js'
import { PageHeader, EmptyState } from './ui/index.jsx'
import SEO from './SEO.jsx'
import JsonLd from './JsonLd.jsx'
import { itemList } from '../lib/jsonld.js'
import './learning.css'

const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return '' } }
const cost = (e) => (e.is_free ? 'Free to apply' : Number(e.price) > 0 ? `₦${Number(e.price).toLocaleString('en-NG')} to apply` : 'Free to apply')
const where = (e) => (e.venue_type === 'virtual' ? 'Online' : [e.venue_name, e.venue_address].filter(Boolean).join(' · '))

function Logo({ e, size = 'sm' }) {
  return e.organizer_logo_url
    ? <img className={`lr-logo lr-logo--${size}`} src={img(e.organizer_logo_url, 160)} alt="" loading="lazy" />
    : <span className={`lr-logo lr-logo--${size} lr-logo--blank`} aria-hidden="true"><HatGraduationRegular /></span>
}

function Card({ e, now }) {
  const s = deadline(e, now)
  const soon = !s.ended && /today|tomorrow|in [1-7] days?$/i.test(s.label)
  return (
    <Link to={`/learn/${e.slug}`} className={`lr-card ${s.ended ? 'is-closed' : ''}`}>
      {e.image_url ? <img className="lr-card-img" src={img(e.image_url, 720)} alt="" loading="lazy" decoding="async" /> : <span className="lr-card-img lr-card-img--blank" aria-hidden="true"><Logo e={e} size="lg" /></span>}
      <span className="lr-card-body">
        <span className="lr-org"><Logo e={e} /><small>{e.organizer_name || e.category}</small></span>
        <h3>{e.title}</h3>
        <span className="lr-card-foot"><b className={soon ? 'soon' : ''}>{s.ended ? 'Closed' : s.label}</b><small>{e.category}</small></span>
      </span>
    </Link>
  )
}

/** /learn, and the Learning tab on Events (`embedded`): programmes open for applications. */
export default function Learning({ embedded = false }) {
  const [rows, setRows] = useState(null)
  const [kind, setKind] = useState('all')
  useEffect(() => {
    let live = true
    listLearning().then((r) => live && setRows(r), () => live && setRows([]))
    return () => { live = false }
  }, [])
  const now = useMemo(() => new Date(), [])
  const open = useMemo(() => (rows || []).filter((e) => !deadline(e, now).ended), [rows, now])
  const closed = useMemo(() => (rows || []).filter((e) => deadline(e, now).ended).reverse().slice(0, 6), [rows, now])
  const kinds = useMemo(() => KINDS.filter(([k]) => k === 'all' || open.some((e) => kindOf(e) === k)), [open])
  const shown = open.filter((e) => kind === 'all' || kindOf(e) === kind)

  return (
    <section className={`lr ${embedded ? 'lr--embedded' : ''}`}>
      {!embedded && <SEO fullTitle="Scholarships, Graduate Trainee Programmes and Bootcamps in Nigeria | Wanda" description="Scholarships, graduate trainee programmes, fellowships and bootcamps in Nigeria that are open now, with closing dates, who can apply and the official application form." />}
      {!embedded && <JsonLd data={itemList('Scholarships, fellowships and training open now in Nigeria', open.map((e) => ({ url: `/learn/${e.slug}`, name: e.title, image: e.image_url })), 60)} />}
      {!embedded && <PageHeader title="Learning" subtitle="Scholarships, fellowships and training in Nigeria, open now." />}
      {kinds.length > 2 && (
        <div className="lr-kinds" role="tablist" aria-label="Kind of programme">
          {kinds.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{label}</button>)}
        </div>
      )}
      {rows === null ? (
        <div className="lr-grid">{[0, 1, 2].map((i) => <span key={i} className="lr-card lr-skel" />)}</div>
      ) : shown.length ? (
        <div className="lr-grid">{shown.map((e) => <Card key={e.id} e={e} now={now} />)}</div>
      ) : (
        <EmptyState icon={<HatGraduationRegular />} title="Nothing open right now">New programmes are added as they open. Check back here soon.</EmptyState>
      )}
      {closed.length > 0 && kind === 'all' && (
        <>
          <h2 className="lr-h2">Recently closed</h2>
          <div className="lr-grid lr-grid--closed">{closed.map((e) => <Card key={e.id} e={e} now={now} />)}</div>
        </>
      )}
    </section>
  )
}

/** Description text: blank lines make blocks, a short first line makes a heading, "• " lines make a list. */
function Prose({ text }) {
  return String(text || '').trim().split(/\n\s*\n/).map((block, i) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
    const head = lines.length > 1 && lines[0].length < 40 && !/[.!?:]$/.test(lines[0]) ? lines.shift() : null
    const items = lines.filter((l) => /^[•\-–] /.test(l))
    return (
      <div key={i} className="lr-block">
        {head && <h2>{head}</h2>}
        {lines.filter((l) => !/^[•\-–] /.test(l)).map((l, j) => <p key={j}>{l}</p>)}
        {items.length > 0 && <ul>{items.map((l, j) => <li key={j}>{l.replace(/^[•\-–] /, '')}</li>)}</ul>}
      </div>
    )
  })
}

/** /learn/:slug: one programme. What it is, who can apply, when it closes, and the application form. */
export function LearningDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [e, setE] = useState(undefined)
  useEffect(() => {
    let live = true
    getLearning(slug).then((r) => live && setE(r), () => live && setE(null))
    return () => { live = false }
  }, [slug])

  if (e === undefined) return <div className="lrd"><div className="lrd-cover lr-skel" /></div>
  if (e?.notLearning) return <Navigate to={`/pass/${slug}`} replace />
  if (!e) return <EmptyState icon={<HatGraduationRegular />} title="We couldn’t find this programme" action={<Link to="/learn" className="ui-btn ui-btn--primary">See open programmes</Link>} />

  const s = deadline(e, new Date())
  const links = applyLinks(e)
  const site = e.links?.website
  const share = () => { trackFeature('learn.share'); shareLink({ title: e.title, text: `${e.title}: ${s.ended ? 'closed' : s.label.toLowerCase()}. On Wanda:`, url: `https://visitnaija.online/learn/${e.slug}` }) }
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'EducationalOccupationalProgram', name: e.title, url: `https://visitnaija.online/learn/${e.slug}`,
    description: String(e.description || '').split('\n\n')[0], applicationDeadline: String(e.start_date).slice(0, 10),
    provider: { '@type': 'Organization', name: e.organizer_name || undefined, url: site || undefined },
    image: e.image_url ? `https://visitnaija.online${e.image_url.startsWith('/') ? e.image_url : `/${e.image_url}`}` : undefined,
  }

  return (
    <article className="lrd">
      <SEO title={`${e.title}: apply by ${closesOn(e)}`} description={String(e.description || '').split('\n')[0].slice(0, 160)} image={e.image_url} jsonLd={jsonLd} />
      <div className="lrd-bar">
        <button type="button" className="lrd-round" aria-label="Back" onClick={() => goBack(navigate, '/learn')}><ArrowLeftRegular /></button>
        <button type="button" className="lrd-round" aria-label="Share" onClick={share}><ShareRegular /></button>
      </div>

      {e.image_url && <img className="lrd-cover" src={img(e.image_url, 1200)} alt={e.title} fetchPriority="high" />}

      <header className="lrd-head">
        <span className="lr-org"><Logo e={e} size="md" /><span><b>{e.organizer_name}</b><small>{e.category}</small></span></span>
        <h1>{e.title}</h1>
      </header>

      <dl className="lrd-facts">
        <div><CalendarLtrRegular aria-hidden="true" /><dt>{s.ended ? 'Closed' : 'Apply by'}</dt><dd>{closesOn(e)}{!s.ended && !s.label.startsWith('Apply by') && <small className={/today|tomorrow/i.test(s.label) ? 'soon' : ''}>{s.label}</small>}</dd></div>
        <div><MoneyRegular aria-hidden="true" /><dt>Cost</dt><dd>{cost(e)}</dd></div>
        {where(e) && <div>{e.venue_type === 'virtual' ? <VideoRegular aria-hidden="true" /> : <LocationRegular aria-hidden="true" />}<dt>Where</dt><dd>{where(e)}</dd></div>}
      </dl>

      <div className="lrd-apply">
        {s.ended
          ? <button type="button" className="ui-btn" disabled>Applications have closed</button>
          : links.map((a, i) => (
            <a key={a.url} className={`ui-btn ${i === 0 ? 'ui-btn--primary' : ''}`} href={a.url} target="_blank" rel="noopener noreferrer" onClick={() => trackFeature('learn.apply', { slug: e.slug })}>
              {a.label} <OpenRegular aria-hidden="true" />
            </a>
          ))}
      </div>

      <div className="lrd-body"><Prose text={e.description} /></div>

      {site && <p className="lrd-site">Official page: <a href={site} target="_blank" rel="noopener noreferrer">{host(site)}</a></p>}
    </article>
  )
}
