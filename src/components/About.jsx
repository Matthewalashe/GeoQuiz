import { useState } from 'react'
import { Link } from 'react-router-dom'
import { submitWaitlist } from '../lib/supabase.js'
import { ShoppingBagRegular, CompassNorthwestRegular, PeopleRegular, TicketDiagonalRegular, BuildingMultipleRegular, GlobeRegular } from '@fluentui/react-icons'

export default function About() {
  const [waitlistForm, setWaitlistForm] = useState({ name: '', email: '', role: '', message: '' })
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await submitWaitlist(waitlistForm)
      setSubmitted(true)
    } catch (err) {
      setError('Something went wrong. Please try again.')
      console.error(err)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="about-page">
      {/* Mission */}
      <div className="about-section">
        <div className="about-badge">About Wanda</div>
        <h2>Why Wanda?</h2>
        <div className="about-grid">
          <div className="about-card">
            <div className="about-icon"><ShoppingBagRegular fontSize={28} /></div>
            <h3>Made in Nigeria</h3>
            <p>
              We prioritize Nigerian-made products, local crafts, and homegrown businesses
              over imported alternatives. Support local, grow local.
            </p>
          </div>
          <div className="about-card">
            <div className="about-icon"><CompassNorthwestRegular fontSize={28} /></div>
            <h3>Discover Nigeria</h3>
            <p>
              Find restaurants, attractions, hidden local spots, and experiences across
              Lagos and beyond. Your sabi guide to the city.
            </p>
          </div>
          <div className="about-card">
            <div className="about-icon"><PeopleRegular fontSize={28} /></div>
            <h3>Support Local</h3>
            <p>
              Connect directly with Nigerian artisans, handymen, and service providers.
              Keep money in local hands and build community.
            </p>
          </div>
          <div className="about-card">
            <div className="about-icon"><TicketDiagonalRegular fontSize={28} /></div>
            <h3>Experience Culture</h3>
            <p>
              Find concerts, festivals, food markets, and cultural experiences that
              celebrate Nigerian identity. Never miss whats happening.
            </p>
          </div>
        </div>
      </div>

      {/* What Wanda Does */}
      <div className="about-section">
        <h2>What You Can Do on Wanda</h2>
        <div className="users-grid">
          <div className="user-card card card-accent-top">
            <h3><GlobeRegular fontSize={20} /> Explore Places</h3>
            <p>Browse restaurants, hotels, nightlife, parks, beaches, and attractions across Lagos. Discover curated hidden gems.</p>
          </div>
          <div className="user-card card card-accent-red">
            <h3><BuildingMultipleRegular fontSize={20} /> Open a Shop</h3>
            <p>List your business for free. Get discovered by thousands of Nigerians looking for local products and services.</p>
          </div>
          <div className="user-card card card-accent-yellow">
            <h3><TicketDiagonalRegular fontSize={20} /> Create Events</h3>
            <p>Host events, sell tickets, and reach the right audience. From small meetups to large festivals.</p>
          </div>
          <div className="user-card card card-accent-blue">
            <h3><PeopleRegular fontSize={20} /> Find Handymen</h3>
            <p>Connect with trusted electricians, plumbers, painters, and service professionals in your area.</p>
          </div>
        </div>
      </div>

      {/* Version Info */}
      <div className="about-section">
        <h2>Platform Highlights</h2>
        <div className="version-card card">
          <div className="version-header">
            <span className="version-tag">Wanda v1.0</span>
            <span className="version-date">2026</span>
          </div>
          <div className="version-features">
            <h4>Live Now</h4>
            <ul>
              <li>560+ geography quiz questions across 12 categories</li>
              <li>Business listings with photos, reviews, and contact info</li>
              <li>Event calendar with Lagos happenings and public holidays</li>
              <li>Handyman directory with Call and WhatsApp quick actions</li>
              <li>Interactive map with pins for all businesses and events</li>
              <li>Status updates feed with likes, comments, and sharing</li>
              <li>Dark mode with monochrome design</li>
            </ul>
          </div>
          <div className="version-features">
            <h4>Coming Soon</h4>
            <ul>
              <li>Expand to all 36 Nigerian states + FCT</li>
              <li>Wanda Pass for multi-venue access</li>
              <li>In-app messaging between buyers and sellers</li>
              <li>Seller portfolios and product catalogs</li>
              <li>Event ticketing with QR code scanning</li>
              <li>Multiplayer geography games</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Credits */}
      <div className="about-section credits-section">
        <h2>Credits</h2>
        <div className="credits-card card">
          <p className="credits-line">
            <strong>Built by</strong> <span className="brand-name">WhiteArts Technologies and Services Limited</span>
          </p>
          <div className="credits-contact">
            <h4>Get in Touch</h4>
            <p>For enquiries, partnerships, ideas, and suggestions:</p>
            <div className="contact-links">
              <a href="mailto:donghinny91@gmail.com" className="btn btn-outline btn-sm" id="contact-email">
                donghinny91@gmail.com
              </a>
              <a href="https://wa.me/2348184495633" target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm" id="contact-whatsapp">
                WhatsApp: 08184495633
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Waitlist */}
      <div className="about-section waitlist-section">
        <h2>Join the Community</h2>
        <p className="waitlist-desc">
          Be the first to know about new features, city expansions, and exclusive
          opportunities on Wanda. Sign up below.
        </p>
        {submitted ? (
          <div className="waitlist-success card card-accent-top">
            <h3>You're in!</h3>
            <p>Thank you for joining. We will reach out with updates.</p>
            <Link to="/" className="btn btn-primary mt-2">Back to Home</Link>
          </div>
        ) : (
          <form className="waitlist-form card" onSubmit={handleSubmit} id="waitlist-form">
            <div className="form-group">
              <label htmlFor="wl-name">Full Name *</label>
              <input type="text" id="wl-name" required value={waitlistForm.name}
                onChange={e => setWaitlistForm({ ...waitlistForm, name: e.target.value })}
                placeholder="Your full name" />
            </div>
            <div className="form-group">
              <label htmlFor="wl-email">Email Address *</label>
              <input type="email" id="wl-email" required value={waitlistForm.email}
                onChange={e => setWaitlistForm({ ...waitlistForm, email: e.target.value })}
                placeholder="you@example.com" />
            </div>
            <div className="form-group">
              <label htmlFor="wl-role">I am a...</label>
              <select id="wl-role" value={waitlistForm.role}
                onChange={e => setWaitlistForm({ ...waitlistForm, role: e.target.value })}>
                <option value="">Select...</option>
                <option value="business_owner">Business Owner</option>
                <option value="shopper">Shopper / Explorer</option>
                <option value="event_organizer">Event Organizer</option>
                <option value="handyman">Service Provider</option>
                <option value="content_creator">Content Creator</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="wl-message">Message (Optional)</label>
              <textarea id="wl-message" rows="3" value={waitlistForm.message}
                onChange={e => setWaitlistForm({ ...waitlistForm, message: e.target.value })}
                placeholder="Any features you would like to see?" />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
              {submitting ? 'Submitting...' : 'Join Wanda'}
            </button>
            {error && <p style={{ color: 'var(--red)', marginTop: '0.75rem', fontSize: '0.85rem' }}>{error}</p>}
          </form>
        )}
      </div>
    </section>
  )
}
