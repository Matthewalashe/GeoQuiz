import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const BASE_URL = 'https://visitnaija.online'
const SITE_NAME = 'Wanda'
const DEFAULT_IMAGE = `${BASE_URL}/og/wanda-preview.jpg`

/**
 * SEO: Lightweight per-route head tag manager.
 * 
 * Updates document.title, canonical, description, and all OG/Twitter tags
 * on mount. Restores defaults on unmount (SPA navigation).
 * Also injects JSON-LD structured data if provided.
 * 
 * Usage:
 *   <SEO title="Play Games" description="Fun geography games..." />
 *   <SEO {...SEO_PAGES.explore} />
 */
export default function SEO({
  title,           // Page-specific title (appended with site name)
  fullTitle,       // If provided, used as-is without appending site name
  description,     // Page-specific description
  image,           // OG image URL (optional, defaults to the Wanda preview card)
  type = 'website', // OG type
  noIndex = false,  // Set true for auth/admin pages
  jsonLd,          // JSON-LD structured data object (optional)
}) {
  const { pathname, search } = useLocation()
  const displayTitle = fullTitle || (title ? `${title} | ${SITE_NAME}` : SITE_NAME)
  // Explore by state or category (/explore?state=oyo, /explore?category=food) are pages of their own in the
  // sitemap, so they keep that part of their address
  const qs = pathname === '/explore' ? new URLSearchParams(search) : null
  const keep = qs ? [['state', qs.get('state')], ['category', qs.get('category')]].filter(([, v]) => v && /^[a-z -]{2,20}$/.test(v)) : []
  const fullUrl = `${BASE_URL}${pathname}${keep.length ? `?${keep.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}` : ''}`
  const desc = description || "Wanda is the free app for things to do across Nigeria: places to visit, festivals and getaways, events and tickets, Nigerian-made shops, artisans and games."
  const keywords = 'Wanda, Wanda app, Wanda Nigeria, Wanda Travels, Wanda Visit, Wanda artisans, Wanda art, Wanda game, Wanda Pass, Wanda Lagos, visitnaija, visit naija, visit nigeria, Visit Naija, Visit Nigeria, detty december, detty december Lagos, sabilists, sabi, helpmeet, Lagos, Nigeria, restaurants, hotels, attractions, events, handymen, artisans, geography quiz, explore Lagos, things to do Lagos, Lagos nightlife, Nigerian travel, Nigeria discovery app'
  const ogImage = image || DEFAULT_IMAGE

  useEffect(() => {
    // ── Title ──
    const prevTitle = document.title
    document.title = displayTitle

    // ── Helper: set or create a <meta> tag ──
    function setMeta(attr, key, content) {
      let el = document.querySelector(`meta[${attr}="${key}"]`)
      if (!el) {
        el = document.createElement('meta')
        el.setAttribute(attr, key)
        document.head.appendChild(el)
      }
      el.setAttribute('content', content)
      return el
    }

    // ── Helper: set or create a <link> tag ──
    function setLink(rel, href) {
      let el = document.querySelector(`link[rel="${rel}"]`)
      if (!el) {
        el = document.createElement('link')
        el.setAttribute('rel', rel)
        document.head.appendChild(el)
      }
      el.setAttribute('href', href)
      return el
    }

    // ── Canonical ──
    setLink('canonical', fullUrl)

    // ── Description ──
    setMeta('name', 'description', desc)

    // ── Keywords ──
    setMeta('name', 'keywords', keywords)

    // ── Robots (noindex for admin/auth pages) ──
    if (noIndex) {
      setMeta('name', 'robots', 'noindex, nofollow')
    } else {
      const robotsEl = document.querySelector('meta[name="robots"]')
      if (robotsEl) robotsEl.remove()
    }

    // ── Open Graph ──
    setMeta('property', 'og:title', displayTitle)
    setMeta('property', 'og:description', desc)
    setMeta('property', 'og:url', fullUrl)
    setMeta('property', 'og:image', ogImage)
    setMeta('property', 'og:type', type)
    setMeta('property', 'og:site_name', SITE_NAME)

    // ── Twitter Card ──
    setMeta('name', 'twitter:title', displayTitle)
    setMeta('name', 'twitter:description', desc)
    setMeta('name', 'twitter:image', ogImage)

    // ── JSON-LD Structured Data (supports single object or array) ──
    const jsonLdEls = []
    if (jsonLd) {
      // Remove any existing SEO-managed JSON-LD
      document.querySelectorAll('script[data-seo-jsonld]').forEach(el => el.remove())

      const items = Array.isArray(jsonLd) ? jsonLd : [jsonLd]
      items.forEach(item => {
        const el = document.createElement('script')
        el.type = 'application/ld+json'
        el.setAttribute('data-seo-jsonld', 'true')
        el.textContent = JSON.stringify(item)
        document.head.appendChild(el)
        jsonLdEls.push(el)
      })
    }

    // ── Cleanup on unmount (restore defaults) ──
    return () => {
      document.title = prevTitle
      jsonLdEls.forEach(el => { if (el.parentNode) el.remove() })
    }
  }, [displayTitle, fullUrl, desc, ogImage, type, noIndex, jsonLd, keywords])

  return null // This component renders nothing
}
