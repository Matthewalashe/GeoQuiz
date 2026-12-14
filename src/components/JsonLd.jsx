import { useEffect } from 'react'

/**
 * Extra structured data for a page (a list of films, a person, a match), added next to the page's own <SEO>.
 * Kept apart from SEO's JSON-LD so the two never remove each other. Renders nothing.
 */
export default function JsonLd({ data }) {
  const text = data && (!Array.isArray(data) || data.length) ? JSON.stringify(data) : ''
  useEffect(() => {
    if (!text) return undefined
    const el = document.createElement('script')
    el.type = 'application/ld+json'
    el.setAttribute('data-jsonld-extra', 'true')
    el.textContent = text
    document.head.appendChild(el)
    return () => el.remove()
  }, [text])
  return null
}
