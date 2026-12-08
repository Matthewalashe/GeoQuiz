/**
 * How complete a profile is, and what to do next. The same checklist is scored in the database
 * (listing_completeness / user_completeness in supabase/update-2026-10-26.sql), which sends the
 * reminders, so the percentage people see and the reminders always agree.
 */
import { isImageUrl } from './imageOptimizer.js'

const has = (v) => typeof v === 'string' ? v.trim() !== '' : v != null && v !== false
const list = (v) => (Array.isArray(v) ? v : [])
/** Catalogue items that are ready to sell: a name, a price and a photo. */
export const readyProducts = (catalog) => list(catalog).filter((c) => c?.name && Number(c.price) > 0 && isImageUrl(c.image))

/** A shop's, artisan's or brand's checklist. `to`: where to fix it (edit form, or a section of the shop page). */
export function shopChecklist(l) {
  const edit = `/list-your-business/form?edit=${l.id}`
  const artisan = l.listing_type === 'handyman'
  const brand = !!l.verified_brand
  return [
    { key: 'logo', label: 'Add your logo', done: isImageUrl(l.logo_url), to: edit },
    { key: 'photos', label: 'Add at least 3 photos of your shop or work', done: list(l.photos).length >= 3, to: edit },
    { key: 'about', label: 'Describe what you do (a few sentences)', done: has(l.description) && l.description.trim().length >= 80, to: edit },
    { key: 'contact', label: 'Add a phone or WhatsApp number', done: has(l.phone) || has(l.whatsapp), to: edit },
    { key: 'map', label: 'Put your shop on the map', done: l.lat != null && l.lng != null, to: edit },
    { key: 'hours', label: 'Add your opening hours', done: has(l.hours) && JSON.stringify(l.hours) !== '{}', to: edit },
    { key: 'social', label: 'Add your Instagram or website', done: has(l.instagram) || has(l.website), to: edit },
    artisan
      ? { key: 'experience', label: 'Add your years of experience', done: Number(l.experience_years) > 0, to: edit }
      : { key: 'catalogue', label: 'Add 3 products with photos and prices', done: readyProducts(l.catalog).length >= 3, to: '#catalogue' },
    { key: 'nigerian', label: 'Confirm what you sell is made in Nigeria', done: !!l.made_in_nigeria, to: edit },
    ...(artisan ? [] : [{ key: 'payments', label: 'Take payments on Wanda', done: !!l.accepts_payments, to: '#payouts' }]),
    ...(brand ? [{ key: 'cover', label: 'Add a wide cover photo for your brand page', done: isImageUrl(l.cover_url), to: edit }] : []),
  ]
}

/** An ordinary user's checklist (phone comes from their private profile). */
export function userChecklist(p) {
  const edit = '/profile/edit'
  return [
    { key: 'photo', label: 'Add a profile photo', done: isImageUrl(p.avatar_url), to: edit },
    { key: 'cover', label: 'Add a cover photo', done: isImageUrl(p.cover_image), to: edit },
    { key: 'name', label: 'Add your name', done: has(p.full_name), to: edit },
    { key: 'username', label: 'Choose a username', done: has(p.username), to: edit },
    { key: 'bio', label: 'Write a short bio', done: has(p.bio) && p.bio.trim().length >= 20, to: edit },
    { key: 'location', label: 'Add where you are', done: has(p.location), to: edit },
    { key: 'phone', label: 'Add your phone number (only you see it)', done: has(p.phone), to: edit },
  ]
}

/** { percent, done, total, next } for a checklist. */
export function score(items) {
  const done = items.filter((i) => i.done).length
  return { percent: items.length ? Math.round((done / items.length) * 100) : 100, done, total: items.length, next: items.find((i) => !i.done) || null }
}

/** Every photo of a product, main one first: `image`, then any in `images` (no repeats). */
export const photosOf = (p) => [...new Set([p?.image, ...list(p?.images)].filter((u) => isImageUrl(u)))]
