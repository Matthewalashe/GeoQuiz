import { useState } from 'react'
import {
  CopyRegular, ArrowDownloadRegular, ShareRegular, CheckmarkCircleRegular, CompassNorthwestRegular, GlobeRegular, GamesRegular,
  CalendarRegular, StoreMicrosoftRegular, WrenchRegular, ChatRegular, ImageRegular, HomeRegular, TrophyRegular, MapRegular,
} from '@fluentui/react-icons'

export default function Flyer() {
  const [copied, setCopied] = useState(false)
 const shareText = "Experience Nigeria like never before! 🇳🇬 Pin locations on interactive maps, discover beautiful landmarks, unlock achievements, and climb the global rankings. Download the app at visitnaija.online!"

  function handleCopy() {
    navigator.clipboard.writeText(shareText)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleShare() {
    if (navigator.share) {
      navigator.share({
        title: 'Wanda: Experience Nigeria',
        text: shareText,
        url: 'https://visitnaija.online'
      }).catch(() => {})
    } else {
      handleCopy()
    }
  }

  const features = [
    { icon: <CompassNorthwestRegular />, title: 'Explore Lagos', desc: 'Restaurants, hotels, beaches, nightlife and hidden gems, on a map and in lists.' },
    { icon: <GlobeRegular />, title: 'Wanda World', desc: 'Real Lagos in 3D: drive a danfo, collect postcards and find shops on every street.' },
    { icon: <GamesRegular />, title: 'Games', desc: 'Map Quiz, Trivia, PostCards and PinPoint. Earn XP and Wanda Coins and climb one leaderboard.' },
    { icon: <CalendarRegular />, title: 'Events', desc: 'See what is on in Lagos, RSVP, get your pass and create your own events.' },
    { icon: <StoreMicrosoftRegular />, title: 'Shops', desc: 'Open a shop on Wanda: get found, chat with customers and get paid.' },
    { icon: <WrenchRegular />, title: 'Artisans', desc: 'Electricians, plumbers, tailors and more near you. Message them on Wanda.' },
    { icon: <ChatRegular />, title: 'Updates', desc: 'New stock, promos and news from shops and people around Lagos.' },
    { icon: <ImageRegular />, title: 'Postcards', desc: 'Collect postcards of Nigerian landmarks as you explore and play.' },
  ]

  const sitemap = [
    { label: 'Home', path: '/', icon: <HomeRegular /> },
    { label: 'Explore', path: '/explore', icon: <CompassNorthwestRegular /> },
    { label: 'Play', path: '/play', icon: <GamesRegular /> },
    { label: 'Events', path: '/pass', icon: <CalendarRegular /> },
    { label: 'Updates', path: '/updates', icon: <ChatRegular /> },
    { label: 'Leaderboard', path: '/leaderboard', icon: <TrophyRegular /> },
    { label: 'Open a shop', path: '/list-your-business', icon: <StoreMicrosoftRegular /> },
    { label: 'Artisans', path: '/handymen', icon: <WrenchRegular /> },
    { label: 'Discovery', path: '/discovery', icon: <MapRegular /> },
  ]

  return (
    <div className="flyer-page">
      {/* Hero Section */}
      <div className="flyer-hero">
        <img src="/wanda-logo.png" alt="Wanda" className="flyer-hero-logo" />
        <h1 className="flyer-hero-title">WANDA</h1>
        <p className="flyer-hero-tagline">Experience Nigeria Like Never Before</p>
        <div className="flyer-hero-badges">
          <span className="flyer-badge">🇳🇬 Made in Nigeria</span>
 <span className="flyer-badge"> PWA: Works Offline</span>
          <span className="flyer-badge">Free to use</span>
        </div>
      </div>

      {/* Feature Grid */}
      <div className="flyer-section">
        <h2 className="flyer-section-title">Everything in One App</h2>
        <div className="flyer-feature-grid">
          {features.map((f, i) => (
            <div key={i} className="flyer-feature-card">
              <span className="flyer-feature-icon">{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* QR + Share Section */}
      <div className="flyer-cta-section">
        <div className="flyer-qr-block">
          <img 
            src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&format=png&data=https%3A%2F%2Fvisitnaija.online" 
            alt="QR Code" className="flyer-qr-img" 
          />
          <div className="flyer-qr-label">
            <strong>Scan to Visit</strong>
            <span>visitnaija.online</span>
          </div>
        </div>
        <div className="flyer-share-actions">
          <h2>Share Wanda</h2>
          <p className="flyer-share-caption">{shareText}</p>
          <button className="btn btn-primary flyer-action-btn" onClick={handleCopy}>
            {copied ? <CheckmarkCircleRegular fontSize={20} /> : <CopyRegular fontSize={20} />}
            {copied ? "Copied!" : "Copy Share Caption"}
          </button>
          <button className="btn btn-outline flyer-action-btn" onClick={handleShare}>
            <ShareRegular fontSize={20} />
            Share App Link
          </button>
          <a href="/wanda-logo.png" download="wanda-logo.png" className="btn btn-outline flyer-action-btn download-btn">
            <ArrowDownloadRegular fontSize={20} />
            Download Flyer Image
          </a>
        </div>
      </div>

      {/* Sitemap */}
      <div className="flyer-section">
        <h2 className="flyer-section-title">App Sitemap: Where to Find Everything</h2>
        <div className="flyer-sitemap-grid">
          {sitemap.map((s, i) => (
            <a key={i} href={s.path} className="flyer-sitemap-item">
              <span>{s.icon}</span>
              <span>{s.label}</span>
            </a>
          ))}
        </div>
      </div>

      {/* Creator */}
      <div className="flyer-creator">
 <span>Built with by</span>
        <strong>WhiteArts Technologies</strong>
      </div>
      <style>{`
        .flyer-page {
          max-width: 800px; margin: 0 auto; padding: 1.5rem 1.25rem 5rem;
          font-family: var(--font-body); color: var(--text);
        }

        /* Hero */
        .flyer-hero {
          text-align: center; padding: 3rem 1.5rem;
          background: #0F1419;
          border-radius: 24px; margin-bottom: 2rem;
          border: 1px solid rgba(0,0,0,0.06);
        }
        .flyer-hero-logo { height: 64px; margin-bottom: 1rem; }
        .flyer-hero-title {
          font-family: var(--font-head); font-size: 2.5rem; font-weight: 800;
          letter-spacing: 0.1em; color: var(--primary); margin: 0 0 0.5rem;
        }
        .flyer-hero-tagline {
          font-size: 1.1rem; color: var(--text-secondary); margin: 0 0 1.25rem;
        }
        .flyer-hero-badges { display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: center; }
        .flyer-badge {
          padding: 0.35rem 0.85rem; border-radius: 100px; font-size: 0.75rem;
          font-weight: 600; background: rgba(0,0,0,0.06); color: var(--primary);
          border: 1px solid rgba(0,0,0,0.10);
        }

        /* Sections */
        .flyer-section { margin-bottom: 2rem; }
        .flyer-section-title {
          font-family: var(--font-head); font-size: 1.3rem; font-weight: 700;
          text-align: center; margin-bottom: 1.25rem; color: var(--text);
        }

        /* Feature Grid */
        .flyer-feature-grid {
          display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
          gap: 1rem;
        }
        .flyer-feature-card {
          background: var(--surface); border: 1px solid var(--border);
          border-radius: 16px; padding: 1.25rem; transition: transform 0.2s, box-shadow 0.2s;
        }
        .flyer-feature-card:hover {
          transform: translateY(-2px); box-shadow: 0 6px 20px rgba(0,0,0,0.15);
        }
        .flyer-feature-icon { font-size: 1.8rem; display: block; margin-bottom: 0.5rem; }
        .flyer-feature-card h3 {
          font-family: var(--font-head); font-size: 0.95rem; font-weight: 700;
          margin: 0 0 0.35rem; color: var(--text);
        }
        .flyer-feature-card p {
          font-size: 0.8rem; color: var(--text-secondary); line-height: 1.5; margin: 0;
        }

        /* CTA Section */
        .flyer-cta-section {
          display: grid; grid-template-columns: auto 1fr; gap: 2rem;
          background: var(--surface); border: 1px solid var(--border);
          border-radius: 20px; padding: 2rem; margin-bottom: 2rem;
          align-items: center;
        }
        @media (max-width: 600px) {
          .flyer-cta-section { grid-template-columns: 1fr; text-align: center; }
        }
        .flyer-qr-block { display: flex; flex-direction: column; align-items: center; gap: 0.75rem; }
        .flyer-qr-img {
          width: 140px; height: 140px; border-radius: 12px;
          border: 3px solid var(--primary); padding: 6px; background: #fff;
        }
        .flyer-qr-label { text-align: center; }
        .flyer-qr-label strong {
          display: block; font-family: var(--font-head); font-size: 0.8rem;
          letter-spacing: 0.05em; color: var(--text);
        }
        .flyer-qr-label span { font-size: 0.8rem; color: var(--primary); font-weight: 600; }

        .flyer-share-actions h2 {
          font-family: var(--font-head); font-size: 1.2rem; margin: 0 0 0.5rem;
        }
        .flyer-share-caption {
          font-size: 0.82rem; color: var(--text-secondary); line-height: 1.55;
          background: var(--bg-alt); padding: 0.85rem; border-radius: 10px;
          border: 1px solid var(--border); margin-bottom: 1rem;
        }
        .flyer-action-btn {
          width: 100%; margin-bottom: 0.6rem; text-transform: none;
          display: flex; align-items: center; justify-content: center; gap: 0.5rem;
        }
        .download-btn { margin-bottom: 0; }

        /* Sitemap */
        .flyer-sitemap-grid {
          display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
          gap: 0.6rem;
        }
        .flyer-sitemap-item {
          display: flex; align-items: center; gap: 0.5rem; padding: 0.7rem 1rem;
          background: var(--surface); border: 1px solid var(--border);
          border-radius: 12px; text-decoration: none; color: var(--text);
          font-size: 0.85rem; font-weight: 500; transition: all 0.2s;
        }
        .flyer-sitemap-item:hover {
          border-color: var(--primary); color: var(--primary);
          background: rgba(0,0,0,0.06);
        }

        /* Creator */
        .flyer-creator {
          text-align: center; padding: 2rem 0 1rem; font-size: 0.8rem;
          color: var(--text-secondary);
        }
        .flyer-creator strong {
          display: block; color: var(--primary); font-size: 0.85rem; margin-top: 0.2rem;
        }
      `}</style>
    </div>
  )
}
