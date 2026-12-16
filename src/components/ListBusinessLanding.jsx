import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { ArrowRightRegular, SearchRegular, ChatRegular, ArrowTrendingRegular, CheckmarkStarburstFilled, StoreMicrosoftRegular, CompassNorthwestRegular, TicketDiagonalRegular, ChevronRightRegular } from '@fluentui/react-icons'
import './onboard.css'

// one place to sell anything on Wanda: a business (shops and services alike), an experience or an event
const CHOICES = [
  { id: 'business', icon: <StoreMicrosoftRegular />, title: 'A business', text: 'Shops, food, salons, repairs, any service' },
  { id: 'experience', icon: <CompassNorthwestRegular />, title: 'An experience', text: 'Tours, classes, boat rides', to: '/experiences/new' },
  { id: 'event', icon: <TicketDiagonalRegular />, title: 'An event', text: 'Concerts, parties, meetups. Sell tickets', to: '/pass/create' },
]
const PERKS = [
  [<SearchRegular key="i" />, 'Get found', 'On Home, in Explore, in search and on the map.'],
  [<ChatRegular key="i" />, 'Chat and get paid', 'Customers message you and pay on Wanda, straight to your bank.'],
  [<ArrowTrendingRegular key="i" />, 'Grow when you want', 'The verified badge, boosts and social media ads, a week at a time.'],
]
const FAQ = [
  ['What can I sell?', 'Products made in Nigeria or by Nigerians, services of every kind, experiences and event tickets.'],
  ['Is it free to list?', 'Yes. Extras such as the verified badge and boosts are optional.'],
  ['How soon does it go live?', 'We review every business within 24 to 48 hours.'],
  ['Can I change it later?', 'Yes. Edit your details, photos and products any time from your dashboard.'],
  ['Do I need a physical shop?', 'No. If you deliver or work from home, add the areas you serve.'],
]
export default function ListBusinessLanding() {
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const [checking, setChecking] = useState(!!supabase)
  const [listed, setListed] = useState(null)

  useEffect(() => {
    if (!supabase) return
    let live = true
    Promise.all([
      supabase.from('business_listings').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
      supabase.from('cms_listings').select('id', { count: 'exact', head: true }).eq('status', 'published'),
    ]).then(([a, b]) => { if (live) setListed(((a.count || 0) + (b.count || 0)).toLocaleString('en-NG')) })
    return () => { live = false }
  }, [])

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s)
      setChecking(false)
    })
  }, [])

  function handleContinue() {
    if (session) {
      navigate('/list-your-business/form')
    } else {
      navigate('/auth?redirect=/list-your-business/form')
    }
  }

  const cta = checking ? 'Loading…' : session ? 'List my business' : 'Sign up and list my business'
  const pick = (c) => (c.to ? navigate(c.to) : handleContinue())
  return (
    <section className="ob">
      <header className="ob-hero">
        <img src="/images/sites/balogun-market_image_2.jpg" alt="" fetchPriority="high" />
        <div className="ob-hero-text">
          <span className="ob-eyebrow">Free to list</span>
          <h1>Sell on Wanda</h1>
          <p>Get found by people across Nigeria, chat with customers and get paid.</p>
        </div>
      </header>

      <section className="ob-sec ob-sec--first" aria-label="What do you want to sell?">
        <h2>What are you selling?</h2>
        <div className="ob-choices">
          {CHOICES.map((c) => (
            <button key={c.id} type="button" className="ob-choice" onClick={() => pick(c)} disabled={!c.to && checking}>
              <span className="ob-choice-ic">{c.icon}</span>
              <span className="ob-choice-text"><b>{c.title}</b><small>{c.text}</small></span>
              <ChevronRightRegular className="ob-choice-go" />
            </button>
          ))}
        </div>
      </section>

      <div className="ob-stats">
        <span><b>{listed ?? '…'}</b>places and businesses</span>
        <span><b>3 min</b>to set up</span>
        <span><b>₦0</b>to list</span>
      </div>

      <section className="ob-show">
        <div className="ob-phone" aria-hidden="true">
          <div className="ob-phone-cover"><img src="/images/explore/restaurant.png" alt="" loading="lazy" /></div>
          <div className="ob-phone-body">
            <span className="ob-phone-logo">Y</span>
            <b className="ob-phone-name">Your business <CheckmarkStarburstFilled /></b>
            <small>Fashion · Lekki · Open now</small>
            <span className="ob-phone-btns"><i>Message</i><i>WhatsApp</i></span>
            <span className="ob-phone-grid">
              <span><img src="/images/sites/balogun-market_image_2.jpg" alt="" loading="lazy" /><em>₦12,500</em></span>
              <span><img src="/images/explore/shopping.png" alt="" loading="lazy" /><em>₦8,000</em></span>
              <span><img src="/images/sites/alaba-market_image_1.jpg" alt="" loading="lazy" /><em>₦4,500</em></span>
            </span>
          </div>
        </div>
        <div className="ob-perks">
          {PERKS.map(([icon, title, text]) => (
            <div key={title} className="ob-perk"><span>{icon}</span><div><h3>{title}</h3><p>{text}</p></div></div>
          ))}
        </div>
      </section>

      <section className="ob-sec">
        <h2>Three steps</h2>
        <ol className="ob-steps">
          <li><b>Add your details</b><small>Name, category, area, photos and how to reach you.</small></li>
          <li><b>We check it</b><small>Within 24 to 48 hours.</small></li>
          <li><b>Go live</b><small>In Explore, search and on the map, ready for messages and orders.</small></li>
        </ol>
      </section>

      <section className="ob-sec">
        <h2>Questions</h2>
        <div className="ob-faq">
          {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>

      <section className="ob-final">
        <h2>Ready to be found?</h2>
        <p>Free to list. No contracts.</p>
        <button type="button" className="ob-btn ob-btn--gold" onClick={handleContinue} disabled={checking}>{cta} <ArrowRightRegular /></button>
        {!session && !checking && <small>Have an account? <Link to="/auth?redirect=/list-your-business/form">Sign in</Link></small>}
      </section>
    </section>
  )
}
