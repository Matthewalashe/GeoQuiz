import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CopyRegular, ShareRegular, StoreMicrosoftRegular, TicketDiagonalRegular, MoneyRegular, ArrowTrendingRegular } from '@fluentui/react-icons'
import { developerDashboard, developerLinks } from '../lib/developers.js'
import { copyText, shareLink } from '../lib/share.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { EmptyState } from './ui/index.jsx'
import './developer.css'

/** ₦ with kobo only when there are any (5% of a small cut is often under ₦1). */
const money = (n) => `₦${Number(n || 0).toLocaleString('en-NG', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`
const day = (d) => (d ? new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

/**
 * A business developer's earnings: what Wanda made from the shops and events they brought, their share of it,
 * what Wanda has paid them and what's due, and the links that link new shops and events to them.
 */
export default function DeveloperEarnings() {
  const [d, setD] = useState(undefined)
  const [err, setErr] = useState('')
  useEffect(() => { developerDashboard().then(setD).catch((e) => { setErr(e.message || 'Your earnings couldn’t load.'); setD(null) }) }, [])

  if (d === undefined) return <div className="dv"><div className="dv-skel" /><div className="dv-skel dv-skel--sm" /></div>
  if (err) return <div className="dv"><EmptyState title="Your earnings couldn’t load">{err} Try again in a moment.</EmptyState></div>
  if (!d?.developer) {
    return (
      <div className="dv">
        <EmptyState icon={<ArrowTrendingRegular />} title="For Wanda’s business developers">
          Business developers bring shops and events to Wanda and earn from what Wanda makes on them. To become one, write to hello@visitnaija.online.
        </EmptyState>
      </div>
    )
  }

  const links = developerLinks(d.code, typeof window !== 'undefined' ? window.location.origin : undefined)
  const share = (url, what) => shareLink({ title: 'Wanda', text: what, url })
  return (
    <div className="dv">
      <section className="dv-card dv-hero" aria-label="Your earnings">
        <small>Due to you</small>
        <strong>{money(d.owed)}</strong>
        <div className="dv-stats">
          <div><span>Earned</span><b>{money(d.earned)}</b></div>
          <div><span>Paid to you</span><b>{money(d.paid)}</b></div>
          <div><span>Wanda made</span><b>{money(d.wanda_made)}</b></div>
        </div>
        <p>You earn {Number(d.rate)}% of what Wanda makes from the shops and events you bring: Wanda’s cut of their sales and of tickets sold on Wanda.{!d.active && ' Your code is paused, so new shops and events can’t be linked to you.'}</p>
      </section>

      <section className="dv-card" aria-label="Your code and links">
        <div className="dv-code"><small>Your code</small><b>{d.code}</b></div>
        <p className="dv-muted">Share your link, or ask owners to enter {d.code} when they open a shop or create an event. They have 30 days to add it.</p>
        {[[links.shop, 'Open your shop on Wanda', 'Link for shops', <StoreMicrosoftRegular key="s" />], [links.event, 'Create your event on Wanda', 'Link for events', <TicketDiagonalRegular key="e" />]].map(([url, text, label, icon]) => (
          <div className="dv-link" key={url}>
            <i aria-hidden>{icon}</i>
            <div><b>{label}</b><span>{url.replace(/^https?:\/\//, '')}</span></div>
            <button type="button" className="dv-icon" aria-label={`Copy the ${label.toLowerCase()}`} onClick={() => copyText(url, 'Link copied')}><CopyRegular /></button>
            <button type="button" className="dv-icon" aria-label={`Share the ${label.toLowerCase()}`} onClick={() => share(url, text)}><ShareRegular /></button>
          </div>
        ))}
      </section>

      <section className="dv-card" aria-label="Shops you brought">
        <h3>Shops <span>{d.shops.length}</span></h3>
        {d.shops.length ? d.shops.map((s) => (
          <Link to={`/business/${s.id}`} className="dv-row" key={s.id}>
            <span className="dv-thumb">{isImageUrl(s.logo_url) ? <img src={img(s.logo_url, 96)} alt="" loading="lazy" /> : <StoreMicrosoftRegular />}</span>
            <div className="dv-row-main"><b>{s.name}</b><span>{s.status === 'approved' ? 'Live' : 'Waiting for review'} · since {day(s.since)} · {s.sales} {s.sales === 1 ? 'sale' : 'sales'}</span></div>
            <div className="dv-row-num"><b>{money(s.earned)}</b><span>of {money(s.made)}</span></div>
          </Link>
        )) : <p className="dv-muted">No shops yet. When an owner opens your link or enters your code, their shop shows here.</p>}
      </section>

      <section className="dv-card" aria-label="Events you brought">
        <h3>Events <span>{d.events.length}</span></h3>
        {d.events.length ? d.events.map((e) => (
          <Link to={`/pass/${e.slug}`} className="dv-row" key={e.id}>
            <span className="dv-thumb">{isImageUrl(e.image_url) ? <img src={img(e.image_url, 96)} alt="" loading="lazy" /> : <TicketDiagonalRegular />}</span>
            <div className="dv-row-main"><b>{e.title}</b><span>{day(e.start_date)} · {e.tickets} {Number(e.tickets) === 1 ? 'ticket' : 'tickets'} sold on Wanda</span></div>
            <div className="dv-row-num"><b>{money(e.earned)}</b><span>of {money(e.made)}</span></div>
          </Link>
        )) : <p className="dv-muted">No events yet. When an organiser opens your link or enters your code, their event shows here.</p>}
      </section>

      <section className="dv-card" aria-label="Payments to you">
        <h3>Payments to you</h3>
        {d.payouts.length ? d.payouts.map((p, i) => (
          <div className="dv-row dv-row--plain" key={i}>
            <span className="dv-thumb"><MoneyRegular /></span>
            <div className="dv-row-main"><b>{money(p.amount)}</b><span>{day(p.paid_at)}{p.note ? ` · ${p.note}` : ''}</span></div>
          </div>
        )) : <p className="dv-muted">Wanda pays what’s due to your bank account. Each payment shows here.</p>}
      </section>
    </div>
  )
}
