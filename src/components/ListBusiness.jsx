import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase, uploadBusinessFile } from '../lib/supabase.js'
import { compressImage } from '../lib/imageOptimizer.js'
import { CheckmarkRegular, StoreMicrosoftRegular, ImageAddRegular, AddRegular, DismissRegular, CheckmarkCircleFilled, WrenchRegular,
} from '@fluentui/react-icons'
import BrandSection from './BrandSection.jsx'
import './brand.css'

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
 { value: 'handyman', label: 'Handyman / Repairs', emoji: '' },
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

const HANDYMAN_STEPS = [
 { id: 'info', title: 'Shop Details', emoji: '', desc: 'Tell us about your shop' },
 { id: 'media', title: 'Photos', emoji: '', desc: 'Show off your work' },
 { id: 'contact', title: 'Contact', emoji: '', desc: 'How can customers reach you?' },
 { id: 'details', title: 'Details', emoji: '', desc: 'Experience and description' },
 { id: 'review', title: 'Review', emoji: '', desc: 'Preview and submit' },
]

export default function ListBusiness({ embedded = false }) {
  const [searchParams] = useSearchParams()
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(Boolean(supabase))
  const [step, setStep] = useState(0)
  const [animDir, setAnimDir] = useState('next') // 'next' | 'prev'

  // ── Edit mode ──
  const editId = searchParams.get('edit') || null
  const isEditMode = Boolean(editId)
  const [editLoading, setEditLoading] = useState(isEditMode)
  const [existingLogoUrl, setExistingLogoUrl] = useState(null)
  const [existingPhotoUrls, setExistingPhotoUrls] = useState([])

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
  const [brand, setBrand] = useState({ isBrand: searchParams.get('brand') === '1', cacType: 'RC', cacNumber: '', docFile: null, docUrl: null, coverFile: null, coverUrl: null, catalog: [] })
  const [brandStatus, setBrandStatus] = useState('none')

  // Custom category/trade input for when user picks "Other"
  const [customCategory, setCustomCategory] = useState('')
  const [customTrade, setCustomTrade] = useState('')

  // Logo state
  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const logoInputRef = useRef(null)

  // Photos state (up to 5)
  const [photoFiles, setPhotoFiles] = useState([])
  const [photoPreviews, setPhotoPreviews] = useState([])
  const photoInputRef = useRef(null)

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

        // Brand fields (present once business-plans.sql has run)
        if (data.brand_status) setBrandStatus(data.brand_status)
        if (data.cac_number || data.verified_brand || data.cover_url || data.catalog) {
          const m = String(data.cac_number || '').match(/^(RC|BN|IT)?(\d+)$/)
          setBrand((b) => ({
            ...b, isBrand: true, cacType: m?.[1] || 'RC', cacNumber: m?.[2] || '', docUrl: data.cac_doc_url || null,
            coverUrl: data.cover_url || null,
            catalog: Array.isArray(data.catalog) ? data.catalog.map((c) => ({ name: c.name || '', price: c.price ? String(c.price) : '' })) : [],
          }))
        }

        // Set existing media previews
        if (data.logo_url) {
          setExistingLogoUrl(data.logo_url)
          setLogoPreview(data.logo_url)
        }
        if (photos.length > 0) {
          setExistingPhotoUrls(photos)
          setPhotoPreviews(photos)
        }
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

  // Cleanup blob URLs
  useEffect(() => {
    return () => {
      // Only revoke blob URLs, not existing remote URLs
      if (logoPreview && logoPreview.startsWith('blob:')) URL.revokeObjectURL(logoPreview)
      photoPreviews.forEach(p => { if (p.startsWith('blob:')) URL.revokeObjectURL(p) })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function update(field, value) {
    setForm(prev => ({ ...prev, [field]: value }))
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

  // ─── Logo handlers ───
  async function handleLogoSelect(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 25 * 1024 * 1024) { setError('File is too large. Please use an image under 25MB.'); return }
    if (!file.type.startsWith('image/')) { setError('Please upload an image file'); return }
    if (logoPreview) URL.revokeObjectURL(logoPreview)
    // Silently compress the image
    const optimized = await compressImage(file, { maxWidth: 400, maxHeight: 400, quality: 0.85 })
    setLogoFile(optimized)
    setLogoPreview(URL.createObjectURL(optimized))
    setError('')
  }

  function removeLogo() {
    if (logoPreview) URL.revokeObjectURL(logoPreview)
    setLogoFile(null)
    setLogoPreview(null)
    if (logoInputRef.current) logoInputRef.current.value = ''
  }

  // ─── Photo handlers ───
  async function handlePhotosSelect(e) {
    const files = Array.from(e.target.files || [])
    if (photoFiles.length + files.length > 10) { setError('Maximum 10 photos allowed'); return }
    const validFiles = files.filter(f => {
      if (f.size > 25 * 1024 * 1024) { setError('Each photo must be under 25MB'); return false }
      if (!f.type.startsWith('image/')) { setError('Only image files allowed'); return false }
      return true
    })
    // Silently compress all photos
    const optimized = await Promise.all(validFiles.map(f => compressImage(f)))
    setPhotoFiles(prev => [...prev, ...optimized])
    setPhotoPreviews(prev => [...prev, ...optimized.map(f => URL.createObjectURL(f))])
    setError('')
    if (photoInputRef.current) photoInputRef.current.value = ''
  }

  function removePhoto(index) {
    URL.revokeObjectURL(photoPreviews[index])
    setPhotoFiles(prev => prev.filter((_, i) => i !== index))
    setPhotoPreviews(prev => prev.filter((_, i) => i !== index))
  }

  // ─── Navigation ───
  function goNext() {
    if (step === 0 && listingType === 'business' && brand.isBrand && brandStatus !== 'approved') {
      if (brand.cacNumber.length < 5) { setError('Enter your CAC registration number (at least 5 digits).'); return }
      if (!brand.docFile && !brand.docUrl) { setError('Upload your CAC certificate so we can verify the brand.'); return }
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
      const hasNewPhotos = photoFiles.length > 0
      const hasExistingPhotos = existingPhotoUrls.length > 0
      if (!hasNewPhotos && !hasExistingPhotos) {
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
      // Upload new logo if changed
      let logoUrl = isEditMode ? existingLogoUrl : ''
      if (logoFile) {
        setUploadProgress('Uploading logo...')
        try { logoUrl = await uploadBusinessFile(logoFile, 'logo') }
        catch (e) { console.warn('Logo upload failed:', e.message) }
      }

      // Upload new photos if changed
      let photoUrls = isEditMode ? [...existingPhotoUrls] : []
      if (photoFiles.length > 0) {
        // In edit mode with new files, replace all photos
        if (isEditMode) photoUrls = []
        for (let i = 0; i < photoFiles.length; i++) {
          setUploadProgress(`Uploading photo ${i + 1} of ${photoFiles.length}...`)
          try { photoUrls.push(await uploadBusinessFile(photoFiles[i], 'photo')) }
          catch (e) { console.warn(`Photo ${i + 1} upload failed:`, e.message) }
        }
      }

      // Brand documents and cover
      let brandFields = null
      if (listingType === 'business' && (brand.isBrand || brandStatus === 'approved')) {
        let docUrl = brand.docUrl, coverUrl = brand.coverUrl
        if (brand.docFile) { setUploadProgress('Uploading your CAC certificate...'); docUrl = await uploadBusinessFile(brand.docFile, 'cac') }
        if (brand.coverFile) { setUploadProgress('Uploading your cover...'); coverUrl = await uploadBusinessFile(brand.coverFile, 'cover') }
        const catalog = (brand.catalog || []).filter((c) => c.name.trim()).map((c) => ({ name: c.name.trim(), price: Number(c.price) || 0 }))
        brandFields = { cover_url: coverUrl || null, catalog: catalog.length ? catalog : null }
        if (brandStatus !== 'approved') {
          Object.assign(brandFields, { cac_number: `${brand.cacType}${brand.cacNumber}`, cac_doc_url: docUrl, brand_status: 'pending' })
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
      }
      if (Number.isFinite(form.lat) && Number.isFinite(form.lng)) { rowData.lat = form.lat; rowData.lng = form.lng }
      if (brandFields) Object.assign(rowData, brandFields)
      // until the location columns exist in the database, save everything else
      const withoutLocation = (e) => e && /column .*(lat|lng)|'(lat|lng)' column/i.test(e.message || '') && ('lat' in rowData)
      // before business-plans.sql runs there are no brand columns: save the listing, keep the brand for later
      const BRAND_COLS = ['cac_number', 'cac_doc_url', 'brand_status', 'cover_url', 'catalog']
      const withoutBrand = (e) => e && /cac_|brand_status|cover_url|catalog/i.test(e.message || '') && BRAND_COLS.some((c) => c in rowData)
      const dropBrand = () => BRAND_COLS.forEach((c) => delete rowData[c])

      if (isEditMode) {
        // Update existing listing (keep status as-is)
        const save = (row) => supabase
          .from('business_listings')
          .update(row)
          .eq('id', editId)
          .eq('submitted_by', session?.user?.id) // ownership guard
        let { error: updateError } = await save(rowData)
        if (withoutLocation(updateError)) { delete rowData.lat; delete rowData.lng; ({ error: updateError } = await save(rowData)) }
        if (withoutBrand(updateError)) { dropBrand(); ({ error: updateError } = await save(rowData)) }
        if (updateError) throw new Error(updateError.message || 'Failed to update.')
      } else {
        // Insert new listing
        rowData.status = 'pending'
        rowData.submitted_by = session?.user?.id || null
        const save = (row) => supabase.from('business_listings').insert([row])
        let { error: insertError } = await save(rowData)
        if (withoutLocation(insertError)) { delete rowData.lat; delete rowData.lng; ({ error: insertError } = await save(rowData)) }
        if (withoutBrand(insertError)) { dropBrand(); ({ error: insertError } = await save(rowData)) }
        if (insertError) throw new Error(insertError.message || 'Failed to submit.')
      }

      // If user added a custom category, save it so it appears for others
      const finalCat = rowData.category
      if (form.category === '__custom__' && finalCat) {
        supabase.from('business_categories').upsert({ name: finalCat }, { onConflict: 'name' }).then(() => {})
      }
      if (listingType === 'handyman' && form.trade === '__custom__' && customTrade.trim()) {
        supabase.from('business_categories').upsert({ name: customTrade.trim(), type: 'trade' }, { onConflict: 'name' }).then(() => {})
      }

      setDone(true)
    } catch (err) {
      setError(err.message || 'Something went wrong.')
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
                removeLogo(); setPhotoFiles([]); setPhotoPreviews([])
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
        {!embedded && <Link to="/list-your-business" style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', marginBottom: '0.5rem' }}>← Back to info</Link>}
        <h1>{listingType === 'handyman' ? 'List your trade' : 'List your business'}</h1>
        <p>Get found by people exploring Lagos, then chat and get paid on Wanda. Sending your details is free; once approved, your shop goes live for ₦5,000 a year.</p>
      </div>

      {/* ─── Progress Bar ─── */}
      <div className="lb-wizard-progress">
        {STEPS.map((s, i) => (
          <div key={s.id} className={`lb-wiz-step ${i < step ? 'done' : ''} ${i === step ? 'active' : ''}`}>
            <div className="lb-wiz-dot">
              {i < step ? <CheckmarkRegular aria-label="Done" /> : i + 1}
            </div>
            <span className="lb-wiz-label">{s.title}</span>
          </div>
        ))}
        <div className="lb-wiz-line">
          <div className="lb-wiz-line-fill" style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} />
        </div>
      </div>

      {error && <div className="lb-error">{error}</div>}

      {/* ─── Step Content ─── */}
      <div className={`lb-step-content lb-anim-${animDir}`} key={`${listingType}-${step}`}>
        <div className="lb-step-header">
          <span className="lb-step-emoji">{STEPS[step].emoji}</span>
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
                <StoreMicrosoftRegular /> I'm a Business
              </button>
              <button
                type="button"
                className={`lb-type-btn ${listingType === 'handyman' ? 'active' : ''}`}
                onClick={() => { setListingType('handyman'); update('category', '') }}
              >
                <WrenchRegular /> I'm a Handyman / Artisan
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

            <label className="lb-label">
              Full address
              <input type="text" value={form.address} onChange={e => update('address', e.target.value)}
                placeholder="Street address" />
            </label>

            <div className="lb-label">
              Pin your exact location <span style={{ fontWeight: 400, opacity: 0.7 }}>(optional: puts you on the Wanda map and in Wanda World)</span>
              <Suspense fallback={<div style={{ height: 240 }} />}>
                <LocationPicker value={{ lat: form.lat, lng: form.lng }} onChange={({ lat, lng }) => setForm(prev => ({ ...prev, lat, lng }))}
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

            {listingType === 'business' && <BrandSection brand={brand} setBrand={setBrand} status={brandStatus} />}
          </div>
        )}

        {/* ═══ STEP 2: Logo & Photos ═══ */}
        {step === 1 && (
          <div className="lb-fields">
            <label className="lb-label">Business Logo / Profile Image</label>
            <div className="lb-upload-zone" onClick={() => !logoPreview && logoInputRef.current?.click()}>
              {logoPreview ? (
                <div className="lb-logo-preview">
                  <img src={logoPreview} alt="Logo preview" />
 <button type="button" className="lb-remove-btn" onClick={e => { e.stopPropagation(); removeLogo() }}></button>
                </div>
              ) : (
                <div className="lb-upload-placeholder">
                  <span className="lb-upload-icon"><ImageAddRegular /></span>
                  <span>Tap to upload your business logo</span>
                  <span className="lb-upload-hint">JPG, PNG or WebP · Max 5MB</span>
                </div>
              )}
              <input ref={logoInputRef} type="file" accept="image/*" onChange={handleLogoSelect} style={{ display: 'none' }} />
            </div>

            <label className="lb-label" style={{ marginTop: '1rem' }}>
              Business Photos * <span className="lb-label-hint">(at least 1 required, up to 5)</span>
            </label>
            <div className="lb-photos-grid">
              {photoPreviews.map((preview, i) => (
                <div key={i} className="lb-photo-thumb">
                  <img src={preview} alt={`Photo ${i + 1}`} />
 <button type="button" className="lb-remove-btn" onClick={() => removePhoto(i)}></button>
                </div>
              ))}
              {photoPreviews.length < 5 && (
                <div className="lb-photo-add" onClick={() => photoInputRef.current?.click()}>
                  <span className="lb-photo-add-icon"><AddRegular /></span>
                  <span className="lb-photo-add-label">Add photo</span>
                </div>
              )}
              <input ref={photoInputRef} type="file" accept="image/*" multiple onChange={handlePhotosSelect} style={{ display: 'none' }} />
            </div>
            <p className="lb-upload-hint" style={{ marginTop: '0.5rem' }}>
              Good photos help customers find you. Show your storefront, products, or workspace.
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
              {(logoPreview || photoPreviews.length > 0) && (
                <div className="lb-review-gallery">
                  {logoPreview && (
                    <div className="lb-review-logo">
                      <img src={logoPreview} alt="Logo" />
                    </div>
                  )}
                  {photoPreviews.length > 0 && (
                    <div className="lb-review-photos">
                      {photoPreviews.map((p, i) => (
                        <img key={i} src={p} alt={`Photo ${i + 1}`} />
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
 {listingType === 'handyman' && <span className="lb-review-cat-badge" style={{ background: 'var(--primary)', color: '#fff' }}> Handyman</span>}
                </div>
                <h3 className="lb-review-name">{form.name || (listingType === 'handyman' ? 'Your Name' : 'Business Name')}</h3>
                {form.subcategory && <p className="lb-review-sub">{form.subcategory}</p>}
 <p className="lb-review-area"> {form.area || 'Area'}{form.address ? ` · ${form.address}` : ''}</p>

                {form.description && <p className="lb-review-desc">{form.description}</p>}

                {/* Experience (handyman) */}
                {listingType === 'handyman' && form.experienceYears && (
 <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}> {form.experienceYears}+ years experience</p>
                )}

                {/* Service areas (handyman) */}
                {listingType === 'handyman' && form.serviceAreas.some(a => a.trim()) && (
                  <div className="lb-review-products">
                    <strong>Areas Served</strong>
                    <div className="lb-review-product-list">
                      {form.serviceAreas.filter(a => a.trim()).map((a, i) => (
 <span key={i} className="lb-review-product-tag"> {a.trim()}</span>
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
 {form.phone && <div> {form.phone}</div>}
                  {form.whatsapp && <div><svg width="14" height="14" viewBox="0 0 24 24" fill="#25D366" style={{verticalAlign:'middle',marginRight:'4px'}}><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg> {form.whatsapp}</div>}
 {form.website && <div> {form.website}</div>}
 {form.instagram && <div> {form.instagram}</div>}
 {form.hours && <div> {form.hours}</div>}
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

      {/* ─── Navigation ─── */}
      <div className="lb-wizard-nav">
        {step > 0 && (
          <button type="button" className="lb-nav-back" onClick={goBack} disabled={submitting}>
            ← Back
          </button>
        )}
        <div style={{ flex: 1 }} />
        {step < STEPS.length - 1 ? (
          <button type="button" className="lb-nav-next" onClick={goNext}>
            Continue →
          </button>
        ) : (
          <button type="button" className="lb-submit" onClick={handleSubmit} disabled={submitting}>
 {submitting ? (isEditMode ? 'Saving...' : 'Submitting...') : (isEditMode ? 'Save Changes ' : 'Submit Listing ')}
          </button>
        )}
      </div>

      <p className="lb-note">Listings are reviewed within 24-48 hours before going live.</p>
    </section>
  )
}
