import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { SearchRegular, DismissRegular, CheckmarkStarburstFilled, StoreMicrosoftRegular, AppsRegular } from '@fluentui/react-icons'
import { loadMarket, shopPath } from '../lib/market.js'
import { supabase } from '../lib/supabase.js'
import { isLive, isVerified } from '../lib/plans.js'
import { GROUPS, matches, groupsOf, searchText } from '../lib/categories.js'
import { businessKind } from '../lib/places.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { naira } from '../lib/plans.js'
import { trackFeature } from '../lib/analytics.js'
import { EmptyState, Segmented } from './ui/index.jsx'
import ProductPhotos from './ProductPhotos.jsx'
import { FullscreenViewer } from './PhotoGallery.jsx'
import { photosOf } from '../lib/completeness.js'
import './catalog.css'
import './market.css'

/** One product, opened: photo, price, description, the maker, and how to buy. */
function ProductSheet({ item, onClose }) {
  const [viewing, setViewing] = useState(null) // a photo opened full screen
  const closeViewer = useCallback(() => setViewing(null), [])
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && !document.querySelector('.fs-viewer-overlay') && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])
  const s = item.shop
  return (<>
    <div className="mk-sheet" role="dialog" aria-modal="true" aria-label={item.name} onClick={onClose}>
      <div className="mk-panel" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="mk-x" aria-label="Close" onClick={onClose}><DismissRegular /></button>
        <div className="mk-photo"><ProductPhotos photos={photosOf(item)} alt={item.name} size={900} eager onOpen={setViewing} /></div>
        <div className="mk-body">
          <h2>{item.name}</h2>
          <b className="mk-price">{naira(item.price)}</b>
          {item.description && <p className="mk-desc">{item.description}</p>}
          <Link to={s.path} className="mk-shop">
            <span className="mk-logo">{isImageUrl(s.logo_url) ? <img src={img(s.logo_url, 96)} alt="" /> : <StoreMicrosoftRegular />}</span>
            <span><b>{s.name}{s.verified && <CheckmarkStarburstFilled className="vmark" aria-label="Verified" />}</b><small>{s.area || 'Lagos'}</small></span>
          </Link>
          {s.made_in_nigeria && <span className="ng-mark"><i aria-hidden="true" />Made in Nigeria</span>}
          <div className="mk-actions">
            {s.accepts_payments
              ? <Link to={`${s.path}?buy=${encodeURIComponent(item.id || '')}`} className="ui-btn ui-btn--gold" onClick={() => trackFeature('market.buy', { shop: s.id })}>Buy on Wanda</Link>
              : <Link to={s.path} className="ui-btn ui-btn--primary">Order from {s.name.split(' ')[0]}</Link>}
            <Link to={s.path} className="ui-btn">Visit shop</Link>
          </div>
        </div>
      </div>
    </div>
    {viewing !== null && <FullscreenViewer images={photosOf(item)} startIndex={viewing} onClose={closeViewer} />}
  </>)
}

const TABS = [['products', 'Products'], ['shops', 'Shops'], ['services', 'Services']]
const boosted = (l) => !!(l.boost_until && new Date(l.boost_until) > new Date())

/** Shops or Services: businesses on Wanda, sponsored and verified first. */
function Businesses({ kind }) {
  const [list, setList] = useState(supabase ? null : [])
  const [q, setQ] = useState('')
  useEffect(() => {
    let live = true
    if (!supabase) return
    supabase.from('business_listings').select('*').eq('status', 'approved').order('created_at', { ascending: false }).limit(400)
      .then(({ data }) => {
        if (!live) return
        const rows = (data || []).filter(isLive).map((l) => ({ ...l, groups: groupsOf(l) }))
        setList(rows)
      }, () => { if (live) setList([]) })
    return () => { live = false }
  }, [])
  const shown = useMemo(() => (list || [])
    .filter((l) => (kind === 'services' ? l.groups.includes('services') && !l.groups.includes('shop') : l.groups.some((g) => g === 'shop' || g === 'beauty') || l.made_in_nigeria))
    .filter((l) => !q.trim() || matches(searchText(l), q, l.groups))
    .sort((a, b) => (boosted(b) - boosted(a)) || (isVerified(b) - isVerified(a))), [list, kind, q])
  return (
    <>
      <label className="mk-search">
        <SearchRegular />
        <input type="search" placeholder={kind === 'services' ? 'Search services, e.g. plumber, photographer' : 'Search shops, e.g. fashion, bags'} value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Search ${kind}`} />
        {q && <button type="button" aria-label="Clear" onClick={() => setQ('')}><DismissRegular /></button>}
      </label>
      {list === null ? (
        <div className="mk-shop-grid" aria-busy="true">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="mk-skel mk-skel--row" />)}</div>
      ) : shown.length ? (
        <div className="mk-shop-grid">
          {shown.map((s) => (
            <Link key={s.id} to={shopPath(s)} className="mk-shop">
              <span className="mk-shop-logo">{isImageUrl(s.logo_url) ? <img src={img(s.logo_url, 96)} alt="" loading="lazy" /> : s.name.charAt(0).toUpperCase()}</span>
              <span className="mk-shop-text"><b><span>{s.name}</span>{isVerified(s) && <CheckmarkStarburstFilled className="vmark" aria-label="Verified" />}</b><small>{[businessKind(s), s.area].filter(Boolean).join(' · ')}</small></span>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState icon={<StoreMicrosoftRegular />} title={q ? 'Nothing matches yet' : kind === 'services' ? 'No services yet' : 'No shops yet'}
          action={<Link to="/list-your-business" className="ui-btn ui-btn--primary">Sell on Wanda</Link>} />
      )}
    </>
  )
}

/** The Market: products, shops and services on Wanda. */
export default function Marketplace() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some(([t]) => t === params.get('tab')) ? params.get('tab') : 'products'
  const setTab = (t) => { const p = new URLSearchParams(params); if (t === 'products') p.delete('tab'); else p.set('tab', t); setParams(p, { replace: true }) }
  if (tab !== 'products') {
    return (
      <section className="mk">
        <header className="mk-head"><h1>Market</h1><div className="mk-tabs"><Segmented value={tab} onChange={setTab} options={TABS} label="Market" /></div></header>
        <Businesses key={tab} kind={tab} />
      </section>
    )
  }
  return <Products tabs={<div className="mk-tabs"><Segmented value={tab} onChange={setTab} options={TABS} label="Market" /></div>} />
}

/** Products: Nigerian-made products from shops on Wanda. */
function Products({ tabs }) {
  const [items, setItems] = useState(null)
  const [error, setError] = useState(null)
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('all')
  const [open, setOpen] = useState(null)
  const [shops, setShops] = useState([]) // while there are no products yet, the shops people can visit instead
  const [myShop, setMyShop] = useState(null) // your own shop, if you have one with nothing in the Marketplace
  useEffect(() => {
    let live = true
    supabase?.auth.getUser().then(({ data }) => {
      const uid = data?.user?.id
      if (!uid) return
      supabase.from('business_listings').select('id, name, catalog, made_in_nigeria, listing_type, verified_brand, brand_slug').eq('submitted_by', uid).neq('status', 'rejected').limit(5)
        .then(({ data: mine }) => {
          const shop = (mine || []).find((s) => !(s.made_in_nigeria && (Array.isArray(s.catalog) ? s.catalog : []).some((p) => p?.image && Number(p.price) > 0)))
          if (live && shop) setMyShop(shop)
        }, () => {})
    }, () => {})
    return () => { live = false }
  }, [])
  useEffect(() => {
    let live = true
    loadMarket().then((d) => {
      if (!live) return
      setItems(d)
      if (d.length || !supabase) return
      supabase.from('business_listings').select('id, name, area, category, subcategory, logo_url, listing_type, verified_until, verified_brand, brand_slug, status, boost_until')
        .eq('status', 'approved').or('listing_type.is.null,listing_type.neq.handyman').order('created_at', { ascending: false }).limit(24)
        .then(({ data }) => { if (live) setShops((data || []).filter(isLive)) }, () => {})
    }).catch((e) => { if (live) { setItems([]); setError(e.message) } })
    return () => { live = false }
  }, [])
  const groups = useMemo(() => GROUPS.filter((g) => g.id !== 'brands' && g.id !== 'services' && (items || []).some((i) => i.shop.groups.includes(g.id))), [items])
  // the shops selling here, for the row of sellers on wide screens
  const sellers = useMemo(() => [...new Map((items || []).map((i) => [i.shop.id, i.shop])).values()], [items])
  const shown = useMemo(() => (items || []).filter((i) => (group === 'all' || i.shop.groups.includes(group))
    && (!q.trim() || matches(`${i.name} ${i.description || ''} ${i.shop.name}`.toLowerCase(), q, i.shop.groups))), [items, q, group])

  return (
    <section className="mk">
      <header className="mk-head">
        <h1>Market</h1>
        {tabs}
      </header>
      <label className="mk-search">
        <SearchRegular />
        <input type="search" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" />
        {q && <button type="button" aria-label="Clear" onClick={() => setQ('')}><DismissRegular /></button>}
      </label>
      {groups.length > 1 && (
        <div className="mk-chips" role="tablist" aria-label="Categories">
          <button role="tab" aria-selected={group === 'all'} className={group === 'all' ? 'on' : ''} onClick={() => setGroup('all')}><AppsRegular /> All</button>
          {groups.map((g) => <button key={g.id} role="tab" aria-selected={group === g.id} className={group === g.id ? 'on' : ''} onClick={() => setGroup(g.id)}>{g.label}</button>)}
        </div>
      )}
      {sellers.length > 1 && (
        <nav className="mk-sellers" aria-label="Shops in the Market">
          {sellers.map((s) => (
            <Link key={s.id} to={s.path} className="mk-seller">
              <span className="mk-shop-logo">{isImageUrl(s.logo_url) ? <img src={img(s.logo_url, 96)} alt="" loading="lazy" /> : s.name.charAt(0).toUpperCase()}</span>
              <span>{s.name}</span>
            </Link>
          ))}
        </nav>
      )}
      {myShop && (
        <Link to={`${shopPath(myShop)}#catalogue`} className="mk-mine">
          <StoreMicrosoftRegular />
          <span><b>Put {myShop.name} in the Market</b></span>
          <span className="mk-mine-go">Add products</span>
        </Link>
      )}
      {items === null ? (
        <div className="pg-grid" aria-busy="true">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="mk-skel"><span className="pg-img" /><i /><i /></div>)}</div>
      ) : shown.length ? (
        <div className="pg-grid">
          {shown.map((i) => (
            <button key={i.key} type="button" className="pg-item mk-item" onClick={() => { setOpen(i); trackFeature('market.open', { shop: i.shop.id }) }}>
              <span className="pg-img"><img src={img(i.image, 400)} alt="" loading="lazy" decoding="async" /></span>
              <b>{i.name}</b>
              <small className="mk-by"><span className="mk-by-logo" aria-hidden="true">{isImageUrl(i.shop.logo_url) ? <img src={img(i.shop.logo_url, 48)} alt="" loading="lazy" /> : i.shop.name.charAt(0).toUpperCase()}</span><span className="mk-by-name">{i.shop.name}</span>{i.shop.verified && <CheckmarkStarburstFilled className="vmark" aria-label="Verified" />}</small>
              <span>{naira(i.price)}</span>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState icon={<StoreMicrosoftRegular />} title={error ? 'Couldn’t load the Marketplace' : q || group !== 'all' ? 'Nothing matches yet' : 'The first products are on their way'}
          action={<Link to="/list-your-business" className="ui-btn ui-btn--primary">Sell on Wanda</Link>}>
          {error ? 'Try again in a moment.' : 'Made in Nigeria? Open a free shop.'}
        </EmptyState>
      )}
      {items?.length === 0 && !error && !q && shops.length > 0 && (
        <section className="mk-shops" aria-label="Shops on Wanda">
          <h2>Shops on Wanda</h2>
          <div className="mk-shop-grid">
            {shops.map((s) => (
              <Link key={s.id} to={shopPath(s)} className="mk-shop">
                <span className="mk-shop-logo">{isImageUrl(s.logo_url) ? <img src={img(s.logo_url, 96)} alt="" loading="lazy" /> : s.name.charAt(0).toUpperCase()}</span>
                <span className="mk-shop-text"><b><span>{s.name}</span>{isVerified(s) && <CheckmarkStarburstFilled className="vmark" aria-label="Verified" />}</b><small>{[s.subcategory || s.category, s.area].filter(Boolean).join(' · ')}</small></span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {open && <ProductSheet item={open} onClose={() => setOpen(null)} />}
    </section>
  )
}
