import { useState, useEffect, useCallback, lazy, Suspense } from 'react'
import { img } from '../../lib/imageOptimizer.js'
import '../../admin.css'
import '../../admin-mobile.css'
import { Link } from 'react-router-dom'
import { adminFetch, adminUpsert, adminDelete, uploadFile, clearCache } from '../../lib/cms.js'
import { supabase, isAdmin } from '../../lib/supabase.js'
import { isDeveloper } from '../../lib/developers.js'
import { broadcastNotification, notifyListingApproved } from '../../lib/push.js'
import { searchUsers, sendOfficialMessage, broadcastOfficialMessage } from '../../lib/messaging.js'
import AdminGuard from './AdminGuard.jsx'
import ListingReview from './ListingReview.jsx'
import LocationPicker from '../LocationPicker.jsx'
import WandaLogo from '../WandaLogo.jsx'
const UsageAnalytics = lazy(() => import('./UsageAnalytics.jsx'))
const Mail = lazy(() => import('./Mail.jsx'))
// who can use Mail (hello@visitnaija.online): admins and moderators (the database checks the same)
const MAIL_ROLES = ['admin', 'super_admin', 'moderator']
const BrandReview = lazy(() => import('./BrandReview.jsx'))
const ExperienceReview = lazy(() => import('./ExperienceReview.jsx'))
const ClaimsReview = lazy(() => import('./ClaimsReview.jsx'))
const Activity = lazy(() => import('./Activity.jsx'))
const QuestionBank = lazy(() => import('./QuestionBank.jsx'))
const Verifications = lazy(() => import('./Queues.jsx').then((m) => ({ default: m.Verifications })))
const Promos = lazy(() => import('./Queues.jsx').then((m) => ({ default: m.Promos })))
const ShopCheckups = lazy(() => import('./Queues.jsx').then((m) => ({ default: m.ShopCheckups })))
const Prices = lazy(() => import('./Prices.jsx'))
const Developers = lazy(() => import('./Developers.jsx'))
const DeveloperHome = lazy(() => import('./DeveloperHome.jsx'))
const DeveloperTasks = lazy(() => import('../DeveloperTasks.jsx'))
const DeveloperEarnings = lazy(() => import('../DeveloperEarnings.jsx'))
const DeveloperPerformance = lazy(() => import('./DeveloperPerformance.jsx'))
const ModeratorTasks = lazy(() => import('./ModeratorTasks.jsx'))
import {
  DataBarVerticalRegular, LocationRegular, DiamondRegular, QuestionRegular, SettingsRegular, CheckmarkCircleRegular, DismissCircleRegular, MailInboxRegular, WrenchRegular, PeopleRegular, PersonRegular, ShieldCheckmarkRegular, EditRegular, MegaphoneRegular, BookQuestionMarkRegular, ImageRegular, GlobeRegular, ChatRegular, PulseRegular, DismissRegular, ReceiptRegular, MoneyRegular, MailRegular, BriefcaseRegular, HomeRegular, TaskListLtrRegular,
} from '@fluentui/react-icons'
import { sendEmail } from '../../lib/email.js'

// a business developer's own dashboard (email is for admins)
const DEV_SECTIONS = [
  { id: 'dev_home', label: 'Overview', icon: <HomeRegular />, note: 'Your day, your month and your link' },
  { id: 'dev_tasks', label: 'Tasks', icon: <TaskListLtrRegular />, note: 'Track, update and complete your work' },
  { id: 'dev_earnings', label: 'Earnings', icon: <MoneyRegular />, note: 'What you’ve earned and what’s due to you' },
]

// Section configs
const SECTIONS = [
  { id: 'overview', label: 'Overview', icon: <DataBarVerticalRegular /> },
  { id: 'activity', label: 'Activity', icon: <ReceiptRegular /> },
  { id: 'usage', label: 'Usage', icon: <PulseRegular /> },
  { id: 'mail', label: 'Mail', icon: <MailRegular /> },
  { id: 'my_tasks', label: 'My tasks', icon: <TaskListLtrRegular /> },
  { id: 'listings', label: 'Listings', icon: <LocationRegular />, table: 'cms_listings' },
  { id: 'sponsors', label: 'Sponsors', icon: <DiamondRegular />, table: 'cms_sponsors' },
  { id: 'questions', label: 'Questions', icon: <QuestionRegular />, table: 'cms_questions' },
  { id: 'bank', label: 'Question bank', icon: <BookQuestionMarkRegular /> },
  // ─── Game Content CMS ───
  { id: '_divider_content', label: '── Game Content ──', divider: true },
  { id: 'postcards', label: 'PostCards', icon: <ImageRegular />, table: 'cms_postcards' },
  { id: 'trivia_packs', label: 'Trivia Packs', icon: <BookQuestionMarkRegular />, table: 'cms_trivia_packs' },
  { id: 'pinpoint', label: 'Pin Drop Places', icon: <LocationRegular />, table: 'cms_pinpoint' },
  // ─── Other ───
  { id: '_divider_other', label: '── Other ──', divider: true },
  { id: 'submissions', label: 'Submissions', icon: <MailInboxRegular />, },
  { id: 'experiences', label: 'Experiences', icon: <ShieldCheckmarkRegular /> },
  { id: 'verify', label: 'Verification', icon: <ShieldCheckmarkRegular /> },
  { id: 'promos', label: 'Social ads', icon: <MegaphoneRegular /> },
  { id: 'checkups', label: 'Shop check-ups', icon: <ImageRegular /> },
  { id: 'brands', label: 'Brands', icon: <ShieldCheckmarkRegular /> },
  { id: 'claims', label: 'Claims', icon: <ShieldCheckmarkRegular /> },
  { id: 'prices', label: 'Prices', icon: <MoneyRegular /> },
  { id: 'handymen', label: 'Handymen', icon: <WrenchRegular />, },
  { id: 'hero_page', label: 'Hero Page', icon: <ImageRegular /> },
  { id: 'seo_og', label: 'SEO / OG Images', icon: <GlobeRegular /> },
  { id: 'users', label: 'Users', icon: <PeopleRegular /> },
  { id: 'referrals', label: 'Referrals', icon: <PeopleRegular /> },
  { id: 'developers', label: 'Business developers', icon: <BriefcaseRegular /> },
  { id: 'admin_messages', label: 'Messages', icon: <ChatRegular /> },
  { id: 'settings', label: 'Settings', icon: <SettingsRegular /> },
  // ─── Game Engine Config ───
]

const FIELD_DEFS = {
  cms_listings: [
    { key: 'id', label: 'Slug ID', type: 'text', required: true, placeholder: 'e.g. nok-vi' },
    { key: 'name', label: 'Name', type: 'text', required: true },
    { key: 'category', label: 'Category', type: 'select', options: ['restaurant','hotel','attraction','nightlife','park','culture','experience','shopping','event','heritage','market','beach','art','entertainment','spa','cinema','sports','fitness','healthcare','coworking','hub','library','tech','dealership','artisan','charity','airport','datacentre','headquarters','industry'] },
    { key: 'subcategory', label: 'Subcategory', type: 'text' },
    { key: 'area', label: 'Area', type: 'text', placeholder: 'e.g. Victoria Island' },
    { key: 'price_min', label: 'Price From (₦)', type: 'number', placeholder: 'e.g. 3000' },
    { key: 'price_max', label: 'Price To (₦)', type: 'number', placeholder: 'e.g. 15000' },
    { key: 'rating', label: 'Rating', type: 'number', step: '0.1', min: 0, max: 5 },
    { key: 'phone', label: 'Phone', type: 'text' },
    { key: 'whatsapp', label: 'WhatsApp', type: 'text' },
    { key: 'website', label: 'Website', type: 'text' },
    { key: 'instagram', label: 'Instagram', type: 'text' },
    { key: 'hours', label: 'Hours', type: 'text' },
    { key: 'lat', label: 'Latitude', type: 'number', step: '0.000001' },
    { key: 'lng', label: 'Longitude', type: 'number', step: '0.000001' },
    { key: 'description', label: 'Description', type: 'textarea', full: true },
    { key: 'tags', label: 'Tags (comma-separated)', type: 'text', full: true, placeholder: 'fine dining, african, date night' },
 { key: 'is_featured', label: 'Featured (promoted to top)', type: 'checkbox' },
    { key: 'sort_order', label: 'Sort Order (lower = higher)', type: 'number', placeholder: '0 = top' },
    { key: 'status', label: 'Status', type: 'select', options: ['draft','published','archived'] },
  ],
  cms_sponsors: [
    { key: 'id', label: 'Sponsor ID', type: 'text', required: true },
    { key: 'brand', label: 'Brand Name', type: 'text', required: true },
    { key: 'icon', label: 'Icon Emoji', type: 'text' },
    { key: 'message', label: 'Message', type: 'text' },
    { key: 'cta', label: 'CTA Label', type: 'text' },
    { key: 'url', label: 'CTA URL', type: 'text' },
    { key: 'tier', label: 'Tier', type: 'select', options: ['bronze','silver','gold'] },
    { key: 'active', label: 'Active', type: 'checkbox' },
    { key: 'status', label: 'Status', type: 'select', options: ['draft','published','archived'] },
  ],
  cms_world_ads: [
    { key: 'id', label: 'Ad ID', type: 'text', required: true, placeholder: 'e.g. indomie-oct-2026' },
    { key: 'title', label: 'Headline', type: 'text', required: true, placeholder: 'Shown big on the billboard' },
    { key: 'subtitle', label: 'Second line', type: 'text', placeholder: 'e.g. Now in every Lagos market' },
    { key: 'image', label: 'Logo or artwork', type: 'image', full: true, placeholder: 'Logo (square) or full artwork (2:1, e.g. 2048×1024)' },
    { key: 'full_artwork', label: 'Artwork fills the whole board (no text drawn)', type: 'checkbox' },
    { key: 'color', label: 'Board colour', type: 'color' },
    { key: 'cta', label: 'Call to action', type: 'text', placeholder: 'Tap to visit' },
    { key: 'link', label: 'Link (route or https URL)', type: 'text', placeholder: '/pass/my-event or https://…' },
    { key: 'business_id', label: 'Wanda business ID (opens the listing in-game)', type: 'text', placeholder: 'business_listings id: optional' },
    { key: 'placement', label: 'Placement', type: 'select', options: ['rotation', 'fixed', 'storefront'] },
    { key: 'location', label: 'Location (fixed billboard or storefront sign), tap the map', type: 'location', full: true },
    { key: 'heading', label: 'Faces (degrees, 0 = north; empty = nearest road)', type: 'number', step: '1', min: 0, max: 359 },
    { key: 'weight', label: 'Rotation weight (1–10)', type: 'number', min: 1, max: 10 },
    { key: 'starts_at', label: 'Starts', type: 'date' },
    { key: 'ends_at', label: 'Ends', type: 'date' },
    { key: 'active', label: 'Active', type: 'checkbox' },
    { key: 'status', label: 'Status', type: 'select', options: ['draft','published','archived'] },
  ],
  cms_discovery: [
    { key: 'id', label: 'POI ID', type: 'text', required: true },
    { key: 'name', label: 'Name', type: 'text', required: true },
    { key: 'category', label: 'Category', type: 'select', options: ['food','nightlife','bars','beaches','parks','cinema','art','fitness','shopping','hotels','coworking','sports','kids','transport','wifi','handymen','services'] },
    { key: 'lat', label: 'Latitude', type: 'number', step: '0.000001' },
    { key: 'lng', label: 'Longitude', type: 'number', step: '0.000001' },
    { key: 'area', label: 'Area', type: 'text' },
    { key: 'rating', label: 'Rating', type: 'number', step: '0.1', min: 0, max: 5 },
    { key: 'description', label: 'Description', type: 'textarea', full: true },
    { key: 'cta', label: 'CTA Label', type: 'text' },
    { key: 'map_url', label: 'Map URL', type: 'text', full: true },
    { key: 'sponsored', label: 'Sponsored', type: 'checkbox' },
    { key: 'status', label: 'Status', type: 'select', options: ['draft','published','archived'] },
  ],
  cms_questions: [
    { key: 'id', label: 'Question ID', type: 'text', required: true, placeholder: 'e.g. lga-21' },
    { key: 'category', label: 'Category', type: 'select', options: ['lgas','landmarks','markets','transport','education','islands','culture','industry','tourism','nature','health','history'] },
    { key: 'category_label', label: 'Category Label', type: 'text' },
    { key: 'difficulty', label: 'Difficulty', type: 'select', options: ['beginner','intermediate','expert'] },
    { key: 'region', label: 'Region', type: 'select', options: ['lagos','abuja'] },
    { key: 'question', label: 'Question', type: 'textarea', required: true, full: true },
    { key: 'options', label: 'Answer Options (JSON array)', type: 'textarea', full: true, placeholder: '["Option A","Option B","Option C","Option D"]' },
    { key: 'correct_answer', label: 'Correct Answer', type: 'text', full: true, placeholder: 'The exact correct answer text' },
    { key: 'hint', label: 'Hint', type: 'text', full: true },
    { key: 'answer_lat', label: 'Answer Lat', type: 'number', step: '0.000001' },
    { key: 'answer_lng', label: 'Answer Lng', type: 'number', step: '0.000001' },
    { key: 'answer_name', label: 'Answer Name', type: 'text' },
    { key: 'answer_description', label: 'Answer Desc', type: 'textarea', full: true },
    { key: 'fun_fact', label: 'Fun Fact', type: 'textarea', full: true },
    { key: 'image', label: 'Question Image', type: 'image', full: true },
    { key: 'status', label: 'Status', type: 'select', options: ['draft','published','archived'] },
  ],
  cms_postcards: [
    { key: 'postcard_id', label: 'Postcard ID', type: 'text', required: true, placeholder: 'e.g. pc-001' },
    { key: 'pack', label: 'Pack', type: 'select', options: ['lagos','abuja','nigeria','africa','world'] },
    { key: 'image', label: 'Postcard Image', type: 'image', full: true, placeholder: 'Upload or paste image URL' },
    { key: 'question', label: 'Question', type: 'textarea', required: true, full: true, placeholder: 'Which famous Nigerian landmark is this?' },
    { key: 'options', label: 'Options (JSON array)', type: 'textarea', required: true, full: true, placeholder: '["Option A","Option B","Option C","Option D"]' },
    { key: 'correct_index', label: 'Correct Answer Index (0-3)', type: 'number', required: true, min: 0, max: 3 },
    { key: 'fact', label: 'Fun Fact', type: 'textarea', full: true, placeholder: 'An interesting fact shown after answering' },
    { key: 'category', label: 'Category', type: 'select', options: ['visual','cultural','hyperlocal','landmarks','nature','architecture','food','festivals'] },
    { key: 'difficulty', label: 'Difficulty (1-5)', type: 'number', min: 1, max: 5 },
    { key: 'sort_order', label: 'Sort Order', type: 'number' },
  ],
  cms_trivia_packs: [
    { key: 'pack_id', label: 'Pack ID', type: 'text', required: true, placeholder: 'e.g. lagos, nigeria, africa' },
    { key: 'label', label: 'Pack Label', type: 'text', placeholder: 'e.g. Lagos Knowledge' },
    { key: 'description', label: 'Pack Description', type: 'text', full: true },
    { key: 'color', label: 'Pack Color', type: 'color' },
    { key: 'question', label: 'Question', type: 'textarea', required: true, full: true },
    { key: 'options', label: 'Options (JSON array)', type: 'textarea', required: true, full: true, placeholder: '["Option A","Option B","Option C","Option D"]' },
    { key: 'answer_index', label: 'Correct Answer Index (0-3)', type: 'number', required: true, min: 0, max: 3 },
    { key: 'fact', label: 'Fun Fact', type: 'textarea', full: true },
    { key: 'difficulty', label: 'Difficulty (1-5)', type: 'number', min: 1, max: 5 },
    { key: 'sort_order', label: 'Sort Order', type: 'number' },
  ],
  cms_game_cards: [
    { key: 'game_id', label: 'Game ID', type: 'text', required: true, placeholder: 'e.g. quiz, trivia, postcards' },
    { key: 'name', label: 'Display Name', type: 'text', required: true, placeholder: 'e.g. GeoQuiz' },
    { key: 'tagline', label: 'Tagline', type: 'text', required: true, full: true, placeholder: 'Short description shown on card' },
    { key: 'image', label: 'Card Image', type: 'image', full: true, placeholder: 'Upload or paste card image URL' },
    { key: 'color', label: 'Theme Color', type: 'color' },
    { key: 'difficulty', label: 'Difficulty Label', type: 'select', options: ['easy','medium','hard'] },
    { key: 'status', label: 'Status', type: 'select', options: ['live','coming_soon','hidden'], required: true },
    { key: 'sort_order', label: 'Sort Order', type: 'number' },
  ],
  cms_pinpoint: [
    { key: 'place_id', label: 'Place ID', type: 'text', required: true, placeholder: 'e.g. pp-001' },
    { key: 'name', label: 'Place Name', type: 'text', required: true, placeholder: 'e.g. Olumo Rock' },
    { key: 'description', label: 'Description', type: 'textarea', full: true },
    { key: 'lat', label: 'Latitude', type: 'number', required: true, step: '0.000001' },
    { key: 'lng', label: 'Longitude', type: 'number', required: true, step: '0.000001' },
    { key: 'image', label: 'Place Image', type: 'image', full: true },
    { key: 'hint', label: 'Hint', type: 'text', full: true, placeholder: 'A clue for the player' },
    { key: 'difficulty', label: 'Difficulty (1-5)', type: 'number', min: 1, max: 5 },
    { key: 'region', label: 'Region', type: 'select', options: ['lagos','abuja','southwest','southeast','northcentral','northwest','northeast','southsouth'] },
    { key: 'sort_order', label: 'Sort Order', type: 'number' },
  ],
}

const TABLE_COLS = {
  cms_listings: ['name','category','area','rating','is_featured','sort_order','status'],
  cms_sponsors: ['brand','tier','active','status'],
  cms_world_ads: ['image','title','placement','weight','impressions','taps','active','status'],
  cms_discovery: ['name','category','area','rating','sponsored','status'],
  cms_questions: ['question','category','difficulty','region','status'],
  cms_postcards: ['question','category','correct_index','pack','difficulty','sort_order'],
  cms_trivia_packs: ['pack_id','question','answer_index','difficulty','sort_order'],
  cms_game_cards: ['game_id','name','tagline','image','color','difficulty','status','sort_order'],
  cms_pinpoint: ['place_id','name','lat','lng','difficulty','region','sort_order'],
}

function Toast({ msg, type, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 3000); return () => clearTimeout(t) }, [onClose])
  return <div className={`admin-toast admin-toast-${type}`}>{type === 'success' ? <CheckmarkCircleRegular style={{ verticalAlign: 'middle' }} /> : <DismissCircleRegular style={{ verticalAlign: 'middle' }} />} {msg}</div>
}

function CrudSection({ table, profile }) {
  const userRole = profile?.role || 'user'
  const canCreate = userRole === 'admin' || userRole === 'editor'
  const canDelete = userRole === 'admin'
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [show, setShow] = useState('all') // listings: all | published | draft | nophoto | imported
  const [modal, setModal] = useState(null) // null | 'create' | row object
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [uploading, setUploading] = useState(false)

  const fields = FIELD_DEFS[table] || []
  const cols = TABLE_COLS[table] || []

  const load = useCallback(async () => {
    try { 
      setRows(await adminFetch(table)) 
    } catch (e) { 
      console.error(e)
      if (e.message?.includes('relation') || e.code === '42P01') {
        setToast({ msg: `Table ${table} does not exist. Run migration-cms.sql`, type: 'error' })
      }
    }
    setLoading(false)
  }, [table])

  useEffect(() => { load() }, [load]) // eslint-disable-line react-hooks/set-state-in-effect -- state is set only after the request resolves

  function openCreate() {
    const defaults = {}
    fields.forEach(f => { defaults[f.key] = f.type === 'checkbox' ? false : '' })
    defaults.status = 'draft'
    setForm(defaults)
    setModal('create')
  }

  function openEdit(row) {
    const formData = { ...row }
    // Convert tags array to comma-separated string for editing
    if (Array.isArray(formData.tags)) {
      formData.tags = formData.tags.join(', ')
    }
    // For discovery: map 'images' column → 'photos' for the form UI
    if (table === 'cms_discovery' && !formData.photos && formData.images) {
      formData.photos = Array.isArray(formData.images) ? formData.images : []
    }
    setForm(formData)
    setModal(row)
  }

  async function handleSave() {
    setSaving(true)
    try {
      const record = { ...form }
      record.updated_at = new Date().toISOString()
      
      // Convert tags from comma-separated string to array
      if (typeof record.tags === 'string') {
        record.tags = record.tags.split(',').map(t => t.trim()).filter(Boolean)
      }
      // Ensure photos is always an array
      if (record.photos && !Array.isArray(record.photos)) {
        record.photos = [record.photos]
      }
      // Convert price fields to numbers
      if (record.price_min) record.price_min = parseInt(record.price_min, 10) || null
      if (record.price_max) record.price_max = parseInt(record.price_max, 10) || null

      // For discovery: sync photos → images column too
      if (table === 'cms_discovery' && record.photos) {
        record.images = record.photos
      }

      // ONLY send fields that exist in the FIELD_DEFS schema for this table.
      // This prevents "column not found" errors on tables with different schemas.
      const knownKeys = new Set((FIELD_DEFS[table] || []).map(f => f.key))
      // a map picker edits lat/lng
      if (knownKeys.delete('location')) { knownKeys.add('lat'); knownKeys.add('lng') }
      for (const k of ['weight', 'heading']) if (k in record) record[k] = record[k] === '' || record[k] == null ? null : Number(record[k])
      for (const k of ['starts_at', 'ends_at', 'business_id']) if (record[k] === '') record[k] = null
      if (table === 'cms_world_ads') { record.weight = record.weight || 1; record.placement = record.placement || 'rotation' }
      // Always include id and updated_at
      knownKeys.add('id')
      knownKeys.add('updated_at')
      // Include photos/images/tags/created_by/updated_by ONLY if this table's
      // form definition actually has those fields or it's a content table
      const hasPhotos = (FIELD_DEFS[table] || []).some(f => f.key === 'photos' || f.key === 'images')
      if (hasPhotos || table === 'cms_listings' || table === 'cms_discovery') {
        ;['photos','images','tags','created_by','updated_by','created_at'].forEach(k => knownKeys.add(k))
      }
      const cleanRecord = {}
      for (const [k, v] of Object.entries(record)) {
        if (knownKeys.has(k)) cleanRecord[k] = v
      }

      await adminUpsert(table, cleanRecord)
      setToast({ msg: 'Saved successfully', type: 'success' })
      setModal(null)
      load()
    } catch (e) {
      console.error('CMS save error:', e)
      const msg = e.message || 'Unknown error'
      if (msg.includes('row-level security') || e.code === '42501') {
        setToast({ msg: 'Permission denied. Check RLS policies for ' + table, type: 'error' })
      } else if (msg.includes('relation') || e.code === '42P01') {
        setToast({ msg: `Table "${table}" does not exist. Run the migration SQL.`, type: 'error' })
      } else if (msg.includes('schema cache') || msg.includes('column')) {
        setToast({ msg: `Column error: ${msg}`, type: 'error' })
      } else {
        setToast({ msg: msg, type: 'error' })
      }
    }
    setSaving(false)
  }

  async function handleDelete(id) {
    try {
      await adminDelete(table, id)
      setToast({ msg: 'Deleted', type: 'success' })
      setConfirm(null)
      load()
    } catch (e) {
      if (e.message?.includes('row-level security') || e.code === '42501' || e.message?.includes('relation') || e.code === '42P01') {
        setToast({ msg: 'Database not ready: Please run migration-cms.sql in Supabase.', type: 'error' })
      } else {
        setToast({ msg: e.message, type: 'error' })
      }
    }
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const url = await uploadFile(file)
      // Add to photos array
      const existing = Array.isArray(form.photos) ? form.photos : []
      setForm(f => ({ ...f, photos: [...existing, url] }))
      setToast({ msg: 'Image uploaded', type: 'success' })
    } catch (err) {
      setToast({ msg: 'Upload failed: ' + err.message, type: 'error' })
    }
    setUploading(false)
  }

  function removePhoto(idx) {
    const photos = Array.isArray(form.photos) ? [...form.photos] : []
    photos.splice(idx, 1)
    setForm(f => ({ ...f, photos }))
  }

  function addPhotoUrl(url) {
    if (!url.trim()) return
    const existing = Array.isArray(form.photos) ? form.photos : []
    setForm(f => ({ ...f, photos: [...existing, url.trim()] }))
  }

  const hasPhoto = (r) => (Array.isArray(r.photos) ? r.photos.length > 0 : !!r.photos && r.photos !== '[]' && r.photos !== '{}')
  const SHOW = {
    published: (r) => r.status === 'published',
    draft: (r) => r.status === 'draft',
    nophoto: (r) => !hasPhoto(r),
    imported: (r) => String(r.id).startsWith('osm-'),
  }
  const filtered = rows.filter(r =>
    (show === 'all' || !SHOW[show] || SHOW[show](r)) &&
    (!search || Object.values(r).some(v => String(v).toLowerCase().includes(search.toLowerCase())))
  )

  return (
    <>
      <div className="admin-toolbar">
        <input className="admin-search" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} />
        {table === 'cms_listings' && (
          <select className="admin-search admin-show" value={show} onChange={e => setShow(e.target.value)} aria-label="Show">
            <option value="all">All ({rows.length})</option>
            {[['published', 'Published'], ['draft', 'Drafts'], ['nophoto', 'No photo yet'], ['imported', 'Imported from map']].map(([k, label]) => (
              <option key={k} value={k}>{label} ({rows.filter(SHOW[k]).length})</option>
            ))}
          </select>
        )}
        {canCreate && <button className="admin-btn admin-btn-primary" onClick={openCreate}>+ Add New</button>}
      </div>

      <div className="admin-table-wrap">
        {loading ? (
          <div className="admin-empty"><p>Loading...</p></div>
        ) : filtered.length === 0 ? (
          <div className="admin-empty">
            <div className="admin-empty-icon"><MailInboxRegular fontSize={48} /></div>
            <p>No records found. Click "Add New" to create one.</p>
          </div>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                {cols.map(c => <th key={c}>{c.replace(/_/g, ' ')}</th>)}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(row => (
                <tr key={row.id}>
                  {cols.map(c => (
                    <td key={c}>
                      {c === 'status' ? (
                        <span className={`admin-badge admin-badge-${row[c]}`}>{row[c]}</span>
                      ) : c === 'tier' ? (
                        <span className={`admin-badge admin-badge-${row[c]}`}>{row[c]}</span>
                      ) : c === 'image' && row[c] ? (
                        <img src={row[c]} alt="" style={{ width: 48, height: 32, objectFit: 'cover', borderRadius: 4, border: '1px solid var(--border)' }} onError={e => { e.target.style.display = 'none' }} />
                      ) : c === 'color' && row[c] ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ width: 18, height: 18, borderRadius: 4, background: row[c], border: '1px solid var(--border)', display: 'inline-block' }} />
                          <span style={{ fontSize: '0.75rem', opacity: 0.7 }}>{row[c]}</span>
                        </span>
                      ) : typeof row[c] === 'boolean' ? (
                        row[c] ? <CheckmarkCircleRegular style={{ color: 'var(--green)' }} /> : '-'
                      ) : (
                        String(row[c] || '-').slice(0, 60)
                      )}
                    </td>
                  ))}
                  <td>
                    <button className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => openEdit(row)}>Edit</button>{' '}
                    {canDelete && <button className="admin-btn admin-btn-danger admin-btn-sm" onClick={() => setConfirm(row.id)}>Delete</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="admin-pagination">{filtered.length} records</div>
      </div>

      {/* Create/Edit Modal */}
      {modal && (
        <div className="admin-modal-overlay" onClick={() => setModal(null)}>
          <div className="admin-modal" onClick={e => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h2>{modal === 'create' ? 'Create New' : `Edit: ${form.name || form.id}`}</h2>
              <button className="admin-modal-close" aria-label="Close" onClick={() => setModal(null)}><DismissRegular /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-form-grid">
                {fields.map(f => (
                  <div key={f.key} className={`admin-field ${f.full ? 'full-width' : ''}`}>
                    <label>{f.label}</label>
                    {f.type === 'textarea' ? (
                      <textarea
                        value={form[f.key] || ''}
                        onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                        placeholder={f.placeholder}
                      />
                    ) : f.type === 'select' ? (
                      <select value={form[f.key] || ''} onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}>
                        <option value="">Select...</option>
                        {/* a value that isn't in the list (an older or newer category) stays selected, so saving never blanks it */}
                        {form[f.key] && !f.options.includes(form[f.key]) && <option value={form[f.key]}>{form[f.key]}</option>}
                        {f.options.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : f.type === 'checkbox' ? (
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                        <input type="checkbox" checked={!!form[f.key]} onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.checked }))} />
                        {form[f.key] ? 'Yes' : 'No'}
                      </label>
                    ) : f.type === 'location' ? (
                      <LocationPicker value={{ lat: form.lat, lng: form.lng }} onChange={({ lat, lng }) => setForm(prev => ({ ...prev, lat, lng }))} hint="Tap the map to place it in Wanda World." />
                    ) : f.type === 'color' ? (
                      <input type="color" value={form[f.key] || '#0ea5e9'} onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))} />
                    ) : f.type === 'image' ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {form[f.key] && (
                          <div style={{ position: 'relative', width: 160, height: 100, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border)', background: '#F1F3F5' }}>
                            <img src={form[f.key]} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => { e.target.style.display = 'none' }} />
 <button type="button" onClick={() => setForm(prev => ({ ...prev, [f.key]: '' }))} style={{ position: 'absolute', top: 4, right: 4, background: 'rgba(239,68,68,0.9)', color: '#fff', border: 'none', borderRadius: '50%', width: 20, height: 20, cursor: 'pointer', fontSize: 11, lineHeight: 1, display: 'grid', placeItems: 'center' }} aria-label="Remove image"><DismissRegular /></button>
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <label style={{ padding: '0.4rem 0.8rem', background: 'rgba(14,165,233,0.15)', color: '#0369a1', border: '1px dashed #0ea5e9', borderRadius: '0.5rem', cursor: 'pointer', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
 Upload
                            <input type="file" accept="image/*" style={{ display: 'none' }} onChange={async (ev) => {
                              const file = ev.target.files?.[0]
                              if (!file) return
                              setUploading(true)
                              try {
                                const url = await uploadFile(file)
                                setForm(prev => ({ ...prev, [f.key]: url }))
                                setToast({ msg: 'Image uploaded', type: 'success' })
                              } catch (err) {
                                setToast({ msg: 'Upload failed: ' + err.message, type: 'error' })
                              }
                              setUploading(false)
                            }} />
                          </label>
                          {uploading && <span style={{ color: '#64748b', fontSize: '0.75rem' }}>Uploading...</span>}
                          <input
                            type="text"
                            value={form[f.key] || ''}
                            onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                            placeholder={f.placeholder || 'Or paste image URL...'}
                            style={{ flex: 1, minWidth: 180 }}
                          />
                        </div>
                      </div>
                    ) : (
                      <input
                        type={f.type}
                        value={form[f.key] ?? ''}
                        onChange={e => setForm(prev => ({ ...prev, [f.key]: f.type === 'number' ? e.target.value : e.target.value }))}
                        placeholder={f.placeholder}
                        required={f.required}
                        step={f.step}
                        min={f.min}
                        max={f.max}
                        readOnly={f.key === 'id' && modal !== 'create'}
                      />
                    )}
                  </div>
                ))}
                {/* Multi-image gallery for listings */}
                {(table === 'cms_listings' || table === 'cms_discovery') && (
                  <div className="admin-field full-width">
                    <label>Photos ({(Array.isArray(form.photos) ? form.photos : []).length} / 8)</label>
                    
                    {/* Existing photos grid */}
                    {Array.isArray(form.photos) && form.photos.length > 0 && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '0.5rem', marginBottom: '0.75rem' }}>
                        {form.photos.map((url, i) => (
                          <div key={i} style={{ position: 'relative', borderRadius: '0.5rem', overflow: 'hidden', aspectRatio: '4/3', background: '#F1F3F5' }}>
                            <img src={url} alt={`Photo ${i + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              onError={e => { e.target.style.display = 'none' }} />
                            <button
                              type="button"
                              onClick={() => removePhoto(i)}
                              style={{ position: 'absolute', top: '4px', right: '4px', background: 'rgba(239,68,68,0.9)', color: '#fff', border: 'none', borderRadius: '50%', width: '22px', height: '22px', cursor: 'pointer', fontSize: '12px', lineHeight: 1, display: 'grid', placeItems: 'center' }}
                            aria-label="Remove photo"><DismissRegular /></button>
                            {i === 0 && <span style={{ position: 'absolute', bottom: '4px', left: '4px', background: 'rgba(0,0,0,0.7)', color: '#fff', fontSize: '0.6rem', padding: '0.1rem 0.4rem', borderRadius: '0.25rem' }}>Cover</span>}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Upload button */}
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <label style={{ padding: '0.5rem 1rem', background: 'rgba(14,165,233,0.15)', color: '#0369a1', border: '1px dashed #0ea5e9', borderRadius: '0.5rem', cursor: 'pointer', fontSize: '0.85rem' }}>
 Upload Image
                        <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
                      </label>
                      {uploading && <span style={{ color: '#64748b', fontSize: '0.8rem' }}>Uploading...</span>}
                      
                      {/* Manual URL input */}
                      <input
                        type="text"
                        placeholder="Or paste image URL..."
                        style={{ flex: 1, minWidth: '200px' }}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addPhotoUrl(e.target.value); e.target.value = '' } }}
                      />
                    </div>
                    <p style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.4rem' }}>First image is the cover photo. Upload up to 8 images. Press Enter to add a URL.</p>
                  </div>
                )}
              </div>
            </div>
            <div className="admin-modal-footer">
              <button className="admin-btn admin-btn-ghost" onClick={() => setModal(null)}>Cancel</button>
              <button className="admin-btn admin-btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {confirm && (
        <div className="admin-modal-overlay" onClick={() => setConfirm(null)}>
          <div className="admin-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div className="admin-modal-header">
              <h2>Confirm Delete</h2>
              <button className="admin-modal-close" aria-label="Close" onClick={() => setConfirm(null)}><DismissRegular /></button>
            </div>
            <div className="admin-modal-body">
              <p className="admin-confirm-msg">Are you sure you want to delete this record?</p>
              <p className="admin-confirm-warn">This action cannot be undone.</p>
            </div>
            <div className="admin-modal-footer">
              <button className="admin-btn admin-btn-ghost" onClick={() => setConfirm(null)}>Cancel</button>
              <button className="admin-btn admin-btn-danger" onClick={() => handleDelete(confirm)}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  )
}

function Overview() {
  const [stats, setStats] = useState({})
  const [userCount, setUserCount] = useState(0)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    async function load() {
      const tables = ['cms_listings','cms_postcards','cms_sponsors','cms_questions','cms_trivia_packs']
      const s = {}
      for (const t of tables) {
        try { s[t] = (await adminFetch(t)).length } catch { s[t] = 0 }
      }
      setStats(s)
      // User count
      try {
        const { count } = await supabase.from('profiles').select('id', { count: 'exact', head: true })
        setUserCount(count || 0)
      } catch { setUserCount(0) }
    }
    load()
  }, [])

  const totalContent = (stats.cms_listings || 0) + (stats.cms_postcards || 0) + (stats.cms_sponsors || 0) + (stats.cms_questions || 0) + (stats.cms_trivia_packs || 0)

  return (
    <>
      {/* Content Stats */}
      <div className="admin-stats">
        <div className="admin-stat-card"><div className="stat-icon"><LocationRegular /></div><div className="stat-value">{stats.cms_listings || 0}</div><div className="stat-label">Listings</div></div>
        <div className="admin-stat-card"><div className="stat-icon"><ImageRegular /></div><div className="stat-value">{stats.cms_postcards || 0}</div><div className="stat-label">PostCards</div></div>
        <div className="admin-stat-card"><div className="stat-icon"><DiamondRegular /></div><div className="stat-value">{stats.cms_sponsors || 0}</div><div className="stat-label">Sponsors</div></div>
        <div className="admin-stat-card"><div className="stat-icon"><QuestionRegular /></div><div className="stat-value">{stats.cms_questions || 0}</div><div className="stat-label">Questions</div></div>
        <div className="admin-stat-card"><div className="stat-icon"><BookQuestionMarkRegular /></div><div className="stat-value">{stats.cms_trivia_packs || 0}</div><div className="stat-label">Trivia packs</div></div>
        <div className="admin-stat-card"><div className="stat-icon"><PeopleRegular /></div><div className="stat-value">{userCount}</div><div className="stat-label">Users</div></div>
      </div>

      <div className="admin-table-wrap" style={{ padding: '2rem' }}>
        <div>
          <h3 style={{ color: '#0F1419', marginBottom: '0.75rem' }}>Welcome to Wanda CMS</h3>
          <p style={{ color: '#64748b', marginBottom: '1rem' }}>
            You have <strong style={{ color: '#0F1419' }}>{totalContent}</strong> content items in your database.
            Use the sidebar to manage listings, deals, sponsors, discovery POIs, quiz questions, and users.
          </p>
          <p style={{ fontSize: '0.75rem', color: '#64748b' }}>
            All changes go live immediately when status is "published". Set to "draft" to hide content.
          </p>
        </div>
      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  )
}

const SETTINGS_DEFAULTS = {
  site_name: 'Wanda',
  site_tagline: 'Experience Nigeria',
  contact_email: '',
  features: '{"deals":true,"discovery":true,"community":true,"explore":true}',
  hero_slides: JSON.stringify([
 { title: 'Explore Places', subtitle: 'Attractions, restaurants, hotels & hidden gems', cta: 'Explore Now', link: '/explore', img: '/images/sites/nike-art_image_1.jpg', emoji: '' },
 { title: 'Events & Experiences', subtitle: 'Tours, concerts, cultural experiences near you', cta: 'Browse Events', link: '/explore?category=experience', img: '/images/sites/freedom-park_image_1.jpg', emoji: '' },
 { title: 'Join Wanda App', subtitle: 'Save places, earn points & compete, for free', cta: 'Join Free', link: '/auth', img: '/images/sites/lekki-conservation_image_1.jpg', emoji: '' },
 { title: 'List Your Business', subtitle: 'Get discovered by thousands of users', cta: 'Get Started', link: '/list-your-business', img: '/images/sites/balogun-market_image_1.jpg', emoji: '' },
 { title: 'Play & Win', subtitle: 'Quizzes, trivia games & daily rewards', cta: 'Play Now', link: '/play', img: '/images/sites/new-afrika-shrine_image_1.jpg', emoji: '' },
 { title: 'Find a Service', subtitle: 'Artisans, plumbers, electricians & more', cta: 'Find Now', link: '/handymen', img: '/images/sites/craft-gourmet_image_1.jpg', emoji: '' },
  ], null, 2),
}

const SETTINGS_DESCRIPTIONS = {
  site_name: 'The display name of your platform shown in headers and metadata.',
  site_tagline: 'A short tagline or subtitle shown alongside the site name.',
  contact_email: 'Primary contact email for admin notifications and support.',
  features: 'JSON object toggling platform features on/off (deals, discovery, community, explore).',
  hero_slides: 'JSON array of homepage hero carousel cards. Each card: { title, subtitle, cta, link, img, emoji }. "link" is where the card navigates (internal path like /explore or external URL). "img" is the background image. "emoji" is optional decorative icon.',
}

function SettingsSection({ session }) {
  const [configs, setConfigs] = useState({})
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    async function load() {
      try {
        const { adminFetch: af } = await import('../../lib/cms.js')
        const rows = await af('cms_config')
        const c = {}
        rows.forEach(r => { c[r.key] = typeof r.value === 'string' ? r.value : JSON.stringify(r.value) })
        // Apply defaults for any missing keys
        for (const [key, val] of Object.entries(SETTINGS_DEFAULTS)) {
          if (!(key in c)) c[key] = val
        }
        setConfigs(c)
      } catch {
        // If table doesn't exist yet, use all defaults
        setConfigs({ ...SETTINGS_DEFAULTS })
      }
    }
    load()
  }, [])

  async function save() {
    setSaving(true)
    try {
      const { adminUpdateConfig } = await import('../../lib/cms.js')
      for (const [key, value] of Object.entries(configs)) {
        let parsed
        try { parsed = JSON.parse(value) } catch { parsed = value }
        await adminUpdateConfig(key, parsed, session.user.id)
      }
      setToast({ msg: 'Settings saved', type: 'success' })
    } catch (e) {
      setToast({ msg: e.message, type: 'error' })
    }
    setSaving(false)
  }

  return (
    <>
      <div className="admin-table-wrap" style={{ padding: '1.5rem' }}>
        <div style={{ marginBottom: '1.5rem', padding: '1rem', background: 'rgba(14,165,233,0.06)', borderRadius: '0.75rem', border: '1px solid rgba(14,165,233,0.15)' }}>
 <h3 style={{ color: '#0F1419', fontSize: '0.95rem', marginBottom: '0.5rem' }}> Platform Settings</h3>
          <p style={{ color: '#64748b', fontSize: '0.8rem', margin: 0, lineHeight: 1.6 }}>
            Configure core platform settings below. Changes are saved directly to the database
            and take effect immediately. Use the <strong style={{ color: '#0F1419' }}>features</strong> field
            to enable or disable major sections of the app.
          </p>
        </div>
        <div className="admin-form-grid">
          {Object.entries(configs).map(([key, val]) => (
            <div key={key} className="admin-field">
              <label>{key.replace(/_/g, ' ')}</label>
              <input
                type="text"
                value={val}
                onChange={e => setConfigs(prev => ({ ...prev, [key]: e.target.value }))}
              />
              {SETTINGS_DESCRIPTIONS[key] && (
                <p style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.3rem' }}>{SETTINGS_DESCRIPTIONS[key]}</p>
              )}
            </div>
          ))}
        </div>
        <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end' }}>
          <button className="admin-btn admin-btn-primary" onClick={save} disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  )
}

// ─── HERO PAGE SECTION (visual carousel editor) ─────────────
const HERO_DEFAULT_SLIDES = [
 { title: 'Explore Places', subtitle: 'Attractions, restaurants, hotels & hidden gems', cta: 'Explore Now', link: '/explore', img: '/images/sites/nike-art_image_1.jpg', emoji: '' },
 { title: 'Events & Experiences', subtitle: 'Tours, concerts, cultural experiences near you', cta: 'Browse Events', link: '/explore?category=experience', img: '/images/sites/freedom-park_image_1.jpg', emoji: '' },
 { title: 'Join Wanda App', subtitle: 'Save places, earn points & compete, for free', cta: 'Join Free', link: '/auth', img: '/images/sites/lekki-conservation_image_1.jpg', emoji: '' },
 { title: 'List Your Business', subtitle: 'Get discovered by thousands of users', cta: 'Get Started', link: '/list-your-business', img: '/images/sites/balogun-market_image_1.jpg', emoji: '' },
 { title: 'Play & Win', subtitle: 'Quizzes, trivia games & daily rewards', cta: 'Play Now', link: '/play', img: '/images/sites/new-afrika-shrine_image_1.jpg', emoji: '' },
 { title: 'Find a Service', subtitle: 'Artisans, plumbers, electricians & more', cta: 'Find Now', link: '/handymen', img: '/images/sites/craft-gourmet_image_1.jpg', emoji: '' },
]

function HeroPageSection({ session }) {
  const [slides, setSlides] = useState([])
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ title: '', subtitle: '', cta: '', link: '', img: '', emoji: '' })
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    async function load() {
      try {
        const { adminFetch: af } = await import('../../lib/cms.js')
        const rows = await af('cms_config')
        const heroRow = rows.find(r => r.key === 'hero_slides')
        if (heroRow?.value && Array.isArray(heroRow.value)) {
          setSlides(heroRow.value)
        } else if (heroRow?.value && typeof heroRow.value === 'string') {
          try { setSlides(JSON.parse(heroRow.value)) } catch { setSlides(HERO_DEFAULT_SLIDES) }
        } else {
          setSlides(HERO_DEFAULT_SLIDES)
        }
      } catch {
        setSlides(HERO_DEFAULT_SLIDES)
      }
    }
    load()
  }, [])

  async function saveSlides(updated) {
    setSaving(true)
    try {
      const { adminUpdateConfig } = await import('../../lib/cms.js')
      await adminUpdateConfig('hero_slides', updated, session.user.id)
      setSlides(updated)
      setToast({ msg: 'Hero slides saved!', type: 'success' })
    } catch (e) {
      setToast({ msg: e.message || 'Failed to save', type: 'error' })
    }
    setSaving(false)
  }

  function openEdit(idx) { setForm({ ...slides[idx] }); setEditing(idx) }
 function openNew() { setForm({ title: '', subtitle: '', cta: 'Learn More', link: '/', img: '', emoji: '' }); setEditing('new') }
  function handleSave() {
    if (!form.title.trim()) return
    const updated = [...slides]
    if (editing === 'new') updated.push({ ...form })
    else updated[editing] = { ...form }
    setEditing(null)
    saveSlides(updated)
  }
  function handleDelete(idx) { saveSlides(slides.filter((_, i) => i !== idx)) }
  function moveSlide(idx, dir) {
    const updated = [...slides]
    const t = idx + dir
    if (t < 0 || t >= updated.length) return
    ;[updated[idx], updated[t]] = [updated[t], updated[idx]]
    saveSlides(updated)
  }

  const cs = { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '0.75rem', padding: '1rem', display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '0.75rem' }
  const is = { width: 80, height: 50, objectFit: 'cover', borderRadius: '0.5rem', background: 'rgba(255,255,255,0.06)', flexShrink: 0 }

  return (
    <>
      <div className="admin-table-wrap" style={{ padding: '1.5rem' }}>
        <div style={{ marginBottom: '1.5rem', padding: '1rem', background: 'rgba(200,150,62,0.08)', borderRadius: '0.75rem', border: '1px solid rgba(200,150,62,0.2)' }}>
 <h3 style={{ color: '#0F1419', fontSize: '0.95rem', marginBottom: '0.5rem' }}> Hero Carousel</h3>
          <p style={{ color: '#64748b', fontSize: '0.8rem', margin: 0, lineHeight: 1.6 }}>
            Manage the homepage hero carousel slides. Each slide has a title, subtitle, CTA button, link, background image, and emoji.
            Changes take effect immediately on the homepage.
          </p>
        </div>

        {slides.map((slide, i) => (
          <div key={i} style={cs}>
 {slide.img ? <img src={slide.img} alt="" style={is} /> : <div style={{ ...is, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem' }}>{slide.emoji || ''}</div>}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, color: '#0F1419', fontSize: '0.85rem' }}>{slide.emoji} {slide.title}</div>
              <div style={{ color: '#64748b', fontSize: '0.75rem', marginTop: '0.2rem' }}>{slide.subtitle}</div>
              <div style={{ color: '#64748b', fontSize: '0.7rem', marginTop: '0.2rem' }}>CTA: &quot;{slide.cta}&quot; → {slide.link}</div>
            </div>
            <div style={{ display: 'flex', gap: '0.3rem', flexShrink: 0 }}>
 <button onClick={() => moveSlide(i, -1)} disabled={i === 0} style={{ background: 'none', border: 'none', color: i === 0 ? '#334155' : '#94a3b8', cursor: 'pointer', fontSize: '1rem' }} title="Move up"></button>
 <button onClick={() => moveSlide(i, 1)} disabled={i === slides.length - 1} style={{ background: 'none', border: 'none', color: i === slides.length - 1 ? '#334155' : '#94a3b8', cursor: 'pointer', fontSize: '1rem' }} title="Move down"></button>
              <button onClick={() => openEdit(i)} style={{ background: 'rgba(14,165,233,0.1)', border: '1px solid rgba(14,165,233,0.3)', color: '#38bdf8', borderRadius: '0.4rem', padding: '0.3rem 0.6rem', cursor: 'pointer', fontSize: '0.7rem' }}>Edit</button>
              <button onClick={() => handleDelete(i)} style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#b91c1c', borderRadius: '0.4rem', padding: '0.3rem 0.6rem', cursor: 'pointer', fontSize: '0.7rem' }}>Delete</button>
            </div>
          </div>
        ))}

        <button onClick={openNew} className="admin-btn admin-btn-primary" style={{ marginTop: '1rem' }}>+ Add Slide</button>

        {editing !== null && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.7)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setEditing(null)}>
            <div style={{ background: '#F1F3F5', borderRadius: '1rem', padding: '1.5rem', width: '90%', maxWidth: 480, maxHeight: '80vh', overflow: 'auto' }} onClick={e => e.stopPropagation()}>
 <h3 style={{ color: '#0F1419', marginBottom: '1rem' }}>{editing === 'new' ? 'New Slide' : 'Edit Slide'}</h3>
              {['title', 'subtitle', 'cta', 'link', 'emoji'].map(field => (
                <div key={field} style={{ marginBottom: '0.75rem' }}>
                  <label style={{ display: 'block', color: '#64748b', fontSize: '0.75rem', marginBottom: '0.3rem', textTransform: 'capitalize' }}>{field === 'cta' ? 'CTA Button Text' : field}</label>
                  <input
                    type="text"
                    value={form[field] || ''}
                    onChange={e => setForm(prev => ({ ...prev, [field]: e.target.value }))}
                    style={{ width: '100%', padding: '0.5rem', background: 'rgba(15, 20, 25, 0.05)', border: '1px solid rgba(15, 20, 25, 0.10)', borderRadius: '0.5rem', color: '#0F1419', fontSize: '0.85rem', boxSizing: 'border-box' }}
                    placeholder={field === 'link' ? '/explore or https://...' : ''}
                  />
                </div>
              ))}
              {/* Image field with upload */}
              <div style={{ marginBottom: '0.75rem' }}>
                <label style={{ display: 'block', color: '#64748b', fontSize: '0.75rem', marginBottom: '0.3rem' }}>Image</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input
                    type="text"
                    value={form.img || ''}
                    onChange={e => setForm(prev => ({ ...prev, img: e.target.value }))}
                    style={{ flex: 1, padding: '0.5rem', background: 'rgba(15, 20, 25, 0.05)', border: '1px solid rgba(15, 20, 25, 0.10)', borderRadius: '0.5rem', color: '#0F1419', fontSize: '0.85rem', boxSizing: 'border-box' }}
                    placeholder="/images/sites/my-image.jpg or paste URL"
                  />
                  <label style={{ padding: '0.5rem 0.75rem', background: 'rgba(200,150,62,0.15)', border: '1px solid rgba(200,150,62,0.3)', borderRadius: '0.5rem', color: '#C8963E', cursor: 'pointer', fontSize: '0.8rem', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
 Upload
                    <input type="file" accept="image/*" hidden onChange={async e => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      try {
                        setSaving(true)
                        const { uploadFile: uf } = await import('../../lib/cms.js')
                        const url = await uf(file, 'hero')
                        if (url) setForm(prev => ({ ...prev, img: url }))
                      } catch (err) {
                        setToast({ msg: 'Upload failed: ' + (err.message || ''), type: 'error' })
                      }
                      setSaving(false)
                    }} />
                  </label>
                </div>
              </div>
              {form.img && <img src={form.img} alt="Preview" style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: '0.5rem', marginBottom: '0.75rem' }} />}
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                <button onClick={() => setEditing(null)} style={{ padding: '0.5rem 1rem', background: 'rgba(15, 20, 25, 0.05)', border: '1px solid rgba(15, 20, 25, 0.10)', borderRadius: '0.5rem', color: '#64748b', cursor: 'pointer' }}>Cancel</button>
                <button onClick={handleSave} disabled={saving} className="admin-btn admin-btn-primary">{saving ? 'Saving...' : editing === 'new' ? 'Add Slide' : 'Save Changes'}</button>
              </div>
            </div>
          </div>
        )}
      </div>
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  )
}

const ROLE_CONFIG = {
  admin:     { color: '#F5C518', bg: 'rgba(245,197,24,0.15)', border: '#F5C51866', icon: <ShieldCheckmarkRegular fontSize={12} />, label: 'Admin' },
  moderator: { color: '#60a5fa', bg: 'rgba(96,165,250,0.15)',  border: '#60a5fa44', icon: <CheckmarkCircleRegular fontSize={12} />, label: 'Moderator' },
  editor:    { color: '#2dd4bf', bg: 'rgba(45,212,191,0.15)',   border: '#2dd4bf44', icon: <EditRegular fontSize={12} />, label: 'Editor' },
  sales:     { color: '#c2410c', bg: 'rgba(194,65,12,0.12)',   border: '#c2410c44', icon: <BriefcaseRegular fontSize={12} />, label: 'Business developer' },
  user:      { color: '#64748b', bg: 'rgba(255,255,255,0.05)',  border: 'transparent', icon: <PersonRegular fontSize={12} />, label: 'User' },
}

const ROLE_OPTIONS = ['admin', 'moderator', 'editor', 'sales', 'user']

function UsersSection({ session, profile }) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState(null)
  const [search, setSearch] = useState('')
  const isReadOnly = profile?.role === 'moderator'
  const isSuperAdmin = profile?.role === 'admin'

  // Invitations state
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('editor')
  const [inviting, setInviting] = useState(false)
  const [invitations, setInvitations] = useState([])

  useEffect(() => {
    loadUsers()
    if (isSuperAdmin) {
      loadInvitations()
    }
  }, [isSuperAdmin])

  async function loadUsers() {
    setLoading(true)
    try {
      // full profiles (with emails) come through an admin-only function
      let result = await supabase.rpc('admin_profiles', { p_limit: 5000 })
      if (result.error && /PGRST202|42883|schema cache/i.test(`${result.error.code} ${result.error.message}`)) {
        // before the 14 October update every column was readable
        result = await supabase.from('profiles').select('*').order('updated_at', { ascending: false })
      }
      if (result.error) throw result.error
      setUsers(result.data || [])
    } catch (e) {
      console.error('Could not load users:', e)
      setToast({ msg: 'Could not load users. Run apply-all-fixes.sql in Supabase.', type: 'error' })
    }
    setLoading(false)
  }

  async function loadInvitations() {
    try {
      const { data, error } = await supabase.from('staff_invitations').select('*').order('created_at', { ascending: false })
      if (error) {
        // Table might not exist yet, silently ignore
        if (error.code === '42P01') return
        throw error
      }
      setInvitations(data || [])
    } catch (e) {
      console.warn('Could not load invitations:', e.message)
    }
  }

  async function changeRole(user, newRole) {
    if (user.id === session?.user?.id) return
    if (isReadOnly) return
    try {
      const { error } = await supabase.from('profiles').update({ role: newRole }).eq('id', user.id)
      if (error) throw error
      setToast({ msg: `${user.username || user.id} is now ${newRole}`, type: 'success' })
      loadUsers()
    } catch (e) {
      setToast({ msg: e.message, type: 'error' })
    }
  }

  async function handleInvite(e) {
    e.preventDefault()
    if (!inviteEmail) return
    setInviting(true)
    try {
      const { error } = await supabase.from('staff_invitations').upsert({
        email: inviteEmail.trim().toLowerCase(),
        role: inviteRole,
        invited_by: session?.user?.id
      })
      if (error) throw error
      setToast({ msg: `Successfully invited ${inviteEmail} as ${inviteRole}!`, type: 'success' })
      setInviteEmail('')
      loadInvitations()
      loadUsers() // Refresh user list in case they already signed up
    } catch (e) {
      setToast({ msg: 'Failed to invite: ' + e.message, type: 'error' })
    }
    setInviting(false)
  }

  async function handleRevokeInvite(email) {
    try {
      const { error } = await supabase.from('staff_invitations').delete().eq('email', email)
      if (error) throw error
      setToast({ msg: `Revoked invitation for ${email}`, type: 'success' })
      loadInvitations()
    } catch (e) {
      setToast({ msg: e.message, type: 'error' })
    }
  }

  const filtered = users.filter(u => {
    if (!search) return true
    const s = search.toLowerCase()
    return (u.username || '').toLowerCase().includes(s)
      || (u.full_name || '').toLowerCase().includes(s)
      || (u.id || '').toLowerCase().includes(s)
      || (u.email || '').toLowerCase().includes(s)
  })

  // Pending invites are those whose email is not yet associated with any registered user profile
  const registeredEmails = new Set(users.map(u => (u.email || '').toLowerCase()))
  const pendingInvites = invitations.filter(inv => !registeredEmails.has(inv.email.toLowerCase()))

  return (
    <>
      {/* Invite Staff Section, Only for Super Admins */}
      {isSuperAdmin && (
        <div className="admin-table-wrap" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
          <h3 style={{ color: '#0F1419', fontSize: '0.95rem', marginBottom: '0.25rem' }}>Invite Staff / Team Member</h3>
          <p style={{ color: '#64748b', fontSize: '0.78rem', marginBottom: '1rem' }}>
            Enter the email address of a team member and select their role. Once they sign up using this email, they will automatically be granted staff access.
          </p>
          <form onSubmit={handleInvite} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div className="admin-field" style={{ flex: 2, minWidth: '220px' }}>
              <label>Email Address</label>
              <input
                type="email"
                placeholder="staff@example.com"
                required
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
              />
            </div>
            <div className="admin-field" style={{ flex: 1, minWidth: '150px' }}>
              <label>Role</label>
              <select value={inviteRole} onChange={e => setInviteRole(e.target.value)}>
                <option value="editor">Editor</option>
                <option value="moderator">Moderator</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <button type="submit" className="admin-btn admin-btn-primary" disabled={inviting} style={{ height: '40px' }}>
              {inviting ? 'Inviting...' : 'Send Invite'}
            </button>
          </form>
        </div>
      )}

      {/* Role descriptions */}
      <div className="admin-table-wrap" style={{ padding: '1rem 1.25rem', marginBottom: '1.5rem' }}>
        <h3 style={{ color: '#0F1419', fontSize: '0.9rem', marginBottom: '0.75rem' }}>Role Permissions</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
          {ROLE_OPTIONS.map(role => {
            const rc = ROLE_CONFIG[role]
            const descriptions = {
              admin: 'Full access: manage all content, users, invitations, and settings',
              moderator: 'Can approve/reject submissions, edit existing content',
              editor: 'Can create and edit content, upload images',
              sales: 'Business developer: their own dashboard with tasks and earnings',
              user: 'Regular user, no admin access',
            }
            return (
              <div key={role} style={{ padding: '0.6rem 0.75rem', background: rc.bg, borderRadius: '0.5rem', border: `1px solid ${rc.border}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.3rem' }}>
                  <span style={{ color: rc.color }}>{rc.icon}</span>
                  <strong style={{ color: rc.color, fontSize: '0.8rem' }}>{rc.label}</strong>
                </div>
                <p style={{ color: '#64748b', fontSize: '0.7rem', margin: 0, lineHeight: 1.4 }}>{descriptions[role]}</p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Pending Invitations List */}
      {isSuperAdmin && pendingInvites.length > 0 && (
        <div className="admin-table-wrap" style={{ marginBottom: '1.5rem' }}>
          <div style={{ padding: '0.8rem 1.25rem', background: 'rgba(15, 20, 25, 0.05)', borderBottom: '1px solid rgba(15, 20, 25, 0.06)' }}>
            <h3 style={{ color: '#0F1419', fontSize: '0.88rem', margin: 0 }}>Pending Invitations ({pendingInvites.length})</h3>
          </div>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Email Address</th>
                <th>Assigned Role</th>
                <th>Invited On</th>
                <th style={{ width: '100px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pendingInvites.map(inv => {
                const rc = ROLE_CONFIG[inv.role] || ROLE_CONFIG.editor
                return (
                  <tr key={inv.email}>
                    <td>
                      <strong style={{ color: '#0F1419' }}>{inv.email}</strong>
                    </td>
                    <td>
                      <span style={{
                        padding: '0.2rem 0.5rem',
                        borderRadius: '0.5rem',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        background: rc.bg,
                        color: rc.color,
                        border: `1px solid ${rc.border}`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}>
                        {rc.icon} {rc.label}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      {new Date(inv.created_at).toLocaleDateString()}
                    </td>
                    <td>
                      <button
                        className="admin-btn admin-btn-danger admin-btn-sm"
                        onClick={() => handleRevokeInvite(inv.email)}
                        title="Cancel this invitation"
                      >
                        Cancel
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="admin-toolbar">
        <input
          type="text"
          placeholder="Search users..."
          className="admin-search"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <span style={{ color: '#64748b', fontSize: '0.85rem' }}>{users.length} total users</span>
      </div>

      <div className="admin-table-wrap">
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>Loading users...</div>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Avatar</th>
                <th>Username</th>
                <th>Email</th>
                <th>Role</th>
                <th>XP</th>
                <th>Level</th>
                <th>Streak</th>
                <th>Joined</th>
                {!isReadOnly && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={isReadOnly ? 8 : 9} style={{ textAlign: 'center', color: '#64748b' }}>No users found</td></tr>
              ) : filtered.map(u => {
                const rc = ROLE_CONFIG[u.role] || ROLE_CONFIG.user
                const isSelf = u.id === session?.user?.id
                return (
                  <tr key={u.id}>
 <td>{u.avatar_url && u.avatar_url.startsWith('http') ? <img src={img(u.avatar_url, 96)} alt="" style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', border: '1px solid rgba(15, 20, 25, 0.10)' }} onError={e => { e.target.style.display = 'none'; e.target.insertAdjacentText('afterend', '') }} /> : <span style={{ fontSize: '1.3rem' }}>{u.avatar_url || ''}</span>}</td>
                    <td>
                      <strong>{u.username || 'Unnamed'}</strong>
                      {u.full_name && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{u.full_name}</div>}
                    </td>
                    <td style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      {u.email || <span style={{ color: '#475569' }}>{u.id.slice(0, 8)}…</span>}
                    </td>
                    <td>
                      <span style={{
                        padding: '0.2rem 0.5rem',
                        borderRadius: '0.5rem',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        background: rc.bg,
                        color: rc.color,
                        border: `1px solid ${rc.border}`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}>
                        {rc.icon} {rc.label}
                      </span>
                    </td>
                    <td>{u.total_xp || 0}</td>
                    <td>{u.level || 1}</td>
                    <td>{u.streak_days || 0}</td>
                    <td style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      {u.created_at ? new Date(u.created_at).toLocaleDateString() : '-'}
                    </td>
                    {!isReadOnly && (
                      <td>
                        <select
                          value={u.role || 'user'}
                          onChange={e => changeRole(u, e.target.value)}
                          disabled={isSelf}
                          title={isSelf ? "Can't change your own role" : 'Change user role'}
                          style={{
                            background: 'rgba(15, 20, 25, 0.06)',
                            color: rc.color,
                            border: `1px solid ${rc.border}`,
                            borderRadius: '0.4rem',
                            padding: '0.3rem 0.5rem',
                            fontSize: '0.75rem',
                            cursor: isSelf ? 'not-allowed' : 'pointer',
                            opacity: isSelf ? 0.5 : 1,
                          }}
                        >
                          {ROLE_OPTIONS.map(r => (
                            <option key={r} value={r}>{ROLE_CONFIG[r].label}</option>
                          ))}
                        </select>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  )
}

function PricesSection() {
  const [toast, setToast] = useState(null)
  const onToast = useCallback((msg, type) => setToast({ msg, type }), [])
  return (
    <>
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      <Suspense fallback={null}><Prices onToast={onToast} /></Suspense>
    </>
  )
}

function ExperiencesSection() {
  const [toast, setToast] = useState(null)
  const onToast = useCallback((msg, type) => setToast({ msg, type }), [])
  return (
    <>
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      <Suspense fallback={null}><ExperienceReview onToast={onToast} /></Suspense>
    </>
  )
}

function BrandsSection() {
  const [toast, setToast] = useState(null)
  const onToast = useCallback((msg, type) => setToast({ msg, type }), [])
  return (
    <>
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      <Suspense fallback={null}><BrandReview onToast={onToast} /></Suspense>
    </>
  )
}

function ClaimsSection() {
  const [toast, setToast] = useState(null)
  const onToast = useCallback((msg, type) => setToast({ msg, type }), [])
  return (
    <>
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
      <Suspense fallback={null}><ClaimsReview onToast={onToast} /></Suspense>
    </>
  )
}

function SubmissionsSection({ session }) {
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [toast, setToast] = useState(null)
  const [actioning, setActioning] = useState(null)
  const [open, setOpen] = useState(null) // the listing being reviewed (its id)
  const [filter, setFilter] = useState('pending')

  const loadSubmissions = useCallback(async () => {
    try {
      if (!supabase) throw new Error('Supabase client not initialized')
      const { data, error } = await supabase
        .from('business_listings')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      setSubmissions(data || [])
    } catch (e) {
      setToast({ msg: 'Failed to load submissions: ' + e.message, type: 'error' })
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    loadSubmissions() // eslint-disable-line react-hooks/set-state-in-effect -- state is set only after the request resolves
  }, [loadSubmissions])

  async function handleApprove(sub) {
    setActioning(sub.id)
    try {
      if (!supabase) throw new Error('Supabase client not initialized')

      // For handyman listings: just approve in business_listings (they are browsed from there)
      if (sub.listing_type === 'handyman') {
        const { error: updateError } = await supabase
          .from('business_listings')
          .update({ status: 'approved' })
          .eq('id', sub.id)
        if (updateError) throw updateError
        clearCache()
        setToast({ msg: `Handyman "${sub.name}" approved!`, type: 'success' })
        // Notify the submitter
        if (sub.submitted_by) notifyListingApproved(sub.submitted_by, sub.name)
        // Broadcast to all users
        broadcastNotification({
          type: 'new_listing',
           title: 'New artisan on Wanda',
          body: `${sub.name} (${sub.trade || 'Handyman'}) in ${sub.area} is now available`,
 icon: '',
          link: `/business/${sub.id}`,
        })
        // Approval email (fire-and-forget)
        if (sub.email || sub.whatsapp) {
          sendEmail({ type: 'listing_approved', to: sub.email || '', data: { name: sub.name, listingType: 'handyman', listingId: sub.id } }).catch(() => {})
        }
        loadSubmissions()
        setActioning(null)
        setOpen(null)
        return
      }
      
      // For business listings: copy to cms_listings then approve
      // Auto-generate unique slug
      let slug = sub.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
      // Check if slug exists in cms_listings
      const { data: existing } = await supabase.from('cms_listings').select('id').eq('id', slug)
      if (existing && existing.length > 0) {
        slug = `${slug}-${String(sub.id).slice(0, 4)}`
      }

      // Copy to cms_listings
      const PRICE_MIN_MAP = {
        '₦': 1000,
        '₦₦': 5000,
        '₦₦₦': 15000,
        '₦₦₦₦': 30000,
        '₦ Budget': 1000,
        '₦₦ Mid-range': 5000,
        '₦₦₦ Premium': 15000,
        '₦₦₦₦ Luxury': 30000
      }
      const pMin = PRICE_MIN_MAP[sub.price_range] || 5000

      const newListing = {
        id: slug,
        name: sub.name,
        category: sub.category || 'shopping',
        subcategory: sub.subcategory || '',
        area: sub.area,
        address: sub.address || '',
        price_min: pMin,
        price_max: pMin * 3,
        phone: sub.phone || '',
        whatsapp: sub.whatsapp || '',
        website: sub.website || '',
        instagram: sub.instagram || '',
        hours: sub.hours || '',
        description: sub.description || '',
        status: 'published',
        rating: 4.0,
        lat: 6.45,
        lng: 3.39,
        created_at: new Date().toISOString(),
        created_by: session?.user?.id,
        photo: sub.logo_url || (sub.photos && sub.photos.length > 0 ? sub.photos[0] : ''),
        photos: sub.photos || []
      }

      const { error: insertError } = await supabase.from('cms_listings').insert([newListing])
      if (insertError) throw insertError

      // Update business_listings status
      const { error: updateError } = await supabase
        .from('business_listings')
        .update({ status: 'approved' })
        .eq('id', sub.id)
      if (updateError) throw updateError

      // Clear cache so changes propagate to users instantly
      clearCache()

      setToast({ msg: 'Listing approved and published successfully!', type: 'success' })
      // Notify the submitter
      if (sub.submitted_by) notifyListingApproved(sub.submitted_by, sub.name)
      // Broadcast to all users
      broadcastNotification({
        type: 'new_listing',
           title: 'New shop on Wanda',
        body: `${sub.name} in ${sub.area} just joined: check it out!`,
 icon: '',
        link: `/explore`,
      })
      // Approval email (fire-and-forget)
      if (sub.email || sub.whatsapp) {
        sendEmail({ type: 'listing_approved', to: sub.email || '', data: { name: sub.name, listingType: sub.listing_type || 'business', listingId: slug } }).catch(() => {})
      }
      loadSubmissions()
      setOpen(null)
    } catch (e) {
      setToast({ msg: 'Error: ' + e.message, type: 'error' })
    }
    setActioning(null)
  }

  async function handleReject(subId) {
    setActioning(subId)
    try {
      if (!supabase) throw new Error('Supabase client not initialized')
      const { error } = await supabase
        .from('business_listings')
        .update({ status: 'rejected' })
        .eq('id', subId)
      if (error) throw error
      setToast({ msg: 'Listing rejected.', type: 'success' })
      loadSubmissions()
      setOpen(null)
    } catch (e) {
      setToast({ msg: 'Error: ' + e.message, type: 'error' })
    }
    setActioning(null)
  }

  const counts = submissions.reduce((c, s) => ({ ...c, [s.status]: (c[s.status] || 0) + 1 }), {})
  const reviewing = submissions.find((s) => s.id === open)
  const filtered = submissions.filter(s => {
    const query = search.toLowerCase()
    if (filter !== 'all' && s.status !== filter) return false
    return !search || 
      (s.name || '').toLowerCase().includes(query) ||
      (s.area || '').toLowerCase().includes(query) ||
      (s.category || '').toLowerCase().includes(query) ||
      (s.trade || '').toLowerCase().includes(query) ||
      (s.listing_type || '').toLowerCase().includes(query) ||
      (s.status || '').toLowerCase().includes(query)
  })

  return (
    <>
      <div className="admin-toolbar">
        <input 
          className="admin-search" 
          placeholder="Search submissions by name, category, status..." 
          value={search} 
          onChange={e => setSearch(e.target.value)} 
        />
        <span style={{ color: '#64748b', fontSize: '0.85rem' }}>{submissions.length} total submissions</span>
      </div>
      <div className="br-tabs" role="tablist">
        {[['pending', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['all', 'All']].map(([id, name]) => (
          <button key={id} type="button" role="tab" aria-selected={filter === id} className={filter === id ? 'on' : ''} onClick={() => setFilter(id)}>
            {name} {id === 'all' ? submissions.length : counts[id] || 0}
          </button>
        ))}
      </div>

      <div className="admin-table-wrap">
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>Loading submissions...</div>
        ) : filtered.length === 0 ? (
          <div className="admin-empty">
            <div className="admin-empty-icon"><MailInboxRegular fontSize={48} /></div>
            <p>No business submissions found.</p>
          </div>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Area & Address</th>
                <th>Contact info</th>
                <th>Status</th>
                <th>Submitted</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(sub => (
                <tr key={sub.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {sub.logo_url && <img src={img(sub.logo_url, 96)} alt="" style={{ width: 32, height: 32, borderRadius: '6px', objectFit: 'cover', border: '1px solid rgba(15, 20, 25, 0.10)' }} />}
                      <div>
                        <button type="button" className="lr-open" onClick={() => setOpen(sub.id)}><strong>{sub.name}</strong></button>
                        {sub.price_range && <span style={{ marginLeft: '0.4rem', fontSize: '0.7rem', color: '#334155' }}>{sub.price_range}</span>}
                        {sub.description && (
                          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem', maxWidth: '280px', whiteSpace: 'normal' }}>
                            {sub.description}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    {sub.listing_type === 'handyman' ? (
                      <>
 <span className="admin-badge" style={{ background: 'rgba(34,197,94,0.15)', color: '#15803d', border: '1px solid rgba(34,197,94,0.3)' }}> Handyman</span>
                        {sub.trade && <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>{sub.trade}</div>}
                        {sub.experience_years && <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{sub.experience_years}+ yrs</div>}
                      </>
                    ) : (
                      <>
                        <span className="admin-badge admin-badge-info">{sub.category || 'business'}</span>
                        {sub.subcategory && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{sub.subcategory}</div>}
                      </>
                    )}
                  </td>
                  <td>
 <div> <strong>{sub.area}</strong></div>
                    {sub.address && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{sub.address}</div>}
 {sub.hours && <div style={{ fontSize: '0.75rem', color: '#334155' }}> {sub.hours}</div>}
                  </td>
                  <td>
                    <div style={{ fontSize: '0.8rem', lineHeight: '1.4' }}>
 {sub.phone && <div> {sub.phone}</div>}
                      {sub.whatsapp && <div><svg width="14" height="14" viewBox="0 0 24 24" fill="#25D366" style={{verticalAlign:'middle',marginRight:'4px'}}><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg> {sub.whatsapp}</div>}
 {sub.website && <div> <a href={sub.website} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)' }}>Website</a></div>}
 {sub.instagram && <div> <a href={`https://instagram.com/${sub.instagram.replace('@', '')}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)' }}>{sub.instagram}</a></div>}
                    </div>
                    {sub.photos && sub.photos.length > 0 && (
                      <div style={{ display: 'flex', gap: '0.3rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                        {sub.photos.slice(0, 4).map((url, i) => (
                          <img key={i} src={url} alt="" style={{ width: 40, height: 40, borderRadius: '4px', objectFit: 'cover', border: '1px solid rgba(15, 20, 25, 0.10)' }} />
                        ))}
                        {sub.photos.length > 4 && <span style={{ fontSize: '0.7rem', color: '#64748b', alignSelf: 'center' }}>+{sub.photos.length - 4}</span>}
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={`admin-badge admin-badge-${sub.status}`}>
                      {sub.status}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    {sub.created_at ? new Date(sub.created_at).toLocaleDateString() : '-'}
                  </td>
                  <td>
                    {sub.status === 'pending' ? (
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button type="button" className="admin-btn admin-btn-sm" onClick={() => setOpen(sub.id)}>Review</button>
                        <button 
                          className="admin-btn admin-btn-primary admin-btn-sm"
                          onClick={() => handleApprove(sub)}
                          disabled={actioning !== null}
                        >
                          Approve
                        </button>
                        <button 
                          className="admin-btn admin-btn-danger admin-btn-sm"
                          onClick={() => handleReject(sub.id)}
                          disabled={actioning !== null}
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <button type="button" className="admin-btn admin-btn-sm" onClick={() => setOpen(sub.id)}>Open</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {reviewing && <ListingReview listing={reviewing} busy={actioning !== null} onClose={() => setOpen(null)} onApprove={handleApprove} onReject={(l) => handleReject(l.id)} />}
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  )
}
// ─── HANDYMEN CMS SECTION ───────────────────────────────────────────
// Dedicated CMS panel for managing handyman listings from business_listings.
// Supports editing, approving, rejecting, and searching/filtering.

const TRADE_OPTIONS = [
  'plumber', 'electrician', 'carpenter', 'painter', 'welder', 'mechanic',
  'tailor', 'wig-maker', 'bricklayer', 'tiler', 'ac-technician',
  'generator-repairer', 'vulcanizer', 'barber', 'phone-repairer',
  'cobbler', 'furniture-maker', 'interior-decorator', 'pest-control', 'arts-crafts'
]

function HandymenCMSSection() {
  const [handymen, setHandymen] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterTrade, setFilterTrade] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [toast, setToast] = useState(null)
  const [actioning, setActioning] = useState(null)
  const [editing, setEditing] = useState(null) // id of row being edited
  const [editData, setEditData] = useState({})

  const loadHandymen = useCallback(async () => {
    try {
      if (!supabase) throw new Error('Supabase client not initialized')
      const { data, error } = await supabase
        .from('business_listings')
        .select('*')
        .eq('listing_type', 'handyman')
        .order('created_at', { ascending: false })
      if (error) throw error
      setHandymen(data || [])
    } catch (e) {
      setToast({ msg: 'Failed to load handymen: ' + e.message, type: 'error' })
    }
    setLoading(false)
  }, [])

  useEffect(() => { loadHandymen() }, [loadHandymen]) // eslint-disable-line react-hooks/set-state-in-effect -- state is set only after the request resolves

  const filtered = handymen.filter(h => {
    if (filterTrade !== 'all' && h.trade !== filterTrade) return false
    if (filterStatus !== 'all' && h.status !== filterStatus) return false
    if (search.trim()) {
      const q = search.toLowerCase()
      return (h.name?.toLowerCase().includes(q) || h.trade?.toLowerCase().includes(q) ||
        h.area?.toLowerCase().includes(q) || h.phone?.includes(q) || h.email?.toLowerCase().includes(q))
    }
    return true
  })

  // Count by status
  const counts = { pending: 0, approved: 0, rejected: 0 }
  handymen.forEach(h => { if (counts[h.status] !== undefined) counts[h.status]++ })

  async function handleApprove(item) {
    setActioning(item.id)
    try {
      const { error } = await supabase
        .from('business_listings')
        .update({ status: 'approved' })
        .eq('id', item.id)
      if (error) throw error
      clearCache()
      setToast({ msg: `"${item.name}" approved!`, type: 'success' })
      // Notify the submitter
      if (item.submitted_by) notifyListingApproved(item.submitted_by, item.name)
      // Broadcast to all users
      broadcastNotification({
        type: 'new_listing',
           title: 'New artisan on Wanda',
        body: `${item.name} (${item.trade || 'Handyman'}) in ${item.area} is now available`,
 icon: '',
        link: `/business/${item.id}`,
      })
      // Approval email
      if (item.email) {
        sendEmail({ type: 'listing_approved', to: item.email, data: { name: item.name, listingType: 'handyman', listingId: item.id } }).catch(() => {})
      }
      loadHandymen()
    } catch (e) { setToast({ msg: 'Error: ' + e.message, type: 'error' }) }
    setActioning(null)
  }

  async function handleReject(id) {
    setActioning(id)
    try {
      const { error } = await supabase
        .from('business_listings')
        .update({ status: 'rejected' })
        .eq('id', id)
      if (error) throw error
      setToast({ msg: 'Listing rejected.', type: 'success' })
      loadHandymen()
    } catch (e) { setToast({ msg: 'Error: ' + e.message, type: 'error' }) }
    setActioning(null)
  }

  function startEdit(h) {
    setEditing(h.id)
    setEditData({
      name: h.name || '', trade: h.trade || '', area: h.area || '',
      address: h.address || '', phone: h.phone || '', whatsapp: h.whatsapp || '',
      email: h.email || '', description: h.description || '',
      experience_years: h.experience_years || '', status: h.status || 'pending',
    })
  }

  async function saveEdit() {
    if (!editing) return
    setActioning(editing)
    try {
      const updates = { ...editData, experience_years: editData.experience_years ? parseInt(editData.experience_years, 10) : null }
      const { error } = await supabase
        .from('business_listings')
        .update(updates)
        .eq('id', editing)
      if (error) throw error
      clearCache()
      setToast({ msg: 'Handyman updated!', type: 'success' })
      setEditing(null)
      loadHandymen()
    } catch (e) { setToast({ msg: 'Error: ' + e.message, type: 'error' }) }
    setActioning(null)
  }

  async function handleDelete(id, name) {
    if (!confirm(`Delete "${name}" permanently?`)) return
    setActioning(id)
    try {
      const { error } = await supabase.from('business_listings').delete().eq('id', id)
      if (error) throw error
      clearCache()
      setToast({ msg: `"${name}" deleted.`, type: 'success' })
      loadHandymen()
    } catch (e) { setToast({ msg: 'Error: ' + e.message, type: 'error' }) }
    setActioning(null)
  }

  const editField = (field, value) => setEditData(prev => ({ ...prev, [field]: value }))

  return (
    <>
      {/* Status summary bar */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        <div style={{ background: 'rgba(234,179,8,0.1)', border: '1px solid rgba(234,179,8,0.2)', borderRadius: '10px', padding: '0.75rem 1.25rem', flex: '1', minWidth: '120px', textAlign: 'center' }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#a16207' }}>{counts.pending}</div>
          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Pending Review</div>
        </div>
        <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: '10px', padding: '0.75rem 1.25rem', flex: '1', minWidth: '120px', textAlign: 'center' }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#15803d' }}>{counts.approved}</div>
          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Approved</div>
        </div>
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: '10px', padding: '0.75rem 1.25rem', flex: '1', minWidth: '120px', textAlign: 'center' }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#b91c1c' }}>{counts.rejected}</div>
          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Rejected</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="admin-toolbar" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <input
          className="admin-search"
          placeholder="Search by name, trade, area, phone, email..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ flex: '1', minWidth: '180px' }}
        />
        <select value={filterTrade} onChange={e => setFilterTrade(e.target.value)}
          style={{ background: 'rgba(15, 20, 25, 0.06)', color: '#1f2937', border: '1px solid rgba(15, 20, 25, 0.10)', borderRadius: '0.5rem', padding: '0.5rem 0.75rem', fontSize: '0.8rem' }}>
          <option value="all">All Trades</option>
          {TRADE_OPTIONS.map(t => <option key={t} value={t}>{t.replace(/-/g, ' ')}</option>)}
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          style={{ background: 'rgba(15, 20, 25, 0.06)', color: '#1f2937', border: '1px solid rgba(15, 20, 25, 0.10)', borderRadius: '0.5rem', padding: '0.5rem 0.75rem', fontSize: '0.8rem' }}>
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <span style={{ color: '#64748b', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>{filtered.length} of {handymen.length}</span>
      </div>

      {/* Table */}
      <div className="admin-table-wrap">
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>Loading handymen...</div>
        ) : filtered.length === 0 ? (
          <div className="admin-empty">
            <div className="admin-empty-icon"><WrenchRegular fontSize={48} /></div>
            <p>No handymen found.</p>
          </div>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Trade</th>
                <th>Area</th>
                <th>Contact</th>
                <th>Experience</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(h => {
                const isEditing = editing === h.id
                return (
                  <tr key={h.id} style={{ background: isEditing ? 'rgba(200,150,62,0.05)' : undefined }}>
                    <td>
                      {isEditing ? (
                        <input value={editData.name} onChange={e => editField('name', e.target.value)}
                          style={{ background: 'rgba(15, 20, 25, 0.06)', color: '#1f2937', border: '1px solid rgba(15, 20, 25, 0.15)', borderRadius: '4px', padding: '4px 6px', width: '100%', fontSize: '0.8rem' }} />
                      ) : (
                        <div>
                          <strong>{h.name}</strong>
                          {h.description && <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '3px', maxWidth: '220px', whiteSpace: 'normal' }}>{h.description.slice(0, 80)}{h.description.length > 80 ? '...' : ''}</div>}
                        </div>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <select value={editData.trade} onChange={e => editField('trade', e.target.value)}
                          style={{ background: 'rgba(15, 20, 25, 0.06)', color: '#1f2937', border: '1px solid rgba(15, 20, 25, 0.15)', borderRadius: '4px', padding: '4px', fontSize: '0.8rem' }}>
                          <option value="">Select trade</option>
                          {TRADE_OPTIONS.map(t => <option key={t} value={t}>{t.replace(/-/g, ' ')}</option>)}
                        </select>
                      ) : (
                        <span className="admin-badge" style={{ background: 'rgba(34,197,94,0.15)', color: '#15803d', border: '1px solid rgba(34,197,94,0.3)' }}>
 {h.trade || 'N/A'}
                        </span>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <input placeholder="Area" value={editData.area} onChange={e => editField('area', e.target.value)}
                            style={{ background: 'rgba(15, 20, 25, 0.06)', color: '#1f2937', border: '1px solid rgba(15, 20, 25, 0.15)', borderRadius: '4px', padding: '4px 6px', fontSize: '0.8rem' }} />
                          <input placeholder="Address" value={editData.address} onChange={e => editField('address', e.target.value)}
                            style={{ background: 'rgba(15, 20, 25, 0.06)', color: '#1f2937', border: '1px solid rgba(15, 20, 25, 0.15)', borderRadius: '4px', padding: '4px 6px', fontSize: '0.8rem' }} />
                        </div>
                      ) : (
                        <div>
 <div> <strong>{h.area}</strong></div>
                          {h.address && <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{h.address}</div>}
                        </div>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <input placeholder="Phone" value={editData.phone} onChange={e => editField('phone', e.target.value)}
                            style={{ background: 'rgba(15, 20, 25, 0.06)', color: '#1f2937', border: '1px solid rgba(15, 20, 25, 0.15)', borderRadius: '4px', padding: '4px 6px', fontSize: '0.8rem' }} />
                          <input placeholder="WhatsApp" value={editData.whatsapp} onChange={e => editField('whatsapp', e.target.value)}
                            style={{ background: 'rgba(15, 20, 25, 0.06)', color: '#1f2937', border: '1px solid rgba(15, 20, 25, 0.15)', borderRadius: '4px', padding: '4px 6px', fontSize: '0.8rem' }} />
                          <input placeholder="Email" value={editData.email} onChange={e => editField('email', e.target.value)}
                            style={{ background: 'rgba(15, 20, 25, 0.06)', color: '#1f2937', border: '1px solid rgba(15, 20, 25, 0.15)', borderRadius: '4px', padding: '4px 6px', fontSize: '0.8rem' }} />
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.8rem', lineHeight: '1.4' }}>
 {h.phone && <div> {h.phone}</div>}
                          {h.whatsapp && <div><svg width="14" height="14" viewBox="0 0 24 24" fill="#25D366" style={{verticalAlign:'middle',marginRight:'4px'}}><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg> {h.whatsapp}</div>}
 {h.email && <div> {h.email}</div>}
                        </div>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <input type="number" placeholder="Years" value={editData.experience_years} onChange={e => editField('experience_years', e.target.value)}
                          style={{ background: 'rgba(15, 20, 25, 0.06)', color: '#1f2937', border: '1px solid rgba(15, 20, 25, 0.15)', borderRadius: '4px', padding: '4px 6px', width: '60px', fontSize: '0.8rem' }} />
                      ) : (
                        h.experience_years ? `${h.experience_years}+ yrs` : '-'
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <select value={editData.status} onChange={e => editField('status', e.target.value)}
                          style={{ background: 'rgba(15, 20, 25, 0.06)', color: '#1f2937', border: '1px solid rgba(15, 20, 25, 0.15)', borderRadius: '4px', padding: '4px', fontSize: '0.8rem' }}>
                          <option value="pending">Pending</option>
                          <option value="approved">Approved</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      ) : (
                        <span className={`admin-badge admin-badge-${h.status}`}>{h.status}</span>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button className="admin-btn admin-btn-primary admin-btn-sm" onClick={saveEdit} disabled={actioning !== null}>Save</button>
                          <button className="admin-btn admin-btn-sm" onClick={() => setEditing(null)} style={{ background: 'rgba(15, 20, 25, 0.06)', color: '#64748b', border: '1px solid rgba(15, 20, 25, 0.10)' }}>Cancel</button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <button className="admin-btn admin-btn-sm" onClick={() => startEdit(h)} disabled={actioning !== null}
                            style={{ background: 'rgba(59,130,246,0.15)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.3)' }}>
                            <EditRegular fontSize={12} /> Edit
                          </button>
                          {h.status === 'pending' && (
                            <>
                              <button className="admin-btn admin-btn-primary admin-btn-sm" onClick={() => handleApprove(h)} disabled={actioning !== null}>
                                <CheckmarkCircleRegular fontSize={12} /> Approve
                              </button>
                              <button className="admin-btn admin-btn-danger admin-btn-sm" onClick={() => handleReject(h.id)} disabled={actioning !== null}>
                                Reject
                              </button>
                            </>
                          )}
                          {h.status === 'rejected' && (
                            <button className="admin-btn admin-btn-primary admin-btn-sm" onClick={() => handleApprove(h)} disabled={actioning !== null}>
                              Re-approve
                            </button>
                          )}
                          <button className="admin-btn admin-btn-danger admin-btn-sm" onClick={() => handleDelete(h.id, h.name)} disabled={actioning !== null}
                            style={{ background: 'rgba(239,68,68,0.1)', color: '#b91c1c', border: '1px solid rgba(239,68,68,0.2)' }}>
                            <DismissCircleRegular fontSize={12} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  )
}

// ─── SEO / OG IMAGE MANAGEMENT ──────────────────────────────────────
// Stores OG image URLs per route in cms_config under the key 'seo_og_images'.
// The OG images are referenced by the SEO.jsx component and served to crawlers
// via the Vercel serverless function (api/og.js) and Cloudflare middleware.

const SEO_ROUTES = [
  { path: '/', label: 'Home', key: 'home' },
  { path: '/explore', label: 'Explore', key: 'explore' },
  { path: '/play', label: 'Play Games', key: 'play' },
  { path: '/pass', label: 'Wanda Pass', key: 'pass' },
  { path: '/list-your-business', label: 'List Your Business', key: 'listBusiness' },
  { path: '/handymen', label: 'Handymen', key: 'handymen' },
  { path: '/about', label: 'About', key: 'about' },
  { path: '/leaderboard', label: 'Leaderboard', key: 'leaderboard' },
  { path: '/discovery', label: 'Discovery', key: 'discovery' },
  { path: '/trivia', label: 'Trivia', key: 'trivia' },
  { path: '/challenge', label: 'Challenge', key: 'challenge' },
]

const DEFAULT_OG_IMAGES = {
  home: '/wanda-logo.png?v=2',
  explore: '/wanda-logo.png?v=2',
  play: '/wanda-logo.png?v=2',
  pass: '/wanda-logo.png?v=2',
  listBusiness: '/wanda-logo.png?v=2',
  handymen: '/wanda-logo.png?v=2',
  about: '/wanda-logo.png?v=2',
  leaderboard: '/wanda-logo.png?v=2',
  community: '/wanda-logo.png?v=2',
  deals: '/wanda-logo.png?v=2',
  discovery: '/wanda-logo.png?v=2',
  rewards: '/wanda-logo.png?v=2',
  wordGame: '/wanda-logo.png?v=2',
  trivia: '/wanda-logo.png?v=2',
  challenge: '/wanda-logo.png?v=2',
}

function SEOSection({ session }) {
  const [images, setImages] = useState({ ...DEFAULT_OG_IMAGES })
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)
  const [uploading, setUploading] = useState(null) // which route key is uploading

  useEffect(() => {
    async function load() {
      try {
        const { getConfig } = await import('../../lib/cms.js')
        const saved = await getConfig('seo_og_images')
        if (saved && typeof saved === 'object') {
          setImages(prev => ({ ...prev, ...saved }))
        }
      } catch { /* use defaults */ }
    }
    load()
  }, [])

  async function save() {
    setSaving(true)
    try {
      const { adminUpdateConfig } = await import('../../lib/cms.js')
      await adminUpdateConfig('seo_og_images', images, session.user.id)
      setToast({ msg: 'OG images saved! Deploy to apply.', type: 'success' })
    } catch (e) {
      setToast({ msg: e.message, type: 'error' })
    }
    setSaving(false)
  }

  async function handleUpload(routeKey, e) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(routeKey)
    try {
      const { uploadFile } = await import('../../lib/cms.js')
      const url = await uploadFile(file, 'og')
      setImages(prev => ({ ...prev, [routeKey]: url }))
      setToast({ msg: 'Image uploaded', type: 'success' })
    } catch (err) {
      setToast({ msg: 'Upload failed: ' + err.message, type: 'error' })
    }
    setUploading(null)
  }

  const cardStyle = {
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '0.75rem',
    padding: '1rem',
    marginBottom: '0.75rem',
  }
  const imgPreview = {
    width: '100%',
    maxWidth: 300,
    aspectRatio: '1200/630',
    objectFit: 'cover',
    borderRadius: '0.5rem',
    background: 'rgba(255,255,255,0.06)',
  }

  return (
    <>
      <div className="admin-table-wrap" style={{ padding: '1.5rem' }}>
        <div style={{ marginBottom: '1.5rem', padding: '1rem', background: 'rgba(14,165,233,0.06)', borderRadius: '0.75rem', border: '1px solid rgba(14,165,233,0.15)' }}>
 <h3 style={{ color: '#0F1419', fontSize: '0.95rem', marginBottom: '0.5rem' }}> SEO / Open Graph Images</h3>
          <p style={{ color: '#64748b', fontSize: '0.8rem', margin: 0, lineHeight: 1.6 }}>
            Manage the OG (Open Graph) images shown when links are shared on WhatsApp, Facebook, Twitter, and other social platforms.
            Recommended size: <strong style={{ color: '#0F1419' }}>1200×630 pixels</strong>. Upload or paste a URL for each route.
            Changes are saved to the database. Re-deploy to apply to the edge middleware.
          </p>
        </div>

        {SEO_ROUTES.map(route => (
          <div key={route.key} style={cardStyle}>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
              {/* Preview */}
              <div style={{ flexShrink: 0 }}>
                {images[route.key] ? (
                  <img
                    src={images[route.key].startsWith('http') ? images[route.key] : `https://visitnaija.online${images[route.key]}`}
                    alt={`OG for ${route.label}`}
                    style={imgPreview}
                    onError={e => { e.target.style.display = 'none' }}
                  />
                ) : (
                  <div style={{ ...imgPreview, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '0.8rem' }}>No image</div>
                )}
              </div>
              {/* Info & Controls */}
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontWeight: 600, color: '#0F1419', fontSize: '0.9rem', marginBottom: '0.25rem' }}>{route.label}</div>
                <div style={{ color: '#64748b', fontSize: '0.75rem', marginBottom: '0.75rem' }}>Route: {route.path}</div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                  <input
                    type="text"
                    value={images[route.key] || ''}
                    onChange={e => setImages(prev => ({ ...prev, [route.key]: e.target.value }))}
                    placeholder="/og/wanda-preview.jpg or paste full URL"
                    style={{ flex: 1, minWidth: 180, padding: '0.45rem 0.6rem', background: 'rgba(15, 20, 25, 0.05)', border: '1px solid rgba(15, 20, 25, 0.10)', borderRadius: '0.5rem', color: '#0F1419', fontSize: '0.8rem', boxSizing: 'border-box' }}
                  />
                  <label style={{ padding: '0.45rem 0.75rem', background: 'rgba(200,150,62,0.15)', border: '1px solid rgba(200,150,62,0.3)', borderRadius: '0.5rem', color: '#C8963E', cursor: 'pointer', fontSize: '0.8rem', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
 Upload
                    <input type="file" accept="image/*" hidden onChange={e => handleUpload(route.key, e)} />
                  </label>
                  {uploading === route.key && <span style={{ color: '#64748b', fontSize: '0.75rem', alignSelf: 'center' }}>Uploading...</span>}
                </div>
                <button
                  onClick={() => setImages(prev => ({ ...prev, [route.key]: DEFAULT_OG_IMAGES[route.key] || '' }))}
                  style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '0.7rem', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}
                >Reset to default</button>
              </div>
            </div>
          </div>
        ))}

        <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end' }}>
          <button className="admin-btn admin-btn-primary" onClick={save} disabled={saving}>
            {saving ? 'Saving...' : 'Save OG Images'}
          </button>
        </div>
      </div>
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  )
}

function ReferralsSection() {
  const [referrals, setReferrals] = useState([])
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        const { data: refData, error: refError } = await supabase
          .from('referrals')
          .select('id, referrer_id, referred_id, created_at')
          .order('created_at', { ascending: false })
        if (refError) throw refError

        // the profiles of just these people (all profiles would stop at the 1,000-row limit)
        const ids = [...new Set((refData || []).flatMap(r => [r.referrer_id, r.referred_id]))]
        const profData = []
        for (let i = 0; i < ids.length; i += 200) {
          const { data, error: profError } = await supabase.from('profiles').select('id, username, full_name').in('id', ids.slice(i, i + 200))
          if (profError) throw profError
          profData.push(...(data || []))
        }

        const profileMap = {}
        if (profData) {
          profData.forEach(p => { profileMap[p.id] = p })
        }

        const mapped = (refData || []).map(r => ({
          ...r,
          referrer: profileMap[r.referrer_id] || { username: 'Unknown' },
          referred: profileMap[r.referred_id] || { username: 'Unknown' }
        }))

        setReferrals(mapped)
      } catch (e) {
        setToast({ msg: e.message, type: 'error' })
      }
      setLoading(false)
    }
    load()
  }, [])

  return (
    <>
      <div className="admin-toolbar">
        <span style={{ color: '#64748b', fontSize: '0.85rem' }}>{referrals.length} total referrals · {new Set(referrals.map(r => r.referrer_id)).size} people inviting</span>
      </div>
      {referrals.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '0 0 12px' }}>
          {Object.values(referrals.reduce((m, r) => { const k = r.referrer_id; m[k] = m[k] || { who: r.referrer, n: 0 }; m[k].n++; return m }, {}))
            .sort((a, b) => b.n - a.n).slice(0, 10).map((t, i) => (
              <span key={i} style={{ fontSize: '0.8rem', border: '1px solid #e5e7eb', borderRadius: 8, padding: '4px 10px' }}>
                {t.who.username || t.who.full_name || 'Unnamed'} <strong>{t.n}</strong>
              </span>
            ))}
        </div>
      )}

      <div className="admin-table-wrap">
        {loading ? (
          <div className="admin-empty"><p>Loading...</p></div>
        ) : referrals.length === 0 ? (
          <div className="admin-empty">
            <p>No referrals found.</p>
          </div>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Referrer</th>
                <th>Referred User</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {referrals.map(r => (
                <tr key={r.id}>
                  <td>
                    <strong>{r.referrer.username || 'Unnamed'}</strong>
                    {r.referrer.full_name && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{r.referrer.full_name}</div>}
                  </td>
                  <td>
                    <strong>{r.referred.username || 'Unnamed'}</strong>
                    {r.referred.full_name && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{r.referred.full_name}</div>}
                  </td>
                  <td style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    {new Date(r.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  )
}

export default function AdminDashboard({ session, profile }) {
  // a link can ask for a section (/admin?tab=mail, /admin?tab=dev_tasks)
  const [active, setActive] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get('tab')
    if (String(profile?.role || '').toLowerCase() === 'sales') return DEV_SECTIONS.some((x) => x.id === asked) ? asked : 'dev_home'
    if (asked === 'event_inbox') return 'mail' // the event inbox lives in Mail now
    return asked && [...SECTIONS, ...DEV_SECTIONS].some((x) => x.id === asked && !x.divider) ? asked : 'overview'
  })
  const [picker, setPicker] = useState(false) // phones: the list of sections, full screen
  const [mainEl, setMainEl] = useState(null) // the page, once it's drawn (after the admin check)
  // phones: tables turn into cards, each value labelled with its column's name (every section's tables)
  useEffect(() => {
    const el = mainEl
    if (!el) return undefined
    let raf = 0
    const label = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        for (const t of el.querySelectorAll('table.admin-table')) {
          const heads = [...t.querySelectorAll('thead th')].map((th) => th.textContent.trim())
          for (const tr of t.querySelectorAll('tbody tr')) [...tr.children].forEach((td, i) => { if (heads[i] && td.dataset.label !== heads[i]) td.dataset.label = heads[i] })
        }
      })
    }
    label()
    const mo = new MutationObserver(label)
    mo.observe(el, { childList: true, subtree: true })
    return () => { mo.disconnect(); cancelAnimationFrame(raf) }
  }, [mainEl])
  const pick = (id) => { setActive(id); setPicker(false); window.scrollTo(0, 0) }
  const [refCount, setRefCount] = useState(0)
  const userRole = profile?.role || 'user'
  const [mailUnread, setMailUnread] = useState(0)

  // business developers (the sales role, or anyone added as one) get their own dashboard
  const uid = session?.user?.id
  const [isDev, setIsDev] = useState(null)
  useEffect(() => { if (uid) isDeveloper(uid).then(setIsDev, () => setIsDev(false)) }, [uid])
  const devMode = userRole === 'sales' || (!!profile && !isAdmin(profile) && isDev === true)
  // keep them on their own sections (the profile can arrive after the page opens)
  useEffect(() => { if (devMode && !DEV_SECTIONS.some((s) => s.id === active)) setActive('dev_home') }, [devMode, active]) // eslint-disable-line react-hooks/set-state-in-effect -- moves them to a section they have
  // unread mail, next to Mail in the menu
  useEffect(() => {
    if (!MAIL_ROLES.includes(userRole)) return undefined
    const count = () => supabase.from('mail_messages').select('id', { count: 'exact', head: true }).eq('folder', 'inbox').eq('is_read', false).then(({ count: n, error }) => { if (!error) setMailUnread(n || 0) })
    count()
    const t = setInterval(count, 60000)
    return () => clearInterval(t)
  }, [userRole, active])

  useEffect(() => {
    if (userRole === 'admin' || userRole === 'editor' || userRole === 'moderator') {
      supabase.from('referrals').select('id', { count: 'exact', head: true })
        .then(({ count, error }) => {
          if (!error && count) setRefCount(count)
        })
    }
  }, [userRole])

  // Filter sidebar tabs by role
  // moderators: their desk (Mail, My tasks, Business developers) comes first
  const DESK = ['overview', 'mail', 'my_tasks', 'developers']
  const ordered = userRole === 'moderator' ? [...DESK.map((id) => SECTIONS.find((s) => s.id === id)), ...SECTIONS.filter((s) => !DESK.includes(s.id))] : SECTIONS
  const visibleSections = devMode ? DEV_SECTIONS : ordered.filter(s => {
    if (s.id === 'mail' && !MAIL_ROLES.includes(userRole)) return false
    if (s.id === 'my_tasks') return userRole === 'moderator' // tasks admins give them
    if (s.id === 'developers') return userRole === 'admin' || userRole === 'moderator' // moderators lead them; payouts stay with admins
    if (userRole === 'admin') return true
    if (userRole === 'moderator') return s.id !== 'settings'
    if (userRole === 'editor') return s.id !== 'settings' && s.id !== 'users'
    return true
  })

  const section = visibleSections.find(s => s.id === active) || visibleSections[0]

  return (
    <AdminGuard session={session} profile={profile} developer={isDev}>
      <div className={`admin-layout ${devMode ? 'admin-layout--dev' : ''}`}>
        {/* phones: a slim bar with the sections button, where you are, and the way back to the app */}
        <header className="admin-mtop">
          <button type="button" className="admin-mtop-btn" onClick={() => setPicker(true)} aria-label="All sections" aria-expanded={picker}><span aria-hidden="true">☰</span></button>
          <button type="button" className="admin-mtop-title" onClick={() => setPicker(true)}>{section?.label}<small>{devMode ? 'Business developer' : 'Wanda CMS'}</small></button>
          <Link to="/" className="admin-mtop-app">App</Link>
        </header>
        <aside className={`admin-sidebar ${picker ? 'open' : ''}`}>
          <div className="admin-mpick-head">
            <b>Sections</b>
            <button type="button" className="admin-mtop-btn" onClick={() => setPicker(false)} aria-label="Close sections"><span aria-hidden="true">✕</span></button>
          </div>
          <div className="admin-sidebar-brand">
            <h2><WandaLogo size={30} wordmark={false} animate={false} label="" className="admin-mark" /> Wanda <span>{devMode ? 'Business' : 'CMS'}</span></h2>
          </div>
          <nav className="admin-nav">
            {visibleSections.map((s, i) => (
              <div key={s.id}>
                {i === 1 && <div className="admin-nav-divider" />}
                {i === visibleSections.length - 1 && <div className="admin-nav-divider" />}
                {s.divider ? (
                  <div className="admin-nav-divider" style={{ padding: '0.5rem 1rem 0.2rem', fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-secondary)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>{s.label}</div>
                ) : (
                <button
                  className={`admin-nav-item ${active === s.id ? 'active' : ''}`}
                  onClick={() => pick(s.id)}
                >
                  <span className="nav-icon">{s.icon}</span>
                  {s.label}
                  {s.id === 'mail' && mailUnread > 0 && <span style={{ marginLeft: 'auto', background: '#11161A', color: '#fff', borderRadius: '10px', padding: '2px 7px', fontSize: '0.7rem', fontWeight: 700 }}>{mailUnread}</span>}
                  {s.id === 'referrals' && refCount > 0 && <span style={{ marginLeft: 'auto', background: '#C8963E', color: '#fff', borderRadius: '10px', padding: '2px 6px', fontSize: '0.7rem' }}>{refCount}</span>}
                </button>
                )}
              </div>
            ))}
          </nav>
        </aside>
        <main className="admin-main" ref={setMainEl}>
          <div className="admin-page-header">
            <div>
              <h1>{section?.icon} {section?.label}</h1>
              <p>{devMode ? section?.note : `Manage your ${section?.label.toLowerCase()} content`}</p>
            </div>
          </div>
          {devMode ? (
            <Suspense fallback={null}>
              {active === 'dev_home' && <DeveloperHome name={profile?.first_name || String(profile?.full_name || '').split(' ')[0]} go={pick} />}
              {active === 'dev_tasks' && <DeveloperTasks />}
              {active === 'dev_earnings' && <DeveloperEarnings />}
            </Suspense>
          ) : (<>
          {active === 'overview' && <Overview />}
          {active === 'usage' && <Suspense fallback={null}><UsageAnalytics /></Suspense>}
          {section?.id === 'developers' && <Suspense fallback={null}>{userRole === 'admin' ? <><Developers /><ModeratorTasks /></> : <DeveloperPerformance />}</Suspense>}
          {section?.id === 'my_tasks' && <Suspense fallback={null}><DeveloperTasks /></Suspense>}
          {section?.id === 'mail' && <Suspense fallback={null}><Mail profile={profile} session={session} /></Suspense>}
          {active === 'bank' && <Suspense fallback={null}><QuestionBank /></Suspense>}
          {active === 'verify' && <Suspense fallback={null}><Verifications /></Suspense>}
          {active === 'promos' && <Suspense fallback={null}><Promos /></Suspense>}
          {active === 'checkups' && <Suspense fallback={null}><ShopCheckups /></Suspense>}
          {active === 'users' && <UsersSection session={session} profile={profile} />}
          {active === 'referrals' && <ReferralsSection />}
          {active === 'settings' && <SettingsSection session={session} />}
          {active === 'hero_page' && <HeroPageSection session={session} />}
          {active === 'submissions' && <SubmissionsSection session={session} />}
          {active === 'brands' && <BrandsSection />}
          {active === 'experiences' && <ExperiencesSection />}
          {active === 'claims' && <ClaimsSection />}
          {active === 'activity' && <Suspense fallback={null}><Activity /></Suspense>}
          {active === 'prices' && <PricesSection />}
          {active === 'handymen' && <HandymenCMSSection />}
          {active === 'seo_og' && <SEOSection session={session} />}
          {active === 'admin_messages' && <AdminMessagesSection session={session} />}
          {section?.table && <CrudSection key={section.table} table={section.table} profile={profile} />}
          {section?.gameTable && <GameConfigSection key={section.gameTable} table={section.gameTable} />}
          </>)}
        </main>
      </div>
    </AdminGuard>
  )
}

// ─── GAME ENGINE CONFIG SECTION ─────────────────────────────────
// Generic CRUD for game engine config tables.
// Reads/writes directly to Supabase (admin role has RLS write access).

const GAME_TABLE_FIELDS = {
  coin_config: [
    { key: 'key', label: 'Config Key', type: 'text', required: true, readOnlyOnEdit: true },
    { key: 'value', label: 'Value (integer)', type: 'number', required: true },
    { key: 'description', label: 'Description', type: 'text', full: true },
  ],
  store_items: [
    { key: 'slug', label: 'Slug', type: 'text', required: true, readOnlyOnEdit: true },
    { key: 'name', label: 'Name', type: 'text', required: true },
    { key: 'description', label: 'Description', type: 'text', full: true },
    { key: 'category', label: 'Category', type: 'select', options: ['consumable','cosmetic','tangible'] },
    { key: 'price_coins', label: 'Price (coins)', type: 'number', required: true },
    { key: 'icon', label: 'Icon (emoji)', type: 'text' },
    { key: 'is_available', label: 'Available', type: 'checkbox' },
    { key: 'is_one_time', label: 'One-time purchase', type: 'checkbox' },
    { key: 'sort_order', label: 'Sort Order', type: 'number' },
    { key: 'saving_count', label: 'Users Saving', type: 'number' },
  ],
  game_config: [
    { key: 'slug', label: 'Slug', type: 'text', required: true, readOnlyOnEdit: true },
    { key: 'name', label: 'Display Name', type: 'text', required: true },
    { key: 'description', label: 'Description', type: 'text', full: true },
    { key: 'icon', label: 'Icon (emoji)', type: 'text' },
    { key: 'image_url', label: 'Card Image URL', type: 'text', full: true },
    { key: 'og_image_url', label: 'OG/Feature Image URL', type: 'text', full: true },
    { key: 'max_levels', label: 'Max Levels', type: 'number' },
    { key: 'is_enabled', label: 'Enabled', type: 'checkbox' },
    { key: 'sort_order', label: 'Sort Order', type: 'number' },
    { key: 'route', label: 'Frontend Route', type: 'text' },
  ],
  level_config: [
    { key: 'level_min', label: 'Level Min', type: 'number', required: true },
    { key: 'level_max', label: 'Level Max', type: 'number', required: true },
    { key: 'difficulty', label: 'Difficulty (1-5)', type: 'number', required: true, min: 1, max: 5 },
    { key: 'time_limit_secs', label: 'Time Limit (secs)', type: 'number', required: true },
    { key: 'description', label: 'Description', type: 'text', full: true },
  ],
  seasons: [
    { key: 'name', label: 'Season Name', type: 'text', required: true },
    { key: 'starts_at', label: 'Start Date', type: 'datetime-local', required: true },
    { key: 'ends_at', label: 'End Date', type: 'datetime-local', required: true },
    { key: 'is_active', label: 'Active', type: 'checkbox' },
  ],
}

const GAME_TABLE_COLS = {
  coin_config: ['key', 'value', 'description'],
  store_items: ['name', 'category', 'price_coins', 'is_available', 'sort_order'],
  game_config: ['name', 'slug', 'max_levels', 'is_enabled', 'sort_order'],
  level_config: ['level_min', 'level_max', 'difficulty', 'time_limit_secs'],
  seasons: ['name', 'starts_at', 'ends_at', 'is_active'],
}

const GAME_TABLE_PK = {
  coin_config: 'key',
  store_items: 'id',
  game_config: 'slug',
  level_config: 'id',
  seasons: 'id',
}

function GameConfigSection({ table }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)
  const [confirm, setConfirm] = useState(null)

  const fields = GAME_TABLE_FIELDS[table] || []
  const cols = GAME_TABLE_COLS[table] || []
  const pk = GAME_TABLE_PK[table] || 'id'
  const isEditing = modal && modal !== 'create'

  const load = useCallback(async () => {
    try {
      if (!supabase) throw new Error('Supabase not available')
      let query = supabase.from(table).select('*')
      // Order by sort_order if available, else by first column
      if (['store_items', 'game_config'].includes(table)) query = query.order('sort_order')
      else if (table === 'level_config') query = query.order('level_min')
      else if (table === 'questions') query = query.order('created_at', { ascending: false }).limit(200)
      else if (table === 'seasons') query = query.order('starts_at', { ascending: false })
      else query = query.order(pk)
      const { data, error } = await query
      if (error) throw error
      setRows(data || [])
    } catch (e) {
      const msg = e.message || ''
      if (msg.includes('relation') || e.code === '42P01' || msg.includes('does not exist')) {
        setToast({ msg: `Table "${table}" does not exist in your database yet. Create it in Supabase SQL Editor or run the game engine migration.`, type: 'error' })
      } else {
        setToast({ msg: 'Load failed: ' + msg, type: 'error' })
      }
    }
    setLoading(false)
  }, [table, pk])

  useEffect(() => { load() }, [load]) // eslint-disable-line react-hooks/set-state-in-effect -- state is set only after the request resolves

  function openCreate() {
    const defaults = {}
    fields.forEach(f => {
      if (f.type === 'checkbox') defaults[f.key] = false
      else if (f.type === 'number') defaults[f.key] = ''
      else defaults[f.key] = ''
    })
    setForm(defaults)
    setModal('create')
  }

  function openEdit(row) {
    const formData = { ...row }
    // Convert options JSONB to string for editing
    if (formData.options && typeof formData.options !== 'string') {
      formData.options = JSON.stringify(formData.options)
    }
    // Convert dates for datetime-local inputs
    if (formData.starts_at) formData.starts_at = formData.starts_at.slice(0, 16)
    if (formData.ends_at) formData.ends_at = formData.ends_at.slice(0, 16)
    setForm(formData)
    setModal(row)
  }

  async function handleSave() {
    setSaving(true)
    try {
      if (!supabase) throw new Error('Supabase not available')
      const record = { ...form }

      // Parse options JSON if present
      if (typeof record.options === 'string' && record.options.trim()) {
        try { record.options = JSON.parse(record.options) } catch { /* keep as string */ }
      }

      // Convert numeric fields
      fields.forEach(f => {
        if (f.type === 'number' && record[f.key] !== '' && record[f.key] != null) {
          record[f.key] = Number(record[f.key])
        }
      })

      record.updated_at = new Date().toISOString()

      // Only keep fields that are in the field def
      const knownKeys = new Set(fields.map(f => f.key))
      ;['id','updated_at','created_at'].forEach(k => knownKeys.add(k))
      const clean = {}
      for (const [k, v] of Object.entries(record)) {
        if (knownKeys.has(k)) clean[k] = v
      }

      if (modal === 'create') {
        const { error } = await supabase.from(table).insert(clean)
        if (error) throw error
      } else {
        const { error } = await supabase.from(table).update(clean).eq(pk, record[pk])
        if (error) throw error
      }

      setToast({ msg: 'Saved!', type: 'success' })
      setModal(null)
      load()
    } catch (e) {
      setToast({ msg: e.message, type: 'error' })
    }
    setSaving(false)
  }

  async function handleDelete(row) {
    try {
      if (!supabase) throw new Error('Supabase not available')
      const { error } = await supabase.from(table).delete().eq(pk, row[pk])
      if (error) throw error
      setToast({ msg: 'Deleted', type: 'success' })
      setConfirm(null)
      load()
    } catch (e) {
      setToast({ msg: e.message, type: 'error' })
    }
  }

  const filtered = rows.filter(r =>
    !search || Object.values(r).some(v => String(v).toLowerCase().includes(search.toLowerCase()))
  )

  return (
    <>
      <div className="admin-toolbar">
        <input className="admin-search" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} />
        <button className="admin-btn admin-btn-primary" onClick={openCreate}>+ Add New</button>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginLeft: 'auto' }}>{filtered.length} records</span>
      </div>

      <div className="admin-table-wrap">
        {loading ? (
          <div className="admin-empty"><p>Loading...</p></div>
        ) : filtered.length === 0 ? (
          <div className="admin-empty"><p>No records. Click "Add New" to create one.</p></div>
        ) : (
          <table className="admin-table">
            <thead><tr>
              {cols.map(c => <th key={c}>{c.replace(/_/g, ' ')}</th>)}
              <th>Actions</th>
            </tr></thead>
            <tbody>
              {filtered.map((row, i) => (
                <tr key={row[pk] || i}>
                  {cols.map(c => {
                    let val = row[c]
 if (typeof val === 'boolean') val = val ? '' : '-'
                    if (c === 'question_text' && typeof val === 'string') val = val.slice(0, 60) + (val.length > 60 ? '…' : '')
                    return <td key={c}>{val != null ? String(val) : '-'}</td>
                  })}
                  <td>
                    <button className="admin-btn admin-btn-sm" onClick={() => openEdit(row)}>Edit</button>
                    {' '}
                    <button className="admin-btn admin-btn-sm admin-btn-danger" onClick={() => setConfirm(row)}>Del</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Edit/Create Modal */}
      {modal && (
        <div className="admin-modal-overlay" onClick={() => setModal(null)}>
          <div className="admin-modal" onClick={e => e.stopPropagation()}>
            <h2>{modal === 'create' ? 'Create Record' : 'Edit Record'}</h2>
            <div className="admin-modal-fields">
              {fields.map(f => {
                const isReadOnly = isEditing && f.readOnlyOnEdit
                return (
                  <div key={f.key} className={`admin-field ${f.full ? 'full' : ''}`}>
                    <label>{f.label}{f.required && ' *'}</label>
                    {f.type === 'select' ? (
                      <select value={form[f.key] || ''} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} disabled={isReadOnly}>
                        <option value="">-</option>
                        {(f.options || []).map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : f.type === 'checkbox' ? (
                      <input type="checkbox" checked={!!form[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.checked }))} disabled={isReadOnly} />
                    ) : f.type === 'textarea' ? (
                      <textarea value={form[f.key] || ''} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} rows={3} placeholder={f.placeholder} readOnly={isReadOnly} />
                    ) : (
                      <input
                        type={f.type === 'datetime-local' ? 'datetime-local' : f.type}
                        value={form[f.key] ?? ''}
                        onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                        placeholder={f.placeholder}
                        readOnly={isReadOnly}
                        min={f.min} max={f.max} step={f.step}
                      />
                    )}
                  </div>
                )
              })}
            </div>
            <div className="admin-modal-actions">
              <button className="admin-btn admin-btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button className="admin-btn" onClick={() => setModal(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {confirm && (
        <div className="admin-modal-overlay" onClick={() => setConfirm(null)}>
          <div className="admin-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <h3>Delete this record?</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>This action cannot be undone.</p>
            <div className="admin-modal-actions">
              <button className="admin-btn admin-btn-danger" onClick={() => handleDelete(confirm)}>Delete</button>
              <button className="admin-btn" onClick={() => setConfirm(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  )
}

// ─── ADMIN MESSAGES SECTION ─────────────────────────────────────
function AdminMessagesSection({ session }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [selectedUser, setSelectedUser] = useState(null)
  const [msgText, setMsgText] = useState('')
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState(null)
  const [broadcastText, setBroadcastText] = useState('')
  const [broadcasting, setBroadcasting] = useState(false)
  const [broadcastStatus, setBroadcastStatus] = useState(null)
  const [newsBusy, setNewsBusy] = useState(false)
  const [newsStatus, setNewsStatus] = useState(null)
  const [newsTested, setNewsTested] = useState(false)
  const [topRef, setTopRef] = useState(null)
  const [bdayBusy, setBdayBusy] = useState(false)
  async function sendBirthday(mode) {
    if (mode !== 'test' && !window.confirm(`Send birthday wishes to @${selectedUser.username || selectedUser.full_name}? They get an email, a DM from the Wanda account and a note in the app.`)) return
    setBdayBusy(true); setStatus(null)
    try {
      const r = await fetch('/api/send-email', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify({ type: 'birthday', mode, user_id: selectedUser?.id }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || 'That didn’t send')
      setStatus({ type: 'success', msg: mode === 'test' ? `Preview sent to ${j.to}` : `Birthday wishes sent to ${j.name}${j.emailed ? ' (email, DM and app)' : ' (DM and app; the email didn’t go)'}` })
    } catch (e) { setStatus({ type: 'error', msg: e.message }) }
    setBdayBusy(false)
  }
  useEffect(() => {
    supabase.rpc('campaign_board').then(({ data }) => setTopRef(data || []), () => setTopRef([]))
  }, [])

  async function sendNews(mode) {
    if (mode === 'all' && !window.confirm('Email the November newsletter to every user? This can’t be undone.')) return
    setNewsBusy(true)
    setNewsStatus(null)
    try {
      const r = await fetch('/api/send-email', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify({ type: 'newsletter', mode }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || 'That didn’t send')
      if (mode === 'test') { setNewsTested(true); setNewsStatus({ type: 'success', msg: `Test sent to ${j.to}. Check it, then send to everyone.` }) }
      else setNewsStatus({ type: j.sent === j.total ? 'success' : 'error', msg: `Sent to ${j.sent} of ${j.total} users` })
    } catch (e) { setNewsStatus({ type: 'error', msg: e.message }) }
    setNewsBusy(false)
  }

  async function handleSearch() {
    if (!query.trim()) return
    setSearching(true)
    const data = await searchUsers(query.trim(), session?.user?.id)
    setResults(data)
    setSearching(false)
  }
  // options appear as you type
  useEffect(() => {
    if (!query.trim()) return undefined
    const t = setTimeout(handleSearch, 200)
    return () => clearTimeout(t)
  }, [query]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSendDM() {
    if (!selectedUser || !msgText.trim() || !session?.user?.id) return
    setSending(true)
    setStatus(null)
    try {
      const result = await sendOfficialMessage(session.user.id, selectedUser.id, msgText.trim())
      if (result) {
 setStatus({ type: 'success', msg: `Official message sent to @${selectedUser.username || selectedUser.full_name}` })
        setMsgText('')
      } else {
        setStatus({ type: 'error', msg: 'Failed to send message.' })
      }
    } catch (e) {
      setStatus({ type: 'error', msg: e.message })
    }
    setSending(false)
  }

  async function handleBroadcast() {
    if (!broadcastText.trim() || !session?.user?.id) return
    if (!window.confirm('Send this official message to ALL users? This cannot be undone.')) return
    setBroadcasting(true)
    setBroadcastStatus(null)
    try {
      const count = await broadcastOfficialMessage(session.user.id, broadcastText.trim())
 setBroadcastStatus({ type: 'success', msg: `Broadcast sent to ${count} users` })
      setBroadcastText('')
    } catch (e) {
      setBroadcastStatus({ type: 'error', msg: e.message })
    }
    setBroadcasting(false)
  }

  return (
    <div style={{ padding: '1rem' }}>
      {/* Direct Message */}
      <div className="admin-card" style={{ marginBottom: '1.5rem' }}>
 <h3 style={{ marginBottom: '0.75rem' }}> Send Official DM</h3>
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <input type="text" placeholder="Search by username..." value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSearch()}
            style={{ flex: 1, padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--admin-border)', background: 'var(--admin-input-bg)', color: 'var(--admin-text)', fontSize: '0.88rem' }} />
          <button className="admin-btn admin-btn-primary" onClick={handleSearch} disabled={searching || !query.trim()}>
            {searching ? '...' : 'Search'}
          </button>
        </div>

        {results.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
            {results.map(u => (
              <button key={u.id} onClick={() => setSelectedUser(u)}
                style={{ padding: '6px 12px', borderRadius: '20px', border: selectedUser?.id === u.id ? '2px solid var(--admin-accent)' : '1px solid var(--admin-border)', background: selectedUser?.id === u.id ? 'rgba(200,150,62,0.15)' : 'var(--admin-card)', cursor: 'pointer', fontSize: '0.82rem', color: 'var(--admin-text)' }}>
                @{u.username || u.full_name || u.id.slice(0,8)}
 {u.role === 'admin' && ' '}
              </button>
            ))}
          </div>
        )}

        {selectedUser && (
          <>
            <p style={{ fontSize: '0.85rem', color: 'var(--admin-text-sub)', marginBottom: '0.5rem' }}>
 To: <strong>@{selectedUser.username || selectedUser.full_name}</strong> This will appear as an official message
            </p>
            <textarea value={msgText} onChange={e => setMsgText(e.target.value)} placeholder="Type your official message..."
              rows={3} style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--admin-border)', background: 'var(--admin-input-bg)', color: 'var(--admin-text)', fontSize: '0.88rem', resize: 'vertical', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <button className="admin-btn admin-btn-primary" onClick={handleSendDM} disabled={sending || !msgText.trim()}
              style={{ marginTop: '0.5rem' }}>
 {sending ? 'Sending...' : 'Send Official DM'}
            </button>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
              <button className="admin-btn" onClick={() => sendBirthday('send')} disabled={bdayBusy}>{bdayBusy ? 'Sending...' : '🎂 Send birthday wishes'}</button>
              <button className="admin-btn" onClick={() => sendBirthday('test')} disabled={bdayBusy}>Preview birthday email</button>
            </div>
          </>
        )}

        {status && (
          <p style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: status.type === 'success' ? '#22c55e' : '#dc2626' }}>{status.msg}</p>
        )}
      </div>

      {/* Invite campaign */}
      <div className="admin-card" style={{ marginBottom: '1.5rem' }}>
        <h3 style={{ marginBottom: '0.75rem' }}>Invite campaign: most chances</h3>
        <p style={{ fontSize: '0.82rem', color: 'var(--admin-text-sub)', marginBottom: '0.75rem' }}>Qualify with 10 active friends. Chances come from active friends, their friends, their activity and leaderboard streaks. Check the accounts are real before choosing winners.</p>
        {topRef === null ? <p style={{ fontSize: '0.85rem' }}>Loading…</p> : topRef.length === 0 ? <p style={{ fontSize: '0.85rem' }}>No invites yet.</p> : (
          <ol style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.88rem', lineHeight: 1.7 }}>
            {topRef.map((u) => <li key={u.user_id}>{u.name || 'User'}{u.username ? ` (@${u.username})` : ''}: <b>{u.standing?.entries ?? 0} chances</b> · {u.standing?.active ?? 0} active of {u.standing?.invited ?? 0} invited{u.standing?.qualified ? ' · qualifies' : ''}</li>)}
          </ol>
        )}
      </div>

      {/* Newsletter */}
      <div className="admin-card" style={{ marginBottom: '1.5rem' }}>
        <h3 style={{ marginBottom: '0.75rem' }}>Email newsletter: December</h3>
        <p style={{ fontSize: '0.82rem', color: 'var(--admin-text-sub)', marginBottom: '0.75rem' }}>
          “Happy New Month! Detty December is here”, with the festive flyer. Send yourself a test first. It can only go to everyone once.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button className="admin-btn" disabled={newsBusy} onClick={() => sendNews('test')}>{newsBusy ? 'Sending...' : 'Send test to me'}</button>
          <button className="admin-btn admin-btn-danger" disabled={newsBusy || !newsTested} onClick={() => sendNews('all')}>Send to all users</button>
        </div>
        {newsStatus && <p style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: newsStatus.type === 'success' ? '#22c55e' : '#dc2626' }}>{newsStatus.msg}</p>}
      </div>

      {/* Broadcast */}
      <div className="admin-card">
 <h3 style={{ marginBottom: '0.75rem' }}> Broadcast to All Users</h3>
        <p style={{ fontSize: '0.82rem', color: 'var(--admin-text-sub)', marginBottom: '0.75rem' }}>
          Send an official message to every registered user. Use sparingly.
        </p>
        <textarea value={broadcastText} onChange={e => setBroadcastText(e.target.value)} placeholder="Type your broadcast message..."
          rows={3} style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--admin-border)', background: 'var(--admin-input-bg)', color: 'var(--admin-text)', fontSize: '0.88rem', resize: 'vertical', fontFamily: 'inherit', boxSizing: 'border-box' }} />
        <button className="admin-btn admin-btn-danger" onClick={handleBroadcast} disabled={broadcasting || !broadcastText.trim()}
          style={{ marginTop: '0.5rem' }}>
 {broadcasting ? 'Broadcasting...' : 'Broadcast to All'}
        </button>
        {broadcastStatus && (
          <p style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: broadcastStatus.type === 'success' ? '#22c55e' : '#dc2626' }}>{broadcastStatus.msg}</p>
        )}
      </div>
    </div>
  )
}
