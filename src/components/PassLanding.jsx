import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { submitWaitlist, supabase } from '../lib/supabase.js'
import { CalendarRegular, AddRegular, ChevronLeftRegular, ChevronRightRegular, LocationRegular, ClockRegular } from '@fluentui/react-icons'

// Nigerian public holidays & Lagos happenings (recurring annually)
const LAGOS_HAPPENINGS = [
  { month: 1, day: 1, title: 'New Year\'s Day', type: 'holiday', venue: 'Lagos' },
  { month: 1, day: 14, title: 'Lagos Art Fair', type: 'culture', venue: 'Eko Hotel' },
  { month: 2, day: 14, title: 'Valentine\'s Day', type: 'social', venue: 'Lagos' },
  { month: 3, day: 8, title: 'International Women\'s Day', type: 'social', venue: 'Lagos' },
  { month: 3, day: 29, title: 'Eid-el-Maulud', type: 'holiday', venue: 'Lagos' },
  { month: 4, day: 18, title: 'Good Friday', type: 'holiday', venue: 'Lagos' },
  { month: 4, day: 21, title: 'Easter Monday', type: 'holiday', venue: 'Lagos' },
  { month: 5, day: 1, title: 'Workers\' Day', type: 'holiday', venue: 'Lagos' },
  { month: 5, day: 27, title: 'Children\'s Day', type: 'holiday', venue: 'Lagos' },
  { month: 6, day: 12, title: 'Democracy Day', type: 'holiday', venue: 'Lagos' },
  { month: 6, day: 14, title: 'Lagos Food Festival', type: 'food', venue: 'Muri Okunola Park' },
  { month: 7, day: 5, title: 'Eyo Festival', type: 'culture', venue: 'Lagos Island' },
  { month: 8, day: 2, title: 'Felabration', type: 'music', venue: 'New Afrika Shrine' },
  { month: 8, day: 15, title: 'Lagos Carnival', type: 'culture', venue: 'Tafawa Balewa Square' },
  { month: 9, day: 6, title: 'Lagos Fashion Week', type: 'fashion', venue: 'Federal Palace Hotel' },
  { month: 10, day: 1, title: 'Independence Day', type: 'holiday', venue: 'Lagos' },
  { month: 10, day: 18, title: 'Lagos Biennial', type: 'culture', venue: 'Lagos Island' },
  { month: 10, day: 25, title: 'GTBank Food & Drink Festival', type: 'food', venue: 'Plot 1, Water Corp Road' },
  { month: 11, day: 11, title: 'Lagos International Jazz Festival', type: 'music', venue: 'Eko Hotel' },
  { month: 11, day: 22, title: 'Art X Lagos', type: 'culture', venue: 'Civic Centre, VI' },
  { month: 12, day: 1, title: 'Detty December Begins', type: 'social', venue: 'Lagos' },
  { month: 12, day: 7, title: 'Afro Nation Nigeria', type: 'music', venue: 'Eko Atlantic' },
  { month: 12, day: 14, title: 'Flytime Music Festival', type: 'music', venue: 'Eko Convention Centre' },
  { month: 12, day: 20, title: 'The Homecoming Festival', type: 'music', venue: 'Eko Atlantic' },
  { month: 12, day: 25, title: 'Christmas Day', type: 'holiday', venue: 'Lagos' },
  { month: 12, day: 26, title: 'Boxing Day', type: 'holiday', venue: 'Lagos' },
  { month: 12, day: 31, title: 'New Year\'s Eve', type: 'social', venue: 'Lagos' },
]

const HAPPENING_COLORS = {
  holiday: '#536471', music: '#1D9BF0', culture: '#7856FF',
  food: '#F97316', fashion: '#EC4899', social: '#0F1419',
}

const PASS_TYPES = [
  {
    id: 'explorer',
    name: 'Explorer Pass',
    tagline: 'Pick your favorites',
    desc: 'Choose 3, 5, or 7 attractions from our curated list. Use them at your own pace within 60 days.',
    options: ['3 Attractions', '5 Attractions', '7 Attractions'],
    icon: '',
    color: 'var(--teal)',
  },
  {
    id: 'allday',
    name: 'All-Day Pass',
    tagline: 'Unlimited access',
    desc: 'Visit as many attractions as you want for 1, 2, or 3 consecutive days. Go at full speed.',
    options: ['1 Day', '2 Days', '3 Days'],
    icon: '',
    color: 'var(--primary)',
  },
]

const INCLUDED = [
  { icon: '', label: 'Attraction entry', desc: 'Skip-the-line at partner venues' },
  { icon: '', label: 'Transport voucher', desc: 'Ride credits for getting between stops' },
  { icon: '', label: 'Restaurant deals', desc: 'Exclusive discounts at partner restaurants' },
  { icon: '', label: 'Digital pass', desc: 'QR code on your phone, no printing needed' },
]

const ATTRACTIONS = [
  'Nike Art Gallery', 'Lekki Conservation Centre', 'New Afrika Shrine',
  'Kalakuta Museum', 'Freedom Park', 'Tarkwa Bay Beach',
  'National Theatre', 'Elegushi Beach', 'Bogobiri House',
  'Olumo Rock', 'Badagry Heritage Museum', 'Inagbe Grand Resort',
]

export default function PassLanding() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [interest, setInterest] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [events, setEvents] = useState([])
  const [activeTab, setActiveTab] = useState('events')
  const [calMonth, setCalMonth] = useState(new Date().getMonth())
  const [calYear, setCalYear] = useState(new Date().getFullYear())
  const [selectedDate, setSelectedDate] = useState(null)

  useEffect(() => {
    supabase?.from('events')
      .select('*')
      .eq('visibility', 'public')
      .eq('status', 'published')
      .order('start_date')
      .limit(50)
      .then(({ data }) => setEvents(data || []))
  }, [])

  // Build calendar grid for current month
  const calendarDays = useMemo(() => {
    const first = new Date(calYear, calMonth, 1)
    const startDay = first.getDay() // 0=Sun
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate()
    const cells = []
    for (let i = 0; i < startDay; i++) cells.push(null)
    for (let d = 1; d <= daysInMonth; d++) cells.push(d)
    return cells
  }, [calMonth, calYear])

  // Merge happenings + supabase events for the current month
  const monthEvents = useMemo(() => {
    const merged = []
    // Static Lagos happenings for this month
    LAGOS_HAPPENINGS.filter(h => h.month === calMonth + 1).forEach(h => {
      merged.push({ ...h, date: new Date(calYear, calMonth, h.day), source: 'happening' })
    })
    // Supabase events in this month
    events.forEach(ev => {
      const d = new Date(ev.start_date)
      if (d.getMonth() === calMonth && d.getFullYear() === calYear) {
        merged.push({ title: ev.title, type: ev.category || 'social', venue: ev.venue_name, date: d, source: 'event', slug: ev.slug, image_url: ev.image_url, is_free: ev.is_free, price: ev.price })
      }
    })
    return merged.sort((a, b) => a.date - b.date)
  }, [calMonth, calYear, events])

  // Events for selected date
  const selectedEvents = useMemo(() => {
    if (!selectedDate) return monthEvents
    return monthEvents.filter(e => e.date.getDate() === selectedDate)
  }, [selectedDate, monthEvents])

  // Check if a day has events
  function dayHasEvents(day) {
    return monthEvents.some(e => e.date.getDate() === day)
  }

  function getDayDots(day) {
    return monthEvents.filter(e => e.date.getDate() === day).slice(0, 3)
  }

  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

  function prevMonth() {
    if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1) }
    else setCalMonth(m => m - 1)
    setSelectedDate(null)
  }
  function nextMonth() {
    if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1) }
    else setCalMonth(m => m + 1)
    setSelectedDate(null)
  }

  function formatEventDate(d) {
    return new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!name.trim() || !email.trim()) return
    setSaving(true)
    setError(null)
    try {
      await submitWaitlist({
        name: name.trim(),
        email: email.trim(),
        role: 'pass_interest',
        message: interest || 'Wanda Pass waitlist',
      })
      setSubmitted(true)
    } catch (err) {
      console.error(err)
      setError('Something went wrong. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="pass-page">
      <div className="pass-tabs">
        <button className={`pass-tab ${activeTab === 'events' ? 'active' : ''}`} onClick={() => setActiveTab('events')}>Events</button>
        <button className={`pass-tab ${activeTab === 'wanda-pass' ? 'active' : ''}`} onClick={() => setActiveTab('wanda-pass')}>Wanda Pass</button>
      </div>

      {activeTab === 'events' && (<>
        {/* Create Event CTA */}
        <div className="pass-section">
          <button className="pl-create-cta" onClick={() => navigate('/pass/create')}>
            <AddRegular fontSize={20} /> Create Event
          </button>
        </div>

        {/* Calendar */}
        <div className="ec-calendar">
          <div className="ec-cal-header">
            <button type="button" className="ec-cal-nav" onClick={prevMonth}><ChevronLeftRegular fontSize={18} /></button>
            <span className="ec-cal-title">{MONTH_NAMES[calMonth]} {calYear}</span>
            <button type="button" className="ec-cal-nav" onClick={nextMonth}><ChevronRightRegular fontSize={18} /></button>
          </div>
          <div className="ec-cal-weekdays">
            {['S','M','T','W','T','F','S'].map((d, i) => <span key={i}>{d}</span>)}
          </div>
          <div className="ec-cal-grid">
            {calendarDays.map((day, i) => {
              if (!day) return <div key={`e${i}`} className="ec-cal-cell ec-empty" />
              const isToday = day === new Date().getDate() && calMonth === new Date().getMonth() && calYear === new Date().getFullYear()
              const isSelected = day === selectedDate
              const dots = getDayDots(day)
              return (
                <button
                  key={day}
                  type="button"
                  className={`ec-cal-cell ${isToday ? 'ec-today' : ''} ${isSelected ? 'ec-selected' : ''} ${dots.length ? 'ec-has-event' : ''}`}
                  onClick={() => setSelectedDate(selectedDate === day ? null : day)}
                >
                  <span>{day}</span>
                  {dots.length > 0 && (
                    <div className="ec-dots">
                      {dots.map((d, j) => <span key={j} className="ec-dot" style={{ background: HAPPENING_COLORS[d.type] || '#0F1419' }} />)}
                    </div>
                  )}
                </button>
              )
            })}
          </div>
          {/* Legend */}
          <div className="ec-legend">
            {Object.entries(HAPPENING_COLORS).map(([type, color]) => (
              <span key={type} className="ec-legend-item">
                <span className="ec-dot" style={{ background: color }} /> {type}
              </span>
            ))}
          </div>
        </div>

        {/* Event list for selected date or all month */}
        <div className="ec-list">
          <h3 className="ec-list-title">
            {selectedDate
              ? `${selectedDate} ${MONTH_NAMES[calMonth]}`
              : `${MONTH_NAMES[calMonth]} Happenings`
            }
            {selectedDate && <button type="button" className="ec-clear" onClick={() => setSelectedDate(null)}>Show all</button>}
          </h3>
          {selectedEvents.length === 0 && (
            <p className="ec-empty-msg">No events on this day. Tap another date or browse the month.</p>
          )}
          {selectedEvents.map((ev, i) => (
            ev.slug ? (
              <Link to={`/pass/${ev.slug}`} key={i} className="ec-event-card">
                {ev.image_url && <img src={ev.image_url} alt="" className="ec-event-img" loading="lazy" />}
                <div className="ec-event-info">
                  <span className="ec-event-type" style={{ background: HAPPENING_COLORS[ev.type] || '#0F1419' }}>{ev.type}</span>
                  <h4>{ev.title}</h4>
                  <div className="ec-event-meta">
                    <span><ClockRegular fontSize={13} /> {ev.date.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</span>
                    <span><LocationRegular fontSize={13} /> {ev.venue || 'Lagos'}</span>
                    {ev.is_free !== undefined && <span>{ev.is_free ? 'Free' : `₦${Number(ev.price || 0).toLocaleString()}`}</span>}
                  </div>
                </div>
              </Link>
            ) : (
              <div key={i} className="ec-event-card">
                <div className="ec-event-info">
                  <span className="ec-event-type" style={{ background: HAPPENING_COLORS[ev.type] || '#0F1419' }}>{ev.type}</span>
                  <h4>{ev.title}</h4>
                  <div className="ec-event-meta">
                    <span><ClockRegular fontSize={13} /> {ev.date.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</span>
                    <span><LocationRegular fontSize={13} /> {ev.venue || 'Lagos'}</span>
                  </div>
                </div>
              </div>
            )
          ))}
        </div>
      </>)}

      {activeTab === 'wanda-pass' && (<>
        {/* Hero */}
        <div className="pass-hero">
          <span className="pass-badge">COMING SOON</span>
          <h1 className="pass-title">Wanda Pass</h1>
          <p className="pass-subtitle">
            One pass. Multiple attractions. Zero hassle.
            <br />
            The smartest way to experience Lagos.
          </p>
        </div>

        {/* How it works */}
        <div className="pass-section">
          <h2 className="pass-h2">How it works</h2>
          <div className="pass-steps">
            <div className="pass-step">
              <span className="pass-step-num">1</span>
              <strong>Pick your pass</strong>
              <span>Choose Explorer or All-Day based on your style</span>
            </div>
            <div className="pass-step">
              <span className="pass-step-num">2</span>
              <strong>Get your QR code</strong>
              <span>Instant digital pass on your phone</span>
            </div>
            <div className="pass-step">
              <span className="pass-step-num">3</span>
              <strong>Scan and enter</strong>
              <span>Show your pass at any partner venue</span>
            </div>
          </div>
        </div>

        {/* Pass types */}
        <div className="pass-section">
          <h2 className="pass-h2">Choose your pass</h2>
          <div className="pass-types">
            {PASS_TYPES.map(p => (
              <div key={p.id} className="pass-type-card" style={{ '--pc': p.color }}>
                <span className="pass-type-icon">{p.icon}</span>
                <h3>{p.name}</h3>
                <span className="pass-type-tag">{p.tagline}</span>
                <p>{p.desc}</p>
                <div className="pass-options">
                  {p.options.map(o => (
                    <span key={o} className="pass-option">{o}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* What's included */}
        <div className="pass-section">
          <h2 className="pass-h2">What is included</h2>
          <div className="pass-included">
            {INCLUDED.map(i => (
              <div key={i.label} className="pass-inc-item">
                <span className="pass-inc-icon">{i.icon}</span>
                <div>
                  <strong>{i.label}</strong>
                  <span>{i.desc}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Partner attractions */}
        <div className="pass-section">
          <h2 className="pass-h2">Partner attractions</h2>
          <div className="pass-partners">
            {ATTRACTIONS.map(a => (
              <span key={a} className="pass-partner">{a}</span>
            ))}
          </div>
          <p className="pass-more">...and more being added every week</p>
        </div>

        {/* Business Partnership */}
        <div className="pass-section pass-waitlist-section">
          {submitted ? (
            <div className="pass-waitlist-done">
              <h3>Thanks for reaching out!</h3>
              <p>Our team will get back to you within 48 hours.</p>
              <Link to="/explore" className="pass-explore-link">Explore Wanda while you wait</Link>
            </div>
          ) : (
            <>
              <h2 className="pass-h2">Partner with Wanda Pass</h2>
              <p className="pass-waitlist-desc">
                Are you a hotel, restaurant, tour guide, logistics company, or attraction? Join the Wanda Pass network and get discovered by thousands of explorers across Nigeria.
              </p>
              {error && (
                <div style={{ marginBottom: '0.75rem', padding: '0.75rem 1rem', borderRadius: '0.5rem', background: 'rgba(239,68,68,0.12)', color: '#ef4444', fontSize: '0.9rem', textAlign: 'center' }}>
                  {error}
                </div>
              )}
              <form className="pass-form" onSubmit={handleSubmit}>
                <input
                  type="text" placeholder="Business name" value={name}
                  onChange={e => setName(e.target.value)} required
                />
                <input
                  type="email" placeholder="Business email" value={email}
                  onChange={e => setEmail(e.target.value)} required
                />
                <select value={interest} onChange={e => setInterest(e.target.value)}>
                  <option value="">What type of business?</option>
                  <option value="hotel">Hotel / Guest House</option>
                  <option value="restaurant">Restaurant / Bar / Lounge</option>
                  <option value="tour_guide">Tour Guide / Travel Agency</option>
                  <option value="logistics">Logistics / Transport</option>
                  <option value="attraction">Attraction / Museum / Park</option>
                  <option value="event_venue">Event Venue / Centre</option>
                  <option value="spa">Spa / Wellness</option>
                  <option value="other">Other</option>
                </select>
                <button type="submit" disabled={saving}>
                  {saving ? 'Sending...' : 'Contact us to partner'}
                </button>
              </form>
            </>
          )}
        </div>
      </>)}
    </section>
  )
}
