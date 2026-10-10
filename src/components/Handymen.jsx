import { useState, useMemo, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { SearchRegular, CallRegular, ChevronRightRegular, DismissRegular, AddRegular, LocationRegular, CheckmarkCircleFilled } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { parseStringArray } from '../lib/cms.js'
import { trackFeature } from '../lib/analytics.js'
import { isLive } from '../lib/plans.js'
import { img } from '../lib/imageOptimizer.js'
import { PageHeader, EmptyState } from './ui/index.jsx'
import './explore.css'
import './artisans.css'

const TRADE_LABELS = {
  plumber: 'Plumber', electrician: 'Electrician', carpenter: 'Carpenter', painter: 'Painter', welder: 'Welder',
  mechanic: 'Mechanic', tailor: 'Tailor', 'wig-maker': 'Wig maker & hair', bricklayer: 'Bricklayer', tiler: 'Tiler',
  'ac-technician': 'AC & fridge', 'generator-repairer': 'Generator repair', vulcanizer: 'Vulcanizer', barber: 'Barber & stylist',
  'phone-repairer': 'Phone & laptop', cobbler: 'Cobbler', 'furniture-maker': 'Furniture', 'interior-decorator': 'POP & interior',
  'pest-control': 'Pest control', 'arts-crafts': 'Arts & crafts',
}
const tradeLabel = (t) => TRADE_LABELS[t] || (t ? t.charAt(0).toUpperCase() + t.slice(1).replace(/-/g, ' ') : 'Artisan')

/** Artisans: skilled tradespeople. Each card leads to their page, where you message them on Wanda. */
export default function Handymen() {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [trade, setTrade] = useState(params.get('trade') || 'all')
  const [people, setPeople] = useState(null)
  const [error, setError] = useState(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let live = true
    async function load() {
      if (!supabase) throw new Error('Wanda is not connected right now.')
      const { data, error: err } = await supabase.from('business_listings').select('*')
        .eq('listing_type', 'handyman').eq('status', 'approved').order('name')
      if (err) throw err
      return (data || []).filter(isLive).map((p) => ({ ...p, photos: parseStringArray(p.photos), service_areas: parseStringArray(p.service_areas) }))
    }
    load()
      .then((d) => { if (live) { setPeople(d); setError(null) } })
      .catch((e) => { if (live) { setPeople([]); setError(e.message || 'Failed to load artisans.') } })
    return () => { live = false }
  }, [retry])

  // only trades that actually have someone listed, busiest first
  const trades = useMemo(() => {
    const count = {}
    for (const p of people || []) if (p.trade) count[p.trade] = (count[p.trade] || 0) + 1
    return Object.entries(count).sort((a, b) => b[1] - a[1])
  }, [people])

  const filtered = useMemo(() => {
    let r = people || []
    if (trade !== 'all') r = r.filter((p) => p.trade === trade)
    const q = search.trim().toLowerCase()
    if (q) r = r.filter((p) => [p.name, tradeLabel(p.trade), p.area, p.description, ...(p.service_areas || [])].some((v) => String(v || '').toLowerCase().includes(q)))
    return r
  }, [people, search, trade])

  function pickTrade(t) {
    setTrade(t)
    setParams((p) => { const n = new URLSearchParams(p); if (t === 'all') n.delete('trade'); else n.set('trade', t); return n }, { replace: true })
  }

  return (
    <section className="xp ar">
      <PageHeader
        title="Artisans"
        subtitle="Skilled tradespeople across Lagos. Message them on Wanda, compare, and book with confidence."
        actions={<Link to="/list-your-business/form?type=handyman" className="ui-btn"><AddRegular /> List your trade</Link>}
      />

      <div className="xp-bar">
        <label className="xp-search">
          <SearchRegular />
          <input type="search" placeholder="Plumber in Yaba, tailor in Surulere…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search artisans" />
          {search && <button className="xp-clear" onClick={() => setSearch('')} aria-label="Clear search"><DismissRegular /></button>}
        </label>
      </div>

      {trades.length > 1 && trades.some(([, n]) => n > 1) && (
        <div className="xp-chips" role="tablist" aria-label="Trades">
          <button role="tab" aria-selected={trade === 'all'} className={trade === 'all' ? 'on' : ''} onClick={() => pickTrade('all')}>All</button>
          {trades.map(([t, n]) => (
            <button key={t} role="tab" aria-selected={trade === t} className={trade === t ? 'on' : ''} onClick={() => pickTrade(t)}>
              <span className="ar-chip-label">{tradeLabel(t)}</span> <span className="ar-count">{n}</span>
            </button>
          ))}
        </div>
      )}

      {error ? (
        <EmptyState mark title="Couldn't load artisans" action={<button className="ui-btn ui-btn--primary" onClick={() => { setPeople(null); setRetry((n) => n + 1) }}>Try again</button>}>{error}</EmptyState>
      ) : !people ? (
        <div className="ar-list" aria-busy="true">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="ar-row ar-skel"><span className="ar-avatar" /><span><i /><i /></span></div>)}</div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<SearchRegular />} title={people.length ? 'No one matches yet' : 'No artisans listed yet'}
          action={<Link to="/list-your-business/form?type=handyman" className="ui-btn ui-btn--primary">List your trade, free</Link>}>
          Know a good plumber, tailor or electrician? Share Wanda with them so customers can find and message them.
        </EmptyState>
      ) : (
        <>
          <div className="xp-meta">{filtered.length} {filtered.length === 1 ? 'artisan' : 'artisans'}</div>
          <div className="ar-list">
            {filtered.map((p) => {
              const photo = p.logo_url || p.photos?.[0]
              return (
                <div key={p.id} className="ar-row">
                  <Link to={`/business/${p.id}`} className="ar-main" onClick={() => trackFeature('artisans.open', { trade: p.trade })}>
                    <span className="ar-avatar">{photo ? <img src={img(photo, 96)} alt="" loading="lazy" decoding="async" /> : (p.name || '?').charAt(0).toUpperCase()}</span>
                    <span className="ar-text">
                      <b>{p.name}{p.accepts_payments && <CheckmarkCircleFilled className="ar-verified" aria-label="Takes payments on Wanda" />}</b>
                      <small>{tradeLabel(p.trade)}{p.experience_years ? ` · ${p.experience_years}+ yrs` : ''}</small>
                      {(p.area || p.service_areas?.length > 0) && <small className="ar-area"><LocationRegular /> {p.area || p.service_areas.slice(0, 2).join(', ')}</small>}
                    </span>
                    {p.photos?.[0] && <img className="ar-work" src={img(p.photos[0], 160)} alt="" loading="lazy" decoding="async" />}
                    <ChevronRightRegular className="ar-chev" />
                  </Link>
                  {p.phone && (
                    <a className="ar-call" href={`tel:${p.phone}`} aria-label={`Call ${p.name}`} onClick={() => trackFeature('artisans.call', { trade: p.trade })}><CallRegular /></a>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}
