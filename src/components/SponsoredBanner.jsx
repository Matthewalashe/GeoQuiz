import { useState, useEffect } from 'react'
import { getSponsors } from '../lib/cms.js'

// Sponsor logo with fallback to emoji
function SponsorLogo({ sponsor, size = 36 }) {
  const [failed, setFailed] = useState(false)
  if (!sponsor.logo || failed) {
    return <span className="sponsor-emoji" style={{ fontSize: size * 0.7 }}>{sponsor.icon}</span>
  }
  return (
    <img
      src={sponsor.logo}
      alt={sponsor.brand}
      className="sponsor-logo-img"
      width={size}
      height={size}
      onError={() => setFailed(true)}
      loading="lazy"
      style={{ width: size, height: size, objectFit: 'contain', borderRadius: 6, background: '#fff' }}
    />
  )
}

// In-game sponsored banner: shows below funFact during feedback
export function SponsoredBanner({ questionId }) {
  const [sponsor, setSponsor] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getSponsors()
      .then(({ data }) => {
        const found = (data || []).find(s => s.active && s.questionIds?.includes(questionId))
        if (found) {
          // 30% chance to show (respect user experience)
          if (Math.random() <= 0.3) {
            setSponsor(found)
          }
        }
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [questionId])

  if (loading || !sponsor) return null

  return (
    <div className="sponsored-banner">
      <span className="sponsored-label">Sponsored</span>
      <div className="sponsored-brand">
        <SponsorLogo sponsor={sponsor} size={28} />
        <span>{sponsor.brand}</span>
      </div>
      <div className="sponsored-msg">{sponsor.message}</div>
      <a href={sponsor.url} target="_blank" rel="noopener noreferrer" className="sponsored-cta">
        {sponsor.cta} →
      </a>
    </div>
  )
}

