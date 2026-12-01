import { useState } from 'react'
import { Link } from 'react-router-dom'
import { submitWaitlist } from '../lib/supabase.js'
import {
  CompassNorthwestRegular, TicketDiagonalRegular, ShoppingBagRegular, WrenchRegular, PlayCircleRegular, ChatRegular,
  StoreMicrosoftRegular, CalendarAddRegular, ChevronRightRegular, CheckmarkCircleRegular,
} from '@fluentui/react-icons'
import './about.css'

const DO = [
  { to: '/explore', icon: <CompassNorthwestRegular />, title: 'Explore Nigeria', text: 'Places to eat, stay, see and have fun, with what each one offers and how to get there.' },
  { to: '/pass', icon: <TicketDiagonalRegular />, title: 'Find events', text: 'What’s on near you. RSVP or buy a ticket and your pass is on your phone.' },
  { to: '/market', icon: <ShoppingBagRegular />, title: 'Shop Nigerian-made', text: 'Products from Nigerian makers and shops. Message the seller and pay on Wanda.' },
  { to: '/handymen', icon: <WrenchRegular />, title: 'Hire an artisan', text: 'Plumbers, electricians, tailors, hair stylists and more. See their work, then call or message.' },
  { to: '/play', icon: <PlayCircleRegular />, title: 'Play', text: 'Games about real Lagos and Nigeria, and Wanda World: the city in 3D.' },
  { to: '/updates', icon: <ChatRegular />, title: 'Follow along', text: 'Updates from shops and people around the city.' },
]
const RUN = [
  { to: '/list-your-business', icon: <StoreMicrosoftRegular />, title: 'Open a shop', text: 'List your business or trade for free. Chat with customers and get paid to your bank.' },
  { to: '/pass/create', icon: <CalendarAddRegular />, title: 'Create an event', text: 'A page, a guest list, tickets and check-in at the door.' },
]

function Rows({ items }) {
  return (
    <div className="ab-rows">
      {items.map((i) => (
        <Link key={i.to} to={i.to} className="ab-row">
          <span className="ab-ic" aria-hidden="true">{i.icon}</span>
          <span><b>{i.title}</b><small>{i.text}</small></span>
          <ChevronRightRegular aria-hidden="true" />
        </Link>
      ))}
    </div>
  )
}

/** /about: what Wanda is, what you can do on it, who makes it and how to reach them. */
export default function About() {
  const [form, setForm] = useState({ name: '', email: '', role: '', message: '' })
  const [state, setState] = useState('idle') // idle | sending | done | error
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function send(e) {
    e.preventDefault()
    setState('sending')
    try { await submitWaitlist(form); setState('done') } catch { setState('error') }
  }

  return (
    <article className="ab">
      <header className="ab-hero">
        <img src="/wanda-logo.png?v=2" alt="" width="56" height="56" />
        <h1>Nigeria, in one app</h1>
        <p>Wanda helps you find places, events, Nigerian-made shops and artisans across all 36 states and the FCT, and play games about Nigeria. It’s free.</p>
      </header>

      <section>
        <h2>What you can do</h2>
        <Rows items={DO} />
      </section>

      <section>
        <h2>For businesses and organisers</h2>
        <Rows items={RUN} />
      </section>

      <section>
        <h2>Who makes Wanda</h2>
        <p>Wanda is made in Lagos by WhiteArts Technologies and Services Limited. We built it to put Nigerian places, makers and events in front of the people looking for them.</p>
        <div className="ab-btns">
          <a className="ui-btn ui-btn--primary" href="https://wa.me/2348184495633" target="_blank" rel="noopener noreferrer">WhatsApp us</a>
          <a className="ui-btn" href="mailto:hello@visitnaija.online">hello@visitnaija.online</a>
        </div>
        <div className="ab-btns">
          <a className="ui-btn" href="https://www.instagram.com/wanda_official_ng/" target="_blank" rel="noopener noreferrer me">Instagram @wanda_official_ng</a>
          <a className="ui-btn" href="https://www.tiktok.com/@wanda_official_ng" target="_blank" rel="noopener noreferrer me">TikTok @wanda_official_ng</a>
        </div>
        <p className="ab-small"><Link to="/privacy">Privacy policy</Link></p>
      </section>

      <section>
        <h2>Hear from us</h2>
        {state === 'done' ? (
          <p className="ab-done"><CheckmarkCircleRegular aria-hidden="true" /> Thank you. We’ll be in touch.</p>
        ) : (
          <form className="ab-form" onSubmit={send}>
            <p>Leave your email for news about Wanda, or tell us what you’d like to see.</p>
            <label><span>Name</span><input required autoComplete="name" maxLength={80} value={form.name} onChange={set('name')} /></label>
            <label><span>Email</span><input type="email" required autoComplete="email" maxLength={120} value={form.email} onChange={set('email')} /></label>
            <label><span>I am</span>
              <select value={form.role} onChange={set('role')}>
                <option value="">Choose one (optional)</option>
                <option value="shopper">Exploring Nigeria</option>
                <option value="business_owner">A business owner</option>
                <option value="handyman">An artisan</option>
                <option value="event_organizer">An event organiser</option>
                <option value="other">Something else</option>
              </select>
            </label>
            <label><span>Message (optional)</span><textarea rows={3} maxLength={500} value={form.message} onChange={set('message')} /></label>
            {state === 'error' && <p className="ab-err" role="alert">That didn’t send. Try again.</p>}
            <button className="ui-btn ui-btn--primary" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send'}</button>
          </form>
        )}
      </section>
    </article>
  )
}
