import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'

const BENEFITS = [
  ['Get discovered', 'Your shop appears in Explore, on the map and as a storefront in Wanda World — seen by people planning where to go in Lagos.'],
  ['Chat and get paid on Wanda', 'Customers message you on Wanda and can pay by card, transfer or USSD. Money goes straight to your bank account; a small fee applies only when you are paid.'],
  ['Orders in one place', 'Every paid order lands in your dashboard with the customer note, next to the conversation — no screenshots of transfers to chase.'],
  ['Real foot traffic', 'Players earn rewards for visiting places and answering quizzes about them, which sends curious people to your door.'],
  ['Billboards and ads', 'Promote your shop on billboards, buses and walls in Wanda World and across the app.'],
]

export default function ListBusinessLanding() {
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const [checking, setChecking] = useState(true)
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
    if (!supabase) { setChecking(false); return }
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

  return (
    <section className="lyb-page">
      {/* Hero */}
      <div className="lyb-hero">
        <div className="lyb-hero-badge">FREE TO LIST</div>
        <h1 className="lyb-hero-title">Open a Shop</h1>
        <p className="lyb-hero-sub">
          Get found by people exploring Lagos — in Explore, on the map and inside Wanda World — then chat and get paid on Wanda.
        </p>
      </div>

      {/* Stats banner */}
      <div className="lyb-stats">
        <div className="lyb-stat">
          <span className="lyb-stat-num">{listed ?? '…'}</span>
          <span className="lyb-stat-label">Places on Wanda</span>
        </div>
        <div className="lyb-stat">
          <span className="lyb-stat-num">₦0</span>
          <span className="lyb-stat-label">To list</span>
        </div>
        <div className="lyb-stat">
          <span className="lyb-stat-num">Direct</span>
          <span className="lyb-stat-label">To your bank</span>
        </div>
      </div>

      {/* Why list */}
      <div className="lyb-section">
        <h2 className="lyb-h2">Why list on Wanda?</h2>
        <div className="lyb-benefits">
          {BENEFITS.map(([title, text], i) => (
            <div className="lyb-benefit" key={title}>
              <div className="lyb-benefit-icon">{i + 1}</div>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* What you need */}
      <div className="lyb-section">
        <h2 className="lyb-h2">What you'll need</h2>
        <div className="lyb-checklist">
          <div className="lyb-check-item"><span className="lyb-check">{'\u2713'}</span> Shop name and category</div>
          <div className="lyb-check-item"><span className="lyb-check">{'\u2713'}</span> Area / neighborhood in Lagos</div>
          <div className="lyb-check-item"><span className="lyb-check">{'\u2713'}</span> Contact info (phone, WhatsApp, or Instagram)</div>
          <div className="lyb-check-item"><span className="lyb-check">{'\u25cb'}</span> Shop logo <span className="lyb-optional">(optional but recommended)</span></div>
          <div className="lyb-check-item"><span className="lyb-check">{'\u25cb'}</span> Photos of your shop <span className="lyb-optional">(up to 5)</span></div>
          <div className="lyb-check-item"><span className="lyb-check">{'\u25cb'}</span> Short description <span className="lyb-optional">(what makes you special)</span></div>
        </div>
      </div>

      {/* How it works */}
      <div className="lyb-section">
        <h2 className="lyb-h2">How it works</h2>
        <div className="lyb-steps">
          <div className="lyb-step">
            <div className="lyb-step-num">1</div>
            <div>
              <h3>Fill out your details</h3>
              <p>Takes about 3 minutes. Add your shop info, upload your logo and photos.</p>
            </div>
          </div>
          <div className="lyb-step">
            <div className="lyb-step-num">2</div>
            <div>
              <h3>We review & approve</h3>
              <p>Our team reviews every submission within 24-48 hours to maintain quality.</p>
            </div>
          </div>
          <div className="lyb-step">
            <div className="lyb-step-num">3</div>
            <div>
              <h3>Go live on Wanda</h3>
              <p>Once approved, your listing appears on the Explore page, map, and search — instantly reachable by all users.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Categories */}
      <div className="lyb-section">
        <h2 className="lyb-h2">Who can list?</h2>
        <p className="lyb-section-sub">We welcome businesses and tradespeople across all categories:</p>

        {/* Handyman highlight */}
        <div className="lyb-handyman-highlight" style={{ background: '#0F1419', border: '1px solid rgba(34,197,94,0.25)', borderRadius: '12px', padding: '1.25rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
 <div style={{ fontSize: '2rem' }}></div>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <h3 style={{ margin: '0 0 0.25rem', fontSize: '1rem' }}>Handymen & Artisans</h3>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Plumbers, electricians, carpenters, mechanics, tailors and 13 more trades can now list for free.</p>
          </div>
          <Link to="/list-your-business/form?type=handyman" className="lyb-cta-btn" style={{ padding: '0.6rem 1.25rem', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>List as Handyman →</Link>
        </div>

        <div className="lyb-categories">
 {[' Handymen & Artisans', ' Restaurants', ' Hotels', ' Attractions', ' Beaches', ' Heritage sites', ' Shopping', ' Nightlife', ' Art galleries', ' Markets', ' Parks', ' Fitness', ' Cafés', ' Salons', ' Services', ' Photography', ' Fashion', ' Healthcare', ' Education', ' Logistics'].map(cat => (
            <span key={cat} className="lyb-cat-chip">{cat}</span>
          ))}
        </div>
      </div>

      {/* FAQ */}
      <div className="lyb-section">
        <h2 className="lyb-h2">Frequently asked questions</h2>
        <div className="lyb-faq">
          <details className="lyb-faq-item">
            <summary>Is it really free?</summary>
            <p>Yes, opening a shop on Wanda is completely free during our early access period. We may introduce premium features later, but basic listings will always remain free.</p>
          </details>
          <details className="lyb-faq-item">
            <summary>How long until my listing goes live?</summary>
            <p>We review all submissions within 24-48 hours. Once approved, your listing appears instantly to all Wanda users.</p>
          </details>
          <details className="lyb-faq-item">
            <summary>Can I edit my listing after submission?</summary>
            <p>Currently, you can contact us to make changes. We're working on a self-service dashboard where you'll be able to edit your listing, update photos, and view analytics.</p>
          </details>
          <details className="lyb-faq-item">
            <summary>What if my shop is rejected?</summary>
            <p>We only reject shops that appear to be spam or contain inaccurate information. If rejected, you'll receive feedback and can resubmit with corrections.</p>
          </details>
          <details className="lyb-faq-item">
            <summary>Do I need a physical location?</summary>
            <p>Yes, Wanda is focused on places people can visit. If you offer services without a physical location (e.g., delivery-only), include the area you serve.</p>
          </details>
        </div>
      </div>

      {/* CTA */}
      <div className="lyb-cta-section">
        <h2 className="lyb-cta-title">Ready to get discovered?</h2>
        <p className="lyb-cta-sub">It takes less than 3 minutes to open a shop. No fees, no contracts.</p>
        <button className="lyb-cta-btn" onClick={handleContinue} disabled={checking}>
          {checking ? 'Loading...' : session ? 'Continue to listing form \u2192' : 'Sign up & open a shop \u2192'}
        </button>
        {!session && (
          <p className="lyb-cta-note">Already have an account? <Link to="/auth?redirect=/list-your-business/form">Sign in here</Link></p>
        )}
      </div>
    </section>
  )
}
