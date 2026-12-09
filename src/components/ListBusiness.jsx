import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from '../lib/share.js'
import { supabase, uploadBusinessFile } from '../lib/supabase.js'
import { uploadError, uploadPrivateDoc, saveError } from '../lib/upload.js'
import { savedDeveloperCode, claimDeveloper } from '../lib/developers.js'
import DeveloperCodeField from './DeveloperCodeField.jsx'
import { reverseGeocode, searchAddress } from '../lib/geocode.js'
import { editImage } from '../lib/editImage.jsx'
import { useAccountDraft, loadAccountDraft, clearAccountDraft } from '../lib/accountDrafts.js'
import { ArrowLeftRegular, SaveRegular, StoreMicrosoftRegular, ImageAddRegular, AddRegular, DismissRegular, CheckmarkCircleFilled, WrenchRegular, EditRegular, CallRegular, GlobeRegular, CameraRegular, ClockRegular, LocationRegular,
} from '@fluentui/react-icons'
import BrandSection from './BrandSection.jsx'
import './brand.css'
import './shopform.css'

// Leaflet is heavy: load the map picker only when the form needs it
const LocationPicker = lazy(() => import('./LocationPicker.jsx'))

// ─── Expanded categories for informal sector ───
const CATS = [
  // Food & Hospitality
 { value: 'restaurant', label: 'Restaurant', emoji: '' },
 { value: 'cafe', label: 'Café / Coffee', emoji: '' },
 { value: 'hotel', label: 'Hotel / Lodge', emoji: '' },
 { value: 'bar', label: 'Bar / Lounge', emoji: '' },
 { value: 'nightlife', label: 'Nightlife / Club', emoji: '' },
  // Shopping & Markets
 { value: 'shopping', label: 'Shopping / Retail', emoji: '' },
 { value: 'market', label: 'Market', emoji: '' },
 { value: 'fashion', label: 'Fashion / Clothing', emoji: '' },
 { value: 'arts-crafts', label: 'Arts & Crafts', emoji: '' },
  // Tourism & Culture
 { value: 'attraction', label: 'Attraction / Landmark', emoji: '' },
 { value: 'park', label: 'Park / Nature', emoji: '' },
 { value: 'culture', label: 'Culture / Museum', emoji: '' },
 { value: 'heritage', label: 'Heritage Site', emoji: '' },
 { value: 'beach', label: 'Beach', emoji: '' },
  { value: 'experience', label: 'Experience / Activity', emoji: '' },
 { value: 'event', label: 'Events / Venue', emoji: '' },
 { value: 'art', label: 'Art / Gallery', emoji: '' },
  // Services & Informal Sector
 { value: 'artisan', label: 'Artisan / Craftsperson', emoji: '' },
 { value: 'handyman', label: 'Artisan / Repairs', emoji: '' },
 { value: 'tour-guide', label: 'Tour Guide', emoji: '' },
 { value: 'trader', label: 'Trader / Vendor', emoji: '' },
 { value: 'tailor', label: 'Tailor / Seamstress', emoji: '' },
 { value: 'salon', label: 'Salon / Barber', emoji: '' },
 { value: 'wigs', label: 'Wigs / Hair', emoji: '' },
 { value: 'photography', label: 'Photography / Video', emoji: '' },
 { value: 'logistics', label: 'Logistics / Delivery', emoji: '' },
 { value: 'transport', label: 'Transport / Driver', emoji: '' },
 { value: 'cleaning', label: 'Cleaning / Laundry', emoji: '' },
 { value: 'catering', label: 'Catering / Food Service', emoji: '' },
  // Professional
 { value: 'tech', label: 'Tech / Digital', emoji: '' },
 { value: 'coworking', label: 'Coworking Space', emoji: '' },
 { value: 'education', label: 'Education / Tutoring', emoji: '' },
 { value: 'healthcare', label: 'Healthcare / Clinic', emoji: '' },
 { value: 'fitness', label: 'Fitness / Gym', emoji: '' },
 { value: 'spa', label: 'Spa / Wellness', emoji: '' },
 { value: 'real-estate', label: 'Real Estate', emoji: '' },
 { value: 'entertainment', label: 'Entertainment', emoji: '' },
 { value: 'services', label: 'Other Services', emoji: '' },
  // Custom
 { value: '__custom__', label: 'Other (type your own)', emoji: '' },
]

// ─── Handyman trade categories ───
const TRADES = [
 { value: 'plumber', label: 'Plumber', emoji: '' },
 { value: 'electrician', label: 'Electrician', emoji: '' },
 { value: 'carpenter', label: 'Carpenter', emoji: '' },
 { value: 'painter', label: 'Painter', emoji: '' },
 { value: 'welder', label: 'Welder', emoji: '' },
 { value: 'mechanic', label: 'Mechanic', emoji: '' },
 { value: 'tailor', label: 'Tailor / Seamstress', emoji: '' },
 { value: 'wig-maker', label: 'Wig Maker / Hair', emoji: '' },
 { value: 'bricklayer', label: 'Bricklayer / Mason', emoji: '' },
 { value: 'tiler', label: 'Tiler', emoji: '' },
 { value: 'ac-technician', label: 'AC / Refrigerator', emoji: '' },
 { value: 'generator-repairer', label: 'Generator Repairer', emoji: '' },
 { value: 'vulcanizer', label: 'Vulcanizer', emoji: '' },
 { value: 'barber', label: 'Barber / Hairstylist', emoji: '' },
 { value: 'phone-repairer', label: 'Phone / Laptop', emoji: '' },
 { value: 'cobbler', label: 'Cobbler', emoji: '' },
 { value: 'furniture-maker', label: 'Furniture Maker', emoji: '' },
 { value: 'interior-decorator', label: 'POP / Interior', emoji: '' },
 { value: 'pest-control', label: 'Pest Control', emoji: '' },
 { value: 'arts-crafts', label: 'Arts & Crafts', emoji: '' },
 { value: '__custom__', label: 'Other (type your own)', emoji: '' },
]

const PRICE_OPTIONS = [
  { value: '₦', label: '₦: Budget' },
  { value: '₦5,000', label: '₦5,000: Mid-range' },
  { value: '₦15,000', label: '₦15,000: Premium' },
  { value: '₦30,000', label: '₦30,000: Luxury' },
]

const BUSINESS_STEPS = [
 { id: 'info', title: 'Shop Details', emoji: '', desc: 'Tell us about your shop' },
 { id: 'media', title: 'Photos & Logo', emoji: '', desc: 'Show off your shop' },
 { id: 'contact', title: 'Contact', emoji: '', desc: 'How can customers reach you?' },
 { id: 'details', title: 'Details', emoji: '', desc: 'Hours and description' },
 { id: 'review', title: 'Review', emoji: '', desc: 'Preview and submit' },
]

// Drafts: everything typed and uploaded is kept on this phone until the listing is sent,
// so leaving the page or the app never loses progress.
const draftKey = (uid, editId) => `wanda_listing_draft_${uid}_${editId || 'new'}`
const readDraft = (key) => { try { return JSON.parse(localStorage.getItem(key) || 'null') } catch { return null } }
const MAX_PHOTOS = 10

const HANDYMAN_STEPS = [
 { id: 'info', title: 'Shop Details', emoji: '', desc: 'Tell us about your shop' },
 { id: 'media', title: 'Photos', emoji: '', desc: 'Show off your work' },
 { id: 'contact', title: 'Contact', emoji: '', desc: 'How can customers reach you?' },
 { id: 'details', title: 'Details', emoji: '', desc: 'Experience and description' },
 { id: 'review', title: 'Review', emoji: '', desc: 'Preview and submit' },
]

export default function ListBusiness({ embedded = false }) {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(Boolean(supabase))
  const [step, setStep] = useState(0)
  const [animDir, setAnimDir] = useState('next') // 'next' | 'prev'

  // ── Edit mode ──
  const editId = searchParams.get('edit') || null
  const isEditMode = Boolean(editId)
  const [editLoading, setEditLoading] = useState(isEditMode)

  // Listing type: 'business' or 'handyman'
  const [listingType, setListingType] = useState(() => searchParams.get('type') || 'business')
  const STEPS = listingType === 'handyman' ? HANDYMAN_STEPS : BUSINESS_STEPS

  const [form, setForm] = useState({
    name: '', category: '', subcategory: '', area: '', address: '', lat: null, lng: null,
    phone: '', whatsapp: '', website: '', instagram: '',
    hours: '', priceRange: '', description: '',
    products: [''], // array of product/service strings
    // Handyman fields
    trade: '', experienceYears: '', serviceAreas: [''],
  })

  // Registered business / brand (CAC), see BrandSection
  // a brand is verified by its registration number (RC, BN, IT) or, without one, by the owner's ID
  const [brand, setBrand] = useState({ isBrand: searchParams.get('brand') === '1', method: 'registration', cacType: 'RC', cacNumber: '', idType: 'nin', idNumber: '', docUrl: null, coverUrl: null, catalog: [] })
  const [brandStatus, setBrandStatus] = useState('none')
  // Wanda only sells and promotes things made in Nigeria or by Nigerians: every shop confirms it
  const [madeInNigeria, setMadeInNigeria] = useState(false)
  const [developerCode, setDeveloperCode] = useState(() => savedDeveloperCode())

  // Custom category/trade input for when user picks "Other"
  const [customCategory, setCustomCategory] = useState('')
  const [customTrade, setCustomTrade] = useState('')

  // Logo and photos upload as soon as they're picked; only their links are kept (and saved in the draft)
  const [logoUrl, setLogoUrl] = useState(null)
  const [logoBusy, setLogoBusy] = useState(false)
  const logoInputRef = useRef(null)
  const [photos, setPhotos] = useState([]) // [{ id, url } | { id, preview, busy: true }]
  const photoInputRef = useRef(null)
  const [draftNote, setDraftNote] = useState(null) // 'restored' | 'saved'
  const restored = useRef(false)
  const [draftReady, setDraftReady] = useState(false)
  const [touched, setTouched] = useState(false)
  // Address ⇄ map: a pin fills in the address (unless they typed their own); a typed address moves the pin
  const autoAddr = useRef('') // the last address we filled in ourselves (safe to replace)
  const autoArea = useRef('')
  const geoAbort = useRef(null)
  const typeTimer = useRef(null)
  const [suggestions, setSuggestions] = useState([])
  const [geoNote, setGeoNote] = useState('')
  const [undoAddr, setUndoAddr] = useState(null) // what they had typed before the pin replaced it
  const baseline = useRef(null) // the form as it opened: nothing is saved until it changes

  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [uploadProgress, setUploadProgress] = useState('')

  // ─── Check auth on mount ───
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s)
      setAuthLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      setAuthLoading(false)
    })
    return () => subscription.unsubscribe()
  }, [])

  // ─── Fetch existing listing for edit mode ───
  useEffect(() => {
    if (!editId || !supabase || !session) return
    async function fetchListing() {
      setEditLoading(true)
      try {
        const { data, error: fetchErr } = await supabase
          .from('business_listings')
          .select('*')
          .eq('id', editId)
          .single()
        if (fetchErr) throw fetchErr
        // Ownership check
        if (data.submitted_by !== session.user.id) {
          setError('You can only edit your own listings.')
          setEditLoading(false)
          return
        }
        // Parse arrays
        let photos = data.photos || []
        if (typeof photos === 'string') try { photos = JSON.parse(photos) } catch { photos = [] }
        let products = data.products || ['']
        if (typeof products === 'string') try { products = JSON.parse(products) } catch { products = [''] }
        if (!Array.isArray(products) || products.length === 0) products = ['']
        let serviceAreas = data.service_areas || ['']
        if (typeof serviceAreas === 'string') try { serviceAreas = JSON.parse(serviceAreas) } catch { serviceAreas = [''] }
        if (!Array.isArray(serviceAreas) || serviceAreas.length === 0) serviceAreas = ['']

        // Set listing type
        setListingType(data.listing_type || 'business')

        // Check if category is custom (not in CATS list)
        const isCustomCat = data.category && !CATS.find(c => c.value === data.category) && data.category !== 'handyman'
        if (isCustomCat) {
          setCustomCategory(data.category)
        }
        const isCustomTrade = data.trade && !TRADES.find(t => t.value === data.trade)
        if (isCustomTrade) {
          setCustomTrade(data.trade)
        }

        setForm({
          name: data.name || '',
          category: isCustomCat ? '__custom__' : (data.category || ''),
          subcategory: data.subcategory || '',
          area: data.area || '',
          address: data.address || '',
          lat: data.lat ?? null,
          lng: data.lng ?? null,
          phone: data.phone || '',
          whatsapp: data.whatsapp || '',
          website: data.website || '',
          instagram: data.instagram || '',
          hours: data.hours || '',
          priceRange: data.price_range || '',
          description: data.description || '',
          products,
          trade: isCustomTrade ? '__custom__' : (data.trade || ''),
          experienceYears: data.experience_years ? String(data.experience_years) : '',
          serviceAreas,
        })

        if (data.made_in_nigeria) setMadeInNigeria(true)
        // Brand fields (present once business-plans.sql has run)
        if (data.brand_status) setBrandStatus(data.brand_status)
        if (data.cac_number || data.verified_brand || data.cover_url || data.catalog || data.brand_method) {
          const m = String(data.cac_number || '').match(/^(RC|BN|IT)?(\d+)$/)
          setBrand((b) => ({
            ...b, isBrand: true, cacType: m?.[1] || 'RC', cacNumber: m?.[2] || '', docUrl: data.cac_doc_url || null,
            method: data.brand_method === 'identity' ? 'identity' : 'registration', idType: data.brand_id_type || 'nin',
            coverUrl: data.cover_url || null,
            catalog: Array.isArray(data.catalog) ? data.catalog.map((c) => ({ name: c.name || '', price: c.price ? String(c.price) : '' })) : [],
          }))
        }

        // Set existing media previews
        if (data.logo_url) setLogoUrl(data.logo_url)
        if (photos.length > 0) setPhotos(photos.map((url, i) => ({ id: `p${i}`, url })))
      } catch (err) {
        setError(err.message || 'Failed to load listing for editing.')
      }
      setEditLoading(false)
    }
    fetchListing()
  }, [editId, session])

  // Opened from "Registered business or brand?" on the shop page: jump to that section
  const wantsBrand = searchParams.get('brand') === '1'
  useEffect(() => {
    if (!wantsBrand || editLoading) return
    const t = setTimeout(() => document.getElementById('brand')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200)
    return () => clearTimeout(t)
  }, [wantsBrand, editLoading])

  // Bring back a saved draft once we know who's signed in (and, when editing, after the listing loads)
  const uid = session?.user?.id
  useEffect(() => {
    if (!uid || editLoading || restored.current) return
    restored.current = true
    const local = readDraft(draftKey(uid, editId))
    let live = true
    const apply = (d) => {
    if (d.form) setForm((f) => ({ ...f, ...d.form }))
    if (d.brand) setBrand((b) => ({ ...b, ...d.brand, docBusy: false, coverBusy: false }))
    if (d.listingType) setListingType(d.listingType)
    if (typeof d.customCategory === 'string') setCustomCategory(d.customCategory)
    if (typeof d.customTrade === 'string') setCustomTrade(d.customTrade)
    if (d.logoUrl !== undefined) setLogoUrl(d.logoUrl)
    if (Array.isArray(d.photos)) setPhotos(d.photos.map((url, i) => ({ id: `d${i}`, url })))
    if (Number.isInteger(d.step)) setStep(Math.min(d.step, 4))
    setDraftNote('restored')
    }
    Promise.resolve().then(() => { if (local) apply(local); setDraftReady(true) })
    // the account's copy, when it's newer than this phone's
    loadAccountDraft('listing', editId || '').then((r) => { if (live && r?.form && (!local || (local.at || 0) < r.at)) apply(r) }).catch(() => {})
    return () => { live = false }
  }, [uid, editLoading, editId])

  // the account copy: kept fresh as they type and when they leave the app
  const listingStarted = draftReady && !done && !!uid && (isEditMode ? touched || draftNote === 'restored' : !!(form.name || form.description || step))
  const brandKept = { ...brand, docBusy: undefined, coverBusy: undefined }
  const saveNow = useAccountDraft('listing', editId || '', listingStarted
    ? { form, brand: brandKept, listingType, customCategory, customTrade, logoUrl, photos: photos.filter((p) => p.url).map((p) => p.url), step }
    : null, form.name || 'Your listing')
  async function later() {
    if (!listingStarted) { toast('Nothing to save yet'); return }
    const ok = await saveNow()
    toast(ok ? 'Saved. Continue anytime from your dashboard.' : 'Saved on this phone. Open the form again to continue.')
    navigate('/dashboard?tab=listings')
  }

  // Save the draft on every change
  useEffect(() => {
    if (!uid || !restored.current || done) return
    const brandSaved = { ...brand }
    delete brandSaved.docBusy; delete brandSaved.coverBusy
    const data = JSON.stringify({ form, brand: brandSaved, listingType, customCategory, customTrade, logoUrl, photos: photos.filter((p) => p.url).map((p) => p.url), step })
    if (baseline.current === null) baseline.current = data
    if (data === baseline.current) return
    try { localStorage.setItem(draftKey(uid, editId), JSON.stringify({ ...JSON.parse(data), at: Date.now() })) } catch { /* storage full or blocked */ }
  }, [uid, editId, form, brand, listingType, customCategory, customTrade, logoUrl, photos, step, done])

  function startOver() {
    if (!window.confirm(isEditMode ? 'Discard your unsaved changes?' : 'Clear this form and start again?')) return
    try { localStorage.removeItem(draftKey(uid, editId)) } catch { /* blocked */ }
    clearAccountDraft('listing', editId || '').finally(() => window.location.reload())
  }

  // each new step starts at the top
  useEffect(() => { if (restored.current) window.scrollTo({ top: 0, behavior: 'smooth' }) }, [step])

  function update(field, value) {
    setTouched(true)
    setForm(prev => ({ ...prev, [field]: value }))
  }

  function newLookup() {
    geoAbort.current?.abort()
    geoAbort.current = new AbortController()
    return geoAbort.current.signal
  }

  // the pin moved (tap, drag or my location): look up the address there
  async function onPin({ lat, lng }, how) {
    clearTimeout(typeTimer.current)
    setForm((prev) => ({ ...prev, lat, lng }))
    setSuggestions([])
    setUndoAddr(null)
    if (how === 'clear' || lat == null) { setGeoNote(''); return }
    setGeoNote('Finding the address…')
    const signal = newLookup()
    const d = await reverseGeocode(lat, lng, signal)
    if (signal.aborted) return // the pin moved again
    if (!d?.address) { setGeoNote('Pin set. Type the address above.'); return }
    const typed = form.address.trim() && form.address !== autoAddr.current ? form.address : null
    autoAddr.current = d.address
    setForm((prev) => {
      const ownArea = prev.area.trim() && prev.area !== autoArea.current
      if (!ownArea && d.area) autoArea.current = d.area
      return { ...prev, address: d.address, area: ownArea ? prev.area : d.area || prev.area }
    })
    setUndoAddr(typed && typed !== d.address ? typed : null)
    setGeoNote('Address matches the pin.')
  }

  // typing an address: suggest matches and move the pin to the best one
  function onAddressType(v) {
    update('address', v)
    setUndoAddr(null)
    clearTimeout(typeTimer.current)
    if (v.trim().length < 4) { setSuggestions([]); setGeoNote(''); return }
    const area = form.area.trim()
    const q = area && !v.toLowerCase().includes(area.toLowerCase()) ? `${v}, ${area}` : v
    setGeoNote('Finding it on the map…')
    typeTimer.current = setTimeout(async () => {
      const signal = newLookup()
      const found = await searchAddress(q, { signal })
      if (signal.aborted) return // they typed or pasted again: that search answers instead
      setSuggestions(found)
      if (found[0]) {
        setForm((prev) => {
          const ownArea = prev.area.trim() && prev.area !== autoArea.current
          if (!ownArea && found[0].area) autoArea.current = found[0].area
          return { ...prev, lat: found[0].lat, lng: found[0].lng, area: ownArea ? prev.area : found[0].area || prev.area }
        })
        setGeoNote(found.approx
          ? `Pin placed near ${found.matched.split(',')[0]}. Drag it to the exact spot.`
          : 'Pin moved to your address. Pick a match or drag the pin to the exact spot.')
      } else setGeoNote('Not found on the map. Tap the map to place the pin.')
    }, 450)
  }

  function pickSuggestion(s) {
    setForm((prev) => {
      const ownArea = prev.area.trim() && prev.area !== autoArea.current
      if (!ownArea && s.area) autoArea.current = s.area
      return { ...prev, address: s.label, lat: s.lat, lng: s.lng, area: ownArea ? prev.area : s.area || prev.area }
    })
    setSuggestions([])
    setUndoAddr(null)
    setGeoNote('Address matches the pin.')
  }

  // ─── Product handlers ───
  function addProduct() {
    if (form.products.length >= 10) return
    setForm(prev => ({ ...prev, products: [...prev.products, ''] }))
  }
  function updateProduct(idx, value) {
    setForm(prev => {
      const products = [...prev.products]
      products[idx] = value
      return { ...prev, products }
    })
  }
  function removeProduct(idx) {
    if (form.products.length <= 1) return
    setForm(prev => ({ ...prev, products: prev.products.filter((_, i) => i !== idx) }))
  }

  // ─── Service area handlers (handyman) ───
  function addServiceArea() {
    if (form.serviceAreas.length >= 5) return
    setForm(prev => ({ ...prev, serviceAreas: [...prev.serviceAreas, ''] }))
  }
  function updateServiceArea(idx, value) {
    setForm(prev => {
      const serviceAreas = [...prev.serviceAreas]
      serviceAreas[idx] = value
      return { ...prev, serviceAreas }
    })
  }
  function removeServiceArea(idx) {
    if (form.serviceAreas.length <= 1) return
    setForm(prev => ({ ...prev, serviceAreas: prev.serviceAreas.filter((_, i) => i !== idx) }))
  }

  const isPicture = (f) => (f.type || '').startsWith('image/') || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name || '')

  // ─── Logo: edit (fit the whole logo in the circle), then upload straight away ───
  async function pickLogo(file) {
    if (!file) return
    if (!isPicture(file)) { setError('Choose a picture for your logo (JPG or PNG).'); return }
    const edited = await editImage(file, { title: 'Your logo', ratios: ['1:1'], ratio: '1:1', fit: true, round: true, background: '#ffffff', maxSize: 640 })
    if (!edited) return
    setError(''); setLogoBusy(true)
    try { setLogoUrl(await uploadBusinessFile(edited, 'logo')) } catch (e) { setError(uploadError(e)) }
    setLogoBusy(false)
  }

  // ─── Photos: upload each as soon as it's picked ───
  async function uploadPhoto(file, id, preview) {
    try {
      const url = await uploadBusinessFile(file, 'photo')
      setPhotos((ps) => ps.map((p) => (p.id === id ? { id, url } : p)))
    } catch (e) {
      setPhotos((ps) => ps.filter((p) => p.id !== id))
      setError(uploadError(e))
    }
    if (preview) setTimeout(() => URL.revokeObjectURL(preview), 1000)
  }
  function pickPhotos(list) {
    const files = Array.from(list || []).filter(isPicture)
    if (!files.length) { if (list?.length) setError('Only pictures can be added here.'); return }
    const room = MAX_PHOTOS - photos.length
    if (room <= 0) { setError(`Up to ${MAX_PHOTOS} photos.`); return }
    setError(files.length > room ? `Up to ${MAX_PHOTOS} photos. The first ${room} were added.` : '')
    const adds = files.slice(0, room).map((f) => ({ id: `n${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, preview: URL.createObjectURL(f), busy: true, file: f }))
    setPhotos((ps) => [...ps, ...adds.map((a) => ({ id: a.id, preview: a.preview, busy: true }))])
    adds.forEach((a) => uploadPhoto(a.file, a.id, a.preview))
  }
  async function editPhoto(i) {
    const p = photos[i]
    if (!p?.url) return
    try {
      const blob = await fetch(p.url).then((r) => r.blob())
      const edited = await editImage(new File([blob], 'photo.jpg', { type: blob.type || 'image/jpeg' }), { title: 'Edit photo', ratios: ['original', '1:1', '4:5', '4:3', '16:9'] })
      if (!edited) return
      const id = `e${Date.now()}`
      const preview = URL.createObjectURL(edited)
      setPhotos((ps) => ps.map((x, k) => (k === i ? { id, preview, busy: true } : x)))
      uploadPhoto(edited, id, preview)
    } catch { setError('That photo couldn’t be opened for editing.') }
  }
  function removePhoto(index) {
    setPhotos((ps) => ps.filter((_, i) => i !== index))
  }
  function movePhoto(index) {
    if (index === 0) return
    setPhotos((ps) => { const n = [...ps]; const [p] = n.splice(index, 1); n.unshift(p); return n })
  }

  // ─── Brand papers: the certificate goes to private storage, the cover is public ───
  async function pickDoc(file) {
    setError(''); setBrand((b) => ({ ...b, docBusy: true }))
    try {
      let docUrl
      try { docUrl = await uploadPrivateDoc(uid, file, 'cac') } catch (e) {
        // before the 18 October storage update there's no private bucket: pictures can still go up
        if (/set up/i.test(e.message) && isPicture(file)) docUrl = await uploadBusinessFile(file, 'cac')
        else throw e
      }
      setBrand((b) => ({ ...b, docUrl, docBusy: false }))
    } catch (e) { setError(e.message.startsWith('Upload') || e.message.includes(' ') ? e.message : uploadError(e)); setBrand((b) => ({ ...b, docBusy: false })) }
  }
  async function pickCover(file) {
    if (!isPicture(file)) { setError('Choose a picture for the cover.'); return }
    const edited = await editImage(file, { title: 'Brand cover', ratios: ['16:9', '3:1'], ratio: '16:9' })
    if (!edited) return
    setError(''); setBrand((b) => ({ ...b, coverBusy: true }))
    try { const coverUrl = await uploadBusinessFile(edited, 'cover'); setBrand((b) => ({ ...b, coverUrl, coverBusy: false })) }
    catch (e) { setError(uploadError(e)); setBrand((b) => ({ ...b, coverBusy: false })) }
  }

  // ─── Navigation ───
  function goNext() {
    if (step === 0 && listingType === 'business' && brand.isBrand && brandStatus !== 'approved') {
      if (brand.docBusy) { setError('Your document is still uploading. One moment.'); return }
      if (brand.method === 'registration') {
        if (brand.cacNumber.length < 4) { setError('Enter your registration number.'); return }
      } else {
        const ok = { nin: /^\d{11}$/, passport: /^[A-Z]\d{8}$/i, drivers_licence: /^[A-Z0-9]{6,20}$/i, voters_card: /^[A-Z0-9]{8,23}$/i }[brand.idType]
        if (!ok?.test(brand.idNumber.replace(/\s/g, ''))) { setError(brand.idType === 'nin' ? 'Your NIN is 11 digits.' : brand.idType === 'passport' ? 'A Nigerian passport number is a letter and 8 digits, e.g. A12345678.' : 'Check the ID number.'); return }
      }
    }
    if (step === 0) {
      if (!form.name.trim() || !form.area.trim()) {
        setError('Please fill in your name and area.')
        return
      }
      if (listingType === 'business' && !form.category) {
        setError('Please select a category.')
        return
      }
      if (listingType === 'handyman' && !form.trade) {
        setError('Please select your trade.')
        return
      }
    }
    // Require at least 1 photo on the media step
    if (step === 1) {
      if (logoBusy || photos.some((p) => p.busy)) { setError('Your photos are still uploading. One moment.'); return }
      if (!photos.some((p) => p.url)) {
        setError('Please upload at least 1 photo of your business. Good photos help customers find you!')
        return
      }
    }
    setError('')
    setAnimDir('next')
    setStep(s => Math.min(s + 1, STEPS.length - 1))
  }

  function goBack() {
    setError('')
    setAnimDir('prev')
    setStep(s => Math.max(s - 1, 0))
  }

  // ─── Submit ───
  async function handleSubmit() {
    if (!supabase) { setError('Service unavailable.'); return }
    setSubmitting(true)
    setError('')
    setUploadProgress('')

    try {
      if (!madeInNigeria) throw new Error('Confirm that what you sell is made in Nigeria or by Nigerians. Wanda only lists Nigerian-made products, services and crafts.')
      if (logoBusy || photos.some((p) => p.busy) || brand.docBusy || brand.coverBusy) throw new Error('Uploads are still finishing. Try again in a moment.')
      // everything was uploaded when it was picked
      const photoUrls = photos.filter((p) => p.url).map((p) => p.url)

      // Brand documents and cover
      let brandFields = null
      if (listingType === 'business' && (brand.isBrand || brandStatus === 'approved')) {
        const docUrl = brand.docUrl, coverUrl = brand.coverUrl
        // the catalogue (with photos) is managed on the shop page, not here
        brandFields = { cover_url: coverUrl || null }
        if (brandStatus !== 'approved') {
          const byId = brand.method === 'identity'
          // the full ID number is never stored: only sent once to the check, and its last 4 kept
          Object.assign(brandFields, {
            cac_number: byId ? null : `${brand.cacType}${brand.cacNumber}`, cac_doc_url: docUrl || null, brand_status: 'pending',
            brand_method: brand.method, brand_id_type: byId ? brand.idType : null, brand_id_last4: byId ? brand.idNumber.replace(/\s/g, '').slice(-4) : null,
          })
        }
      }

      setUploadProgress(isEditMode ? 'Saving changes...' : 'Submitting listing...')

      const products = form.products.map(p => p.trim()).filter(Boolean)
      const serviceAreas = form.serviceAreas.map(a => a.trim()).filter(Boolean)

      const rowData = {
        listing_type: listingType,
        name: form.name.trim(),
        category: listingType === 'handyman' ? 'handyman' : (form.category === '__custom__' ? customCategory.trim() : form.category),
        subcategory: form.subcategory.trim() || null,
        area: form.area.trim(),
        address: form.address.trim() || null,
        phone: form.phone.trim() || null,
        whatsapp: form.whatsapp.trim() || null,
        website: form.website.trim() || null,
        instagram: form.instagram.trim() || null,
        hours: form.hours.trim() || null,
        price_range: form.priceRange || null,
        description: form.description.trim() || null,
        logo_url: logoUrl || null,
        photos: photoUrls.length > 0 ? photoUrls : null,
        products: products.length > 0 ? products : null,
        // Handyman-specific fields
        trade: listingType === 'handyman' ? (form.trade === '__custom__' ? customTrade.trim() : form.trade) : null,
        experience_years: listingType === 'handyman' && form.experienceYears ? parseInt(form.experienceYears, 10) : null,
        service_areas: serviceAreas.length > 0 ? serviceAreas : null,
        made_in_nigeria: true,
      }
      if (Number.isFinite(form.lat) && Number.isFinite(form.lng)) { rowData.lat = form.lat; rowData.lng = form.lng }
      if (brandFields) Object.assign(rowData, brandFields)
      // until the location columns exist in the database, save everything else
      const withoutLocation = (e) => e && /column .*(lat|lng)|'(lat|lng)' column/i.test(e.message || '') && ('lat' in rowData)
      // before business-plans.sql runs there are no brand columns: save the listing, keep the brand for later
      const BRAND_COLS = ['cac_number', 'cac_doc_url', 'brand_status', 'cover_url', 'catalog', 'brand_method', 'brand_id_type', 'brand_id_last4']
      const withoutBrand = (e) => e && /cac_|brand_status|brand_method|brand_id|cover_url|catalog|made_in_nigeria/i.test(e.message || '') && [...BRAND_COLS, 'made_in_nigeria'].some((c) => c in rowData)
      const dropBrand = () => [...BRAND_COLS, 'made_in_nigeria'].forEach((c) => delete rowData[c])

      if (isEditMode) {
        // Update existing listing (keep status as-is)
        const save = (row) => supabase
          .from('business_listings')
          .update(row)
          .eq('id', editId)
          .eq('submitted_by', session?.user?.id) // ownership guard
          .select('id')
        let { data: saved, error: updateError } = await save(rowData)
        if (withoutLocation(updateError)) { delete rowData.lat; delete rowData.lng; ({ data: saved, error: updateError } = await save(rowData)) }
        if (withoutBrand(updateError)) { dropBrand(); ({ data: saved, error: updateError } = await save(rowData)) }
        if (updateError) throw new Error(updateError.message || 'Failed to update.')
        // nothing changed: the listing isn't this account's
        if (!saved?.length) throw new Error('Only the account that listed this business can change it. Sign in with that account and try again.')
      } else {
        // Insert new listing
        rowData.status = 'pending'
        rowData.submitted_by = session?.user?.id || null
        const save = (row) => supabase.from('business_listings').insert([row]).select('id').single()
        let { data: made, error: insertError } = await save(rowData)
        if (withoutLocation(insertError)) { delete rowData.lat; delete rowData.lng; ({ data: made, error: insertError } = await save(rowData)) }
        if (withoutBrand(insertError)) { dropBrand(); ({ data: made, error: insertError } = await save(rowData)) }
        if (insertError) throw new Error(insertError.message || 'Failed to submit.')
        // brought by a business developer: link the shop to them (never stops the listing)
        if (made?.id && developerCode) await claimDeveloper('listing', made.id, developerCode)
      }

      // If user added a custom category, save it so it appears for others
      const finalCat = rowData.category
      if (form.category === '__custom__' && finalCat) {
        supabase.from('business_categories').upsert({ name: finalCat }, { onConflict: 'name' }).then(() => {})
      }
      if (listingType === 'handyman' && form.trade === '__custom__' && customTrade.trim()) {
        supabase.from('business_categories').upsert({ name: customTrade.trim(), type: 'trade' }, { onConflict: 'name' }).then(() => {})
      }

      try { localStorage.removeItem(draftKey(uid, editId)) } catch { /* blocked */ }
      clearAccountDraft('listing', editId || '').catch(() => {})
      setDone(true)
    } catch (err) {
      setError(saveError(err, isEditMode ? 'Your changes' : 'Your listing'))
    }
    setSubmitting(false)
    setUploadProgress('')
  }

  // ═══ SUCCESS ═══
  if (done) {
    return (
      <section className="lb-form-page">
        <div className="lb-success">
        <span className="lb-success-icon"><CheckmarkCircleFilled /></span>
          <h2>{isEditMode ? 'Listing updated!' : 'Listing submitted!'}</h2>
          {brand.isBrand && brandStatus !== 'approved' && (
            <p className="lb-brand-result">Your brand details are saved. Get your gold mark and brand page from your shop page: ₦5,000 a month, cancel anytime.</p>
          )}
          <p>{isEditMode
            ? "Your changes have been saved. They're live now!"
            : "We'll review your business and add it to Wanda within 24-48 hours."
          }</p>
          <div className="lb-success-actions">
            {isEditMode && editId ? (
              <Link to={`/business/${editId}`} className="lb-back-link">View my listing →</Link>
            ) : (
              <Link to="/explore" className="lb-back-link">Browse directory →</Link>
            )}
            {!isEditMode && (
              <button className="lb-another-btn" onClick={() => {
                setDone(false); setStep(0)
                setForm({ name: '', category: '', subcategory: '', area: '', address: '', lat: null, lng: null, phone: '', whatsapp: '', website: '', instagram: '', hours: '', priceRange: '', description: '', products: [''], trade: '', experienceYears: '', serviceAreas: [''] })
                setListingType('business')
                setLogoUrl(null); setPhotos([])
              }}>Submit another listing</button>
            )}
          </div>
        </div>
      </section>
    )
  }

  // ═══ EDIT LOADING ═══
  if (editLoading) {
    return (
      <section className="lb-form-page">
        <div className="lb-auth-prompt">
          <div className="lb-spinner" />
          <p style={{ color: 'var(--text-secondary)' }}>Loading your listing...</p>
        </div>
      </section>
    )
  }

  // ═══ AUTH LOADING ═══
  if (authLoading) {
    return (
      <section className="lb-form-page">
        <div className="lb-auth-prompt">
          <div className="lb-spinner" />
          <p style={{ color: 'var(--text-secondary)' }}>Loading...</p>
        </div>
      </section>
    )
  }

  // ═══ NOT LOGGED IN ═══
  if (!session) {
    return (
      <section className="lb-form-page">
        <div className="lb-auth-prompt">
          <div className="lb-auth-icon"><StoreMicrosoftRegular /></div>
          <h2>Sign in to list your business</h2>
          <p>Create a free account to submit your business listing, upload your logo, and add photos.</p>
          <Link to="/auth?redirect=/list-your-business/form" className="lb-submit" style={{ textDecoration: 'none', textAlign: 'center', display: 'block' }}>
            Sign In / Sign Up
          </Link>
          <p className="lb-note" style={{ marginTop: '1rem' }}>
            It only takes 30 seconds. Your listing will be reviewed within 24-48 hours.
          </p>
        </div>
      </section>
    )
  }

  // ═══ WIZARD ═══
  const catObj = CATS.find(c => c.value === form.category)
  const tradeObj = TRADES.find(t => t.value === form.trade)

  return (
    <section className="lb-form-page">
      <div className="lb-form-header">
        {!embedded && <Link to="/list-your-business" className="lb-backlink"><ArrowLeftRegular /> Back</Link>}
        <h1>{listingType === 'handyman' ? 'List your trade' : 'List your business'}</h1>
        <p>Get found by people across Nigeria, then chat and get paid on Wanda. Listing is free; once approved, your shop goes live.</p>
      </div>

      {/* ─── Progress Bar ─── */}
      <div className="sf-progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step].title}`}>
        <span>Step {step + 1} of {STEPS.length}</span>
        <div className="sf-bar"><i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
      </div>

      {draftNote === 'restored' && (
        <div className="lb-draft">
          <CheckmarkCircleFilled />
          <span>{isEditMode ? 'We kept your unsaved changes.' : 'Welcome back. Your draft is just as you left it.'}</span>
          <button type="button" onClick={startOver}>{isEditMode ? 'Discard' : 'Start over'}</button>
        </div>
      )}
      {error && <div className="lb-error" role="alert">{error}</div>}

      {/* ─── Step Content ─── */}
      <div className={`lb-step-content lb-anim-${animDir}`} key={`${listingType}-${step}`}>
        <div className="lb-step-header">
          <h2 className="lb-step-title">{isEditMode ? `Edit: ${STEPS[step].title}` : STEPS[step].title}</h2>
          <p className="lb-step-desc">{STEPS[step].desc}</p>
        </div>

        {/* ═══ STEP 1: Info ═══ */}
        {step === 0 && (
          <div className="lb-fields">
            {/* Listing type toggle */}
            <div className="lb-type-toggle">
              <button
                type="button"
                className={`lb-type-btn ${listingType === 'business' ? 'active' : ''}`}
                onClick={() => { setListingType('business'); update('trade', '') }}
              >
                <StoreMicrosoftRegular /> Business or shop
              </button>
              <button
                type="button"
                className={`lb-type-btn ${listingType === 'handyman' ? 'active' : ''}`}
                onClick={() => { setListingType('handyman'); update('category', '') }}
              >
                <WrenchRegular /> Artisan
              </button>
            </div>

            <label className="lb-label">
              {listingType === 'handyman' ? 'Your name / business name *' : 'Business name *'}
              <input type="text" value={form.name} onChange={e => update('name', e.target.value)}
                placeholder={listingType === 'handyman' ? 'e.g. Emeka Plumbing, Ade the Electrician' : 'e.g. Mama Cass Restaurant'} />
            </label>

            {/* ── Business-specific fields ── */}
            {listingType === 'business' && (
              <>
                <label className="lb-label">
                  Category *
                  <select className="lb-select"
                    value={form.category}
                    onChange={e => { update('category', e.target.value); if (e.target.value !== '__custom__') setCustomCategory('') }}>
                    <option value="">Select a category</option>
                    {CATS.map(c => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                  {form.category === '__custom__' && (
                    <input type="text" value={customCategory} onChange={e => setCustomCategory(e.target.value)}
                      placeholder="Type your category, e.g. Wigs, Cake Baker, Pet Store..."
                      style={{ marginTop: '0.5rem' }} />
                  )}
                </label>

                <label className="lb-label">
                  Sub-category
                  <input type="text" value={form.subcategory} onChange={e => update('subcategory', e.target.value)}
                    placeholder="e.g. Fine Dining, Boutique" />
                </label>
              </>
            )}

            {/* ── Handyman-specific fields ── */}
            {listingType === 'handyman' && (
              <>
                <label className="lb-label">
                  Your trade *
                  <select className="lb-select"
                    value={form.trade}
                    onChange={e => { update('trade', e.target.value); if (e.target.value !== '__custom__') setCustomTrade('') }}>
                    <option value="">Select your trade</option>
                    {TRADES.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                  {form.trade === '__custom__' && (
                    <input type="text" value={customTrade} onChange={e => setCustomTrade(e.target.value)}
                      placeholder="Type your trade, e.g. Wig Maker, Cake Baker, DJ..."
                      style={{ marginTop: '0.5rem' }} />
                  )}
                </label>

                <label className="lb-label">
                  Years of experience
                  <input type="number" value={form.experienceYears} onChange={e => update('experienceYears', e.target.value)}
                    placeholder="e.g. 5" min="0" max="50" />
                </label>
              </>
            )}

            <div className="lb-row">
              <label className="lb-label">
                Area / Neighborhood *
                <input type="text" value={form.area} onChange={e => update('area', e.target.value)}
                  placeholder="e.g. Victoria Island, Lekki" />
              </label>
              {listingType === 'business' && (
                <label className="lb-label">
                  Price range
                  <select value={form.priceRange} onChange={e => update('priceRange', e.target.value)}>
                    <option value="">Select range</option>
                    {PRICE_OPTIONS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                </label>
              )}
            </div>

            <div className="lb-label lb-addr">
              <label htmlFor="lb-address">Full address</label>
              <input id="lb-address" type="text" value={form.address} autoComplete="street-address"
                onChange={(e) => onAddressType(e.target.value)} onBlur={() => setTimeout(() => setSuggestions([]), 200)}
                placeholder="Type it, or tap the map below and we’ll fill it in" aria-autocomplete="list" aria-expanded={suggestions.length > 0} />
              {suggestions.length > 0 && (
                <ul className="lb-suggest" role="listbox">
                  {suggestions.map((s, i) => (
                    <li key={`${s.lat},${s.lng},${i}`} role="option" aria-selected="false">
                      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pickSuggestion(s)}>
                        <LocationRegular /><span><b>{s.label.split(',')[0]}</b><small>{s.label.split(',').slice(1).join(',').trim()}</small></span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {geoNote && <small className="lb-geo-note">{geoNote}{undoAddr && <> <button type="button" className="lb-geo-undo" onClick={() => { update('address', undoAddr); setUndoAddr(null); setGeoNote('Your address is back.') }}>Undo</button></>}</small>}
            </div>

            <div className="lb-label">
              Pin your exact location <span style={{ fontWeight: 400, opacity: 0.7 }}>(optional: puts you on the Wanda map and in Wanda World)</span>
              <Suspense fallback={<div style={{ height: 240 }} />}>
                <LocationPicker value={{ lat: form.lat, lng: form.lng }} onChange={onPin}
                  hint={listingType === 'handyman' ? 'Tap where your workshop or base is.' : 'Tap where customers can find you.'} />
              </Suspense>
            </div>

            {/* Service areas (handyman) */}
            {listingType === 'handyman' && (
              <div className="lb-products-section">
                <label className="lb-label">Areas you serve</label>
                <p className="lb-products-hint">Add neighborhoods or areas you cover (up to 5)</p>
                {form.serviceAreas.map((area, i) => (
                  <div key={i} className="lb-product-row">
                    <input
                      type="text" value={area}
                      onChange={e => updateServiceArea(i, e.target.value)}
                      placeholder={i === 0 ? 'e.g. Lekki, Victoria Island, Surulere...' : 'Add another area...'}
                      maxLength={40}
                    />
                    {form.serviceAreas.length > 1 && (
 <button type="button" className="lb-product-remove" aria-label="Remove area" onClick={() => removeServiceArea(i)}><DismissRegular /></button>
                    )}
                  </div>
                ))}
                {form.serviceAreas.length < 5 && (
                  <button type="button" className="lb-product-add" onClick={addServiceArea}>
                    + Add {form.serviceAreas.length === 1 && form.serviceAreas[0] === '' ? 'a service area' : 'another area'}
                  </button>
                )}
              </div>
            )}

            {/* Products / Services (business) */}
            {listingType === 'business' && (
              <div className="lb-products-section">
                <label className="lb-label">Products / Services you offer</label>
                <p className="lb-products-hint">Add what you sell or services you provide (up to 10)</p>
                {form.products.map((prod, i) => (
                  <div key={i} className="lb-product-row">
                    <input
                      type="text" value={prod}
                      onChange={e => updateProduct(i, e.target.value)}
                      placeholder={i === 0 ? 'e.g. Jollof Rice, Hair Braiding, Plumbing...' : 'Add another...'}
                      maxLength={60}
                    />
                    {form.products.length > 1 && (
 <button type="button" className="lb-product-remove" aria-label="Remove" onClick={() => removeProduct(i)}><DismissRegular /></button>
                    )}
                  </div>
                ))}
                {form.products.length < 10 && (
                  <button type="button" className="lb-product-add" onClick={addProduct}>
                    + Add {form.products.length === 1 && form.products[0] === '' ? 'a product or service' : 'another'}
                  </button>
                )}
              </div>
            )}

            {listingType === 'business' && <BrandSection brand={brand} setBrand={setBrand} status={brandStatus} onPickDoc={pickDoc} onPickCover={pickCover} />}
          </div>
        )}

        {/* ═══ STEP 2: Logo & Photos ═══ */}
        {step === 1 && (
          <div className="lb-fields">
            <label className="lb-label">{listingType === 'handyman' ? 'Profile picture or logo' : 'Business logo'}</label>
            <div className="lb-logo-row">
              <button type="button" className={`lb-logo-pick ${logoUrl ? 'has' : ''}`} onClick={() => logoInputRef.current?.click()} disabled={logoBusy} aria-label={logoUrl ? 'Change logo' : 'Add logo'}>
                {logoUrl ? <img src={logoUrl} alt="Your logo" /> : <ImageAddRegular />}
                {logoBusy && <span className="lb-busy" aria-hidden="true" />}
              </button>
              <div>
                <b>{logoBusy ? 'Uploading…' : logoUrl ? 'Logo saved' : 'Add your logo'}</b>
                <small>You can move and zoom it so the whole logo fits the circle.</small>
                <div className="lb-logo-actions">
                  <button type="button" className="ui-btn" onClick={() => logoInputRef.current?.click()} disabled={logoBusy}>{logoUrl ? <><EditRegular /> Change</> : <><ImageAddRegular /> Choose</>}</button>
                  {logoUrl && !logoBusy && <button type="button" className="ui-btn" onClick={() => setLogoUrl(null)}>Remove</button>}
                </div>
              </div>
              <input ref={logoInputRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; pickLogo(f) }} />
            </div>

            <label className="lb-label" style={{ marginTop: '1rem' }}>
              Photos * <span className="lb-label-hint">(at least 1, up to {MAX_PHOTOS}; the first is your cover)</span>
            </label>
            <div className="lb-photos-grid">
              {photos.map((p, i) => (
                <div key={p.id} className={`lb-photo-thumb ${p.busy ? 'busy' : ''}`}>
                  <img src={p.url || p.preview} alt={`Photo ${i + 1}`} />
                  {p.busy ? <span className="lb-busy" aria-label="Uploading" /> : (
                    <>
                      {i === 0 ? <em className="lb-cover-tag">Cover</em> : <button type="button" className="lb-photo-btn lb-photo-first" onClick={() => movePhoto(i)}>Make cover</button>}
                      <button type="button" className="lb-photo-btn lb-photo-edit" aria-label={`Edit photo ${i + 1}`} onClick={() => editPhoto(i)}><EditRegular /></button>
                      <button type="button" className="lb-photo-btn lb-photo-del" aria-label={`Remove photo ${i + 1}`} onClick={() => removePhoto(i)}><DismissRegular /></button>
                    </>
                  )}
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <button type="button" className="lb-photo-add" onClick={() => photoInputRef.current?.click()}>
                  <span className="lb-photo-add-icon"><AddRegular /></span>
                  <span className="lb-photo-add-label">Add photos</span>
                </button>
              )}
              <input ref={photoInputRef} type="file" accept="image/*" multiple hidden onChange={(e) => { const fs = e.target.files; pickPhotos(fs); e.target.value = '' }} />
            </div>
            <p className="lb-upload-hint" style={{ marginTop: '0.5rem' }}>
              Photos save as soon as you add them. Show your storefront, products or work.
            </p>
          </div>
        )}

        {/* ═══ STEP 3: Contact ═══ */}
        {step === 2 && (
          <div className="lb-fields">
            <div className="lb-row">
              <label className="lb-label">
                Phone
                <input type="tel" value={form.phone} onChange={e => update('phone', e.target.value)}
                  placeholder="08012345678" />
              </label>
              <label className="lb-label">
                WhatsApp
                <input type="tel" value={form.whatsapp} onChange={e => update('whatsapp', e.target.value)}
                  placeholder="08012345678" />
              </label>
            </div>
            <div className="lb-row">
              <label className="lb-label">
                Website
                <input type="url" value={form.website} onChange={e => update('website', e.target.value)}
                  placeholder="https://..." />
              </label>
              <label className="lb-label">
                Instagram
                <input type="text" value={form.instagram} onChange={e => update('instagram', e.target.value)}
                  placeholder="@yourbusiness" />
              </label>
            </div>
          </div>
        )}

        {/* ═══ STEP 4: Details ═══ */}
        {step === 3 && (
          <div className="lb-fields">
            <label className="lb-label">
              Opening hours
              <input type="text" value={form.hours} onChange={e => update('hours', e.target.value)}
                placeholder="e.g. Mon-Sun 9AM-10PM" />
            </label>
            <label className="lb-label">
              Description
              <textarea value={form.description} onChange={e => update('description', e.target.value)}
                placeholder="Tell visitors what makes your business special (max 300 characters)"
                maxLength={300} rows={5} />
              <span className="lb-char-count">{form.description.length}/300</span>
            </label>
          </div>
        )}

        {/* ═══ STEP 5: Review ═══ */}
        {step === 4 && (
          <div className="lb-review">
            <div className="lb-review-card">
              {/* Gallery preview */}
              {(logoUrl || photos.length > 0) && (
                <div className="lb-review-gallery">
                  {logoUrl && (
                    <div className="lb-review-logo">
                      <img src={logoUrl} alt="Logo" />
                    </div>
                  )}
                  {photos.length > 0 && (
                    <div className="lb-review-photos">
                      {photos.map((p, i) => (
                        <img key={p.id} src={p.url || p.preview} alt={`Photo ${i + 1}`} />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Info */}
              <div className="lb-review-info">
                <div className="lb-review-cat">
                  {listingType === 'handyman' && tradeObj && <span className="lb-review-cat-badge">{tradeObj.emoji} {tradeObj.label}</span>}
                  {listingType === 'business' && catObj && <span className="lb-review-cat-badge">{catObj.emoji} {catObj.label}</span>}
                  {form.priceRange && <span className="lb-review-price">{form.priceRange}</span>}
 {listingType === 'handyman' && <span className="lb-review-cat-badge" style={{ background: 'var(--primary)', color: '#fff' }}>Handyman</span>}
                </div>
                <h3 className="lb-review-name">{form.name || (listingType === 'handyman' ? 'Your Name' : 'Business Name')}</h3>
                {form.subcategory && <p className="lb-review-sub">{form.subcategory}</p>}
 <p className="lb-review-area"><LocationRegular /> {form.area || 'Area'}{form.address ? ` · ${form.address}` : ''}</p>

                {form.description && <p className="lb-review-desc">{form.description}</p>}

                {/* Experience (handyman) */}
                {listingType === 'handyman' && form.experienceYears && (
 <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{form.experienceYears}+ years experience</p>
                )}

                {/* Service areas (handyman) */}
                {listingType === 'handyman' && form.serviceAreas.some(a => a.trim()) && (
                  <div className="lb-review-products">
                    <strong>Areas Served</strong>
                    <div className="lb-review-product-list">
                      {form.serviceAreas.filter(a => a.trim()).map((a, i) => (
 <span key={i} className="lb-review-product-tag">{a.trim()}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Products (business) */}
                {listingType === 'business' && form.products.some(p => p.trim()) && (
                  <div className="lb-review-products">
                    <strong>Products & Services</strong>
                    <div className="lb-review-product-list">
                      {form.products.filter(p => p.trim()).map((p, i) => (
                        <span key={i} className="lb-review-product-tag">{p.trim()}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Contact */}
                <div className="lb-review-contact">
 {form.phone && <div><CallRegular /> {form.phone}</div>}
                  {form.whatsapp && <div><svg width="14" height="14" viewBox="0 0 24 24" fill="#25D366" style={{verticalAlign:'middle',marginRight:'4px'}}><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg> {form.whatsapp}</div>}
 {form.website && <div><GlobeRegular /> {form.website}</div>}
 {form.instagram && <div><CameraRegular /> {form.instagram}</div>}
 {form.hours && <div><ClockRegular /> {form.hours}</div>}
                </div>
              </div>
            </div>

            {uploadProgress && (
              <div className="lb-progress">
                <div className="lb-spinner-small" />
                <span>{uploadProgress}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {step === STEPS.length - 1 && (
        <label className="lb-ng">
          <input type="checkbox" checked={madeInNigeria} onChange={(e) => setMadeInNigeria(e.target.checked)} />
          <span><b>Everything I sell is made in Nigeria or by Nigerians</b><small>Wanda promotes Nigerian-made products, services and crafts. Listings that sell imported goods are removed.</small></span>
        </label>
      )}
      {step === STEPS.length - 1 && !isEditMode && <DeveloperCodeField value={developerCode} onChange={setDeveloperCode} />}

      {/* ─── Navigation ─── */}
      <div className="lb-wizard-nav">
        {step > 0 && (
          <button type="button" className="lb-nav-back" onClick={goBack} disabled={submitting}>
            Back
          </button>
        )}
        <div style={{ flex: 1 }} />
        {listingStarted && <button type="button" className="lb-nav-later" onClick={later} disabled={submitting}><SaveRegular /> Save for later</button>}
        {step < STEPS.length - 1 ? (
          <button type="button" className="lb-nav-next" onClick={goNext}>
            Continue
          </button>
        ) : (
          <button type="button" className="lb-submit" onClick={handleSubmit} disabled={submitting}>
 {submitting ? (isEditMode ? 'Saving…' : 'Sending…') : (isEditMode ? 'Save changes' : 'Send for review')}
          </button>
        )}
      </div>

      <p className="lb-note">Listings are reviewed within 24-48 hours before going live.</p>
    </section>
  )
}
