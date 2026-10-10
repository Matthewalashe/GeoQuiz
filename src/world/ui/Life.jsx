import { DismissRegular, BuildingShopRegular, ArrowExitRegular, ChatRegular, OpenRegular, BriefcaseRegular } from '@fluentui/react-icons'
import { useWorld } from '../store.js'
import { useEngine } from './engineContext.js'
import { formatDistance } from '../engine/geo.js'
import { JOBS, jobsToday, JOB_DAILY_CAP } from '../game/lifesim.js'
import { useWandaOverlay } from './overlay.js'
import { Coins, CoinIcon } from '../../components/Coins.jsx'
import { openTopUp } from '../../lib/topup.js'

const isTouch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
const KIND_LABEL = { food: 'Restaurant', provisions: 'Provisions store', pharmacy: 'Pharmacy', fashion: 'Fashion house', salon: 'Salon', wanda: 'On Wanda' }

/** Energy: drains as you walk and run; eat and drink to refill. */
export function EnergyChip() {
  const energy = useWorld((s) => s.energy)
  const travel = useWorld((s) => s.travel)
  if (travel !== 'walk') return null
  const kind = energy < 15 ? 'bad' : energy < 40 ? 'warn' : 'good'
  return (
    <div className={`ww-panel ww-energy ww-energy--${kind}`} title="Energy — buy food or drinks in shops to refill">
      <span>⚡</span><div className="ww-meter-bar"><div style={{ width: `${energy}%` }} /></div><b>{energy}</b>
    </div>
  )
}

/** "Enter shop" prompt when standing at a shop door. */
export function ShopPrompt() {
  const engine = useEngine()
  const sp = useWorld((s) => s.shopPrompt)
  const prompt = useWorld((s) => s.prompt)
  if (!sp || prompt) return null
  return (
    <div className={`ww-panel ww-prompt ${sp.wanda ? 'ww-prompt--biz' : ''}`}>
      <span>{!isTouch() && <span className="ww-kbd">E</span>}<BuildingShopRegular /> {sp.name}{sp.wanda ? ' · on Wanda' : ''}</span>
      <button className="ww-btn ww-btn--primary" onClick={() => engine.mode?.enterShop?.()}>Enter</button>
    </div>
  )
}

/** Inside a shop: what's for sale (or, for a Wanda business, their real products). */
export function ShopOverlay() {
  const engine = useEngine()
  const shop = useWorld((s) => s.shop)
  const balance = useWorld((s) => s.balance)
  const energy = useWorld((s) => s.energy)
  const { openBusiness } = useWandaOverlay()
  if (!shop) return null
  const leave = () => engine.mode?.leaveShop?.()
  const biz = shop.biz
  const products = Array.isArray(biz?.products) ? biz.products : []
  const whatsapp = biz?.whatsapp || biz?.phone
  return (
    <div className="ww-shop" onPointerDown={(e) => e.stopPropagation()}>
      <div className="ww-panel ww-shop-panel">
        <div className="ww-card-head">
          <div>
            <div className="ww-eyebrow">{KIND_LABEL[shop.kind]}</div>
            <h2 className="ww-head">{shop.name}</h2>
            <small className="ww-muted">{shop.sub}</small>
          </div>
          <button className="ww-btn ww-btn--icon" onClick={leave} aria-label="Leave shop"><DismissRegular /></button>
        </div>
        {shop.kind === 'wanda' ? (
          <>
            <p className="ww-muted" style={{ fontSize: 13 }}>{biz?.description ? biz.description.slice(0, 220) : 'A real Nigerian business on Wanda. See their page to shop for real.'}</p>
            {products.length > 0 && (
              <div className="ww-shop-items">
                {products.slice(0, 6).map((p) => (
                  <div key={p} className="ww-shop-item"><span><b>{p}</b><small>Ask the seller for price & delivery</small></span></div>
                ))}
              </div>
            )}
            <div className="ww-crash-actions">
              {biz && <button className="ww-action" onClick={() => openBusiness(biz.id)}><OpenRegular /><span><b>Visit their Wanda page</b><small>Photos, prices, reviews and contact</small></span></button>}
              {whatsapp && <a className="ww-action" href={`https://wa.me/${String(whatsapp).replace(/\D/g, '').replace(/^0/, '234')}?text=${encodeURIComponent(`Hi ${shop.name}, I found you in Wanda World!`)}`} target="_blank" rel="noreferrer"><ChatRegular /><span><b>Order on WhatsApp</b><small>Chat with the seller directly</small></span></a>}
              {shop.ad && !biz && <button className="ww-action" onClick={() => engine.onBusiness?.(shop.ad)}><OpenRegular /><span><b>{shop.ad.cta || 'Learn more'}</b><small>Sponsored</small></span></button>}
            </div>
          </>
        ) : (
          <>
            <div className="ww-shop-wallet"><button className="ww-shop-coins" onClick={() => openTopUp('coins')}><CoinIcon /> <b>{balance.toLocaleString('en-NG')}</b> · get coins</button><span>⚡ Energy <b>{energy}</b></span></div>
            <div className="ww-shop-items">
              {shop.items.map((it) => (
                <div key={it.id} className="ww-shop-item">
                  <span><b>{it.name}</b><small>{it.note}</small></span>
                  <button className="ww-btn ww-chip ww-btn--gold" onClick={() => engine.mode?.buy?.(it)}><Coins n={it.price} /></button>
                </div>
              ))}
            </div>
          </>
        )}
        <div className="ww-card-foot"><span /><button className="ww-btn ww-btn--primary" onClick={leave}><ArrowExitRegular /> Back outside</button></div>
      </div>
    </div>
  )
}

/** Where your current job is taking you, with the clock. */
export function JobChip() {
  const engine = useEngine()
  const job = useWorld((s) => s.job)
  if (!job) return null
  return (
    <div className="ww-panel ww-objective ww-jobchip">
      <span className="ww-eyebrow">{job.icon} {job.name} · {job.stage === 'pickup' ? 'pick up' : 'drop off'}{job.left !== null ? ` · ${job.left}s` : ''}</span>
      <span><b>{job.to}</b> · {formatDistance(job.dist)} {job.dir}</span>
      <button className="ww-objective-x" onClick={() => engine.mode?.cancelJob?.()} aria-label="Cancel job"><DismissRegular /></button>
    </div>
  )
}

/** Job board: earn coins driving, delivering and guiding (capped per day). */
export function JobsPanel({ onClose }) {
  const engine = useEngine()
  const t = jobsToday()
  return (
    <div className="ww-sheet" onPointerDown={(e) => e.stopPropagation()}>
      <div className="ww-sheet-head">
        <div>
          <div className="ww-eyebrow">Hustle</div>
          <h2 className="ww-head">Jobs around Lagos</h2>
          <small className="ww-muted">Earned today {t.earned.toLocaleString('en-NG')} of {JOB_DAILY_CAP.toLocaleString('en-NG')} coins · crashes cut your pay</small>
        </div>
        <button className="ww-btn ww-btn--icon" onClick={onClose} aria-label="Close jobs"><DismissRegular /></button>
      </div>
      <div className="ww-trails">
        {Object.entries(JOBS).map(([id, j]) => (
          <div key={id} className="ww-trail">
            <div className="ww-trail-body">
              <h3 className="ww-head">{j.icon} {j.name}</h3>
              <p>{j.blurb}</p>
              <div className="ww-card-foot" style={{ marginTop: 10 }}>
                <span className="ww-reward">from <Coins n={j.base} />{j.needs === 'drive' ? ' · needs a vehicle' : ''}</span>
                <button className="ww-btn ww-btn--primary" disabled={t.earned >= JOB_DAILY_CAP} onClick={() => engine.mode?.startJob?.(id)}><BriefcaseRegular /> Take the job</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
