import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AddRegular, CalendarLtrRegular, TicketDiagonalRegular, ChevronRightRegular,
} from '@fluentui/react-icons'
import { supabase } from '../../lib/supabase.js'
import { myExperiences, naira as xNaira } from '../../lib/experiences.js'
import { img } from '../../lib/imageOptimizer.js'
import { eventWindow, eventStatus, money, naira, passPath, ticketSales, myEventPayout } from '../../lib/events.js'
import EventPayoutSetup from '../EventPayoutSetup.jsx'
import BookingManager from '../BookingManager.jsx'
import { myDrafts } from '../../lib/drafts.js'
import { myAccountDrafts } from '../../lib/accountDrafts.js'

const fmt = (d) => d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })



/** Dashboard: events you host (with ticket payouts) and events you're going to. */
export default function MyEvents({ session }) {
  const [experiences, setExperiences] = useState([])
  const [hosting, setHosting] = useState(null)
  const [going, setGoing] = useState([])
  const [drafts, setDrafts] = useState([])
  const [mine, setMine] = useState([]) // events and listings they started
  useEffect(() => {
    let live = true
    myDrafts().then((d) => live && setDrafts(d))
    myAccountDrafts().then((d) => live && setMine(d))
    return () => { live = false }
  }, [])
  const [sales, setSales] = useState({ enabled: false })
  const [payout, setPayout] = useState(undefined)
  const [guests, setGuests] = useState([]) // RSVPs on the events you host
  const uid = session?.user?.id

  useEffect(() => {
    if (!uid) return
    let live = true
    ;(async () => {
      const [{ data: org }, { data: rs }] = await Promise.all([
        supabase.from('events').select('*, event_rsvps(count)').eq('organizer_id', uid).order('start_date', { ascending: false }),
        supabase.from('event_rsvps').select('*, events(*)').eq('user_id', uid).in('status', ['interested', 'pending']),
      ])
      if (!live) return
      // events you help run as a co-admin or door staff
      const { data: teamRows } = await supabase.from('event_team').select('role, events(*)').eq('user_id', uid).eq('status', 'active').then((x) => x, () => ({ data: [] }))
      const helping = (teamRows || []).filter((x) => x.events).map((x) => ({ ...x.events, _team: x.role }))
      const mineHosted = [...(org || []).filter((e) => e.kind !== 'appointment' && !e.experience_id), ...helping.filter((e) => !(org || []).some((o) => o.id === e.id))]
      myExperiences(uid).then((rows) => { if (live) setExperiences(rows) })
      setHosting(mineHosted)
      if (mineHosted.length) {
        const ids = mineHosted.map((e) => e.id)
        const cols = 'id, event_id, status, qty, payment_status, amount, commission, checked_in_at, created_at, guest_name, guest_email, answers, user_id, profiles:user_id(username, full_name)'
        let { data: gs, error } = await supabase.from('event_rsvps').select(cols + ', approval_status').in('event_id', ids)
        if (error) ({ data: gs } = await supabase.from('event_rsvps').select(cols).in('event_id', ids))
        if (live) setGuests(gs || [])
      }
      setGoing((rs || []).filter((r) => r.events).sort((a, b) => new Date(a.events.start_date) - new Date(b.events.start_date)))
    })()
    ticketSales().then((s) => live && setSales(s))
    myEventPayout().then((p) => live && setPayout(p)).catch(() => live && setPayout(null))
    return () => { live = false }
  }, [uid])

  if (hosting === null) return <div className="de-empty"><div className="ed-spinner" style={{ margin: '0 auto' }} /></div>
  const now = new Date()
  const sells = hosting.some((e) => e.pay_in_app)
  const approved = (g) => !g.approval_status || g.approval_status === 'approved'
  const isRequest = (g) => g.status === 'interested' && g.approval_status === 'pending'
  const goingOf = (id) => guests.filter((g) => g.event_id === id && g.status === 'interested' && approved(g)).reduce((s, g) => s + (g.qty || 1), 0)
  const requestsOf = (id) => guests.filter((g) => g.event_id === id && isRequest(g))
  const upcoming = hosting.filter((e) => e.status === 'published' && !eventStatus(e, now).ended)
  const paid = guests.filter((g) => g.payment_status === 'paid')
  const kpi = {
    upcoming: upcoming.length,
    going: guests.filter((g) => g.status === 'interested' && approved(g)).reduce((s, g) => s + (g.qty || 1), 0),
    requests: guests.filter(isRequest).length,
    checkedIn: guests.filter((g) => g.checked_in_at).length,
    tickets: paid.reduce((s, g) => s + (g.qty || 1), 0),
    earned: paid.reduce((s, g) => s + Math.max(0, (g.amount || 0) - (g.commission || 0)), 0),
  }

  return (
    <div className="mev">
      <div className="mev-row">
        <Link to="/pass/create" className="ui-btn ui-btn--primary"><AddRegular /> Create event</Link>
        <Link to="/pass?tab=calendar" className="ui-btn"><CalendarLtrRegular /> Calendar</Link>
      </div>

      {hosting.length > 0 && (
        <section className="mev-sec">
          <h3>At a glance</h3>
          <div className="mev-kpis">
            <span><b>{kpi.upcoming}</b><small>Upcoming events</small></span>
            <span><b>{kpi.going}</b><small>Guests going</small></span>
            <span><b>{kpi.requests}</b><small>Requests to review</small></span>
            <span><b>{kpi.checkedIn}</b><small>Checked in</small></span>
            {(sells || kpi.tickets > 0) && <span><b>{kpi.tickets}</b><small>Tickets sold</small></span>}
            {(sells || kpi.earned > 0) && <span><b>{naira(kpi.earned)}</b><small>Your earnings</small></span>}
          </div>
        </section>
      )}

      {sales.enabled && (sells || payout) && payout !== undefined && (
        <section className="mev-sec">
          <h3>Ticket payouts</h3>
          <EventPayoutSetup payout={payout} commission={sales.commission} onConnected={setPayout} />
        </section>
      )}

      <section className="mev-sec">
        <h3>Hosting ({hosting.length})</h3>
        {hosting.length === 0 ? <p className="de-empty">You haven’t created an event yet. It takes two minutes.</p> : hosting.map((ev) => {
          const st = eventStatus(ev, now)
          const { start } = eventWindow(ev)
          const count = guests.length ? goingOf(ev.id) : ev.event_rsvps?.[0]?.count ?? 0
          const reqs = requestsOf(ev.id)
          return (
            <Link key={ev.id} to={`/pass/${ev.slug}/manage`} className={`mev-card mev-going ${ev.status === 'cancelled' ? 'is-off' : ''}`}>
              <div className="mev-main">
                {ev.image_url ? <img src={img(ev.image_url, 160)} alt="" /> : <span className="mev-thumb"><TicketDiagonalRegular /></span>}
                <span>
                  <b>{ev.title}</b>
                  <small>{start ? fmt(start) : ''} · {money(ev)}</small>
                  <small>{[ev.status === 'cancelled' ? 'Cancelled' : st.ended ? 'Ended' : st.label, `${count} ${guests.length ? 'going' : count === 1 ? 'response' : 'responses'}`, reqs.length ? `${reqs.length} to review` : null, ev._team ? (ev._team === 'admin' ? 'Co-admin' : 'Door staff') : null].filter(Boolean).join(' · ')}</small>
                </span>
                <ChevronRightRegular className="mev-go" />
              </div>
            </Link>
          )
        })}
      </section>

      <section className="mev-sec">
        <h3>Experiences ({experiences.length})</h3>
        {experiences.length === 0 ? <p className="de-empty">Run a boat cruise, tour, class or beach day? <Link to="/experiences/new">List it</Link> and take bookings.</p> : experiences.map((x) => (
          <Link key={x.id} to={`/experiences/${x.slug}/manage`} className="mev-card mev-going">
            <div className="mev-main">
              {x.photos[0] ? <img src={img(x.photos[0], 160)} alt="" /> : <span className="mev-thumb"><TicketDiagonalRegular /></span>}
              <span>
                <b>{x.title}</b>
                <small>{xNaira(x.price)} per person</small>
                <small>{{ pending: 'Waiting for review', published: 'Live', paused: 'Paused', rejected: 'Needs changes' }[x.status]}</small>
              </span>
              <ChevronRightRegular className="mev-go" />
            </div>
          </Link>
        ))}
        {experiences.length > 0 && <Link to="/experiences/new" className="ui-btn" style={{ justifySelf: 'start' }}>List another</Link>}
      </section>

      <BookingManager me={uid} />

      {drafts.length + mine.length > 0 && (
        <section className="mev-sec">
          <h3>Unfinished ({drafts.length + mine.length})</h3>
          {mine.map((d) => (
            <Link key={`${d.kind}:${d.ref}`} to={d.kind === 'event' ? `/pass/create${d.ref ? `?edit=${d.ref}` : ''}` : `/list-your-business/form${d.ref ? `?edit=${d.ref}` : ''}`} className="mev-card mev-draft">
              <span className="mev-draft-text"><b>{d.title || (d.kind === 'event' ? 'Your event' : 'Your listing')}</b><small>{d.kind === 'event' ? 'Event' : 'Listing'} · saved {new Date(d.updated_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</small></span>
              <span className="ui-btn ui-btn--soft">Continue</span>
            </Link>
          ))}
          {drafts.map((d) => (
            <Link key={d.event_id} to={`/pass/${d.events.slug}?register=1`} className="mev-card mev-draft">
              <span className="mev-draft-text"><b>{d.events.title}</b><small>Saved {new Date(d.updated_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}. Your answers are kept.</small></span>
              <span className="ui-btn ui-btn--soft">Continue</span>
            </Link>
          ))}
        </section>
      )}

      <section className="mev-sec">
        <h3>Going ({going.length})</h3>
        {going.length === 0 ? <p className="de-empty">No plans yet. <Link to="/pass">See what’s on</Link></p> : going.map((r) => {
          const ev = r.events
          const { start } = eventWindow(ev)
          const ended = eventStatus(ev, now).ended
          return (
            <Link key={r.id} to={r.status === 'interested' && !ended ? passPath(ev.slug) : `/pass/${ev.slug}`} className={`mev-card mev-going ${ended ? 'is-off' : ''}`}>
              <div className="mev-main">
                {ev.image_url ? <img src={img(ev.image_url, 160)} alt="" /> : <span className="mev-thumb"><TicketDiagonalRegular /></span>}
                <span>
                  <b>{ev.title}</b>
                  <small>{start ? fmt(start) : ''}{ev.venue_name ? ` · ${ev.venue_name.split(',')[0]}` : ''}</small>
                  <small>{ended ? 'Ended' : r.status === 'interested' ? (r.approval_status === 'pending' ? 'Waiting for host' : r.approval_status === 'declined' ? 'Not accepted' : r.payment_status === 'paid' ? 'Ticket' : 'Going') : 'Payment unfinished'}</small>
                </span>
                <ChevronRightRegular className="mev-go" />
              </div>
            </Link>
          )
        })}
      </section>
    </div>
  )
}
