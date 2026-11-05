import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckmarkCircleFilled, CircleRegular, AddRegular, StoreMicrosoftRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { readyProducts } from '../lib/completeness.js'
import { toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'
import './marketNudge.css'

/**
 * For a shop's owner: the two things that put their products in the Marketplace, at the top of
 * their shop page, until both are done. 1) a product with a photo and price, 2) made in Nigeria.
 */
export default function MarketNudge({ listing, onChange }) {
  const [busy, setBusy] = useState(false)
  const ready = readyProducts(listing.catalog).length
  const nigerian = !!listing.made_in_nigeria
  if (ready > 0 && nigerian) {
    return (
      <Link to="/market" className="mn mn--done">
        <StoreMicrosoftRegular /><span><b>You’re in the Marketplace</b><small>{ready} {ready === 1 ? 'product' : 'products'} showing. Add more to be seen more.</small></span>
      </Link>
    )
  }
  const addProduct = () => {
    trackFeature('market_nudge.add')
    window.dispatchEvent(new CustomEvent('wanda:add-product'))
    document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  async function confirmNigerian() {
    setBusy(true)
    const patch = { made_in_nigeria: true, made_in_nigeria_at: new Date().toISOString() }
    const { error } = await supabase.from('business_listings').update(patch).eq('id', listing.id)
    setBusy(false)
    if (error) { toast('That didn’t save. Try again.'); return }
    trackFeature('market_nudge.nigerian')
    onChange(patch); toast('Saved: made in Nigeria')
  }
  return (
    <section className="mn" aria-labelledby="mn-title">
      <h2 id="mn-title">Get your products in the Marketplace</h2>
      <p>Shoppers browse the Marketplace for things made in Nigeria. Two steps and yours show there too.</p>
      <ol className="mn-steps">
        <li className={ready ? 'done' : ''}>
          {ready ? <CheckmarkCircleFilled className="mn-tick" /> : <CircleRegular className="mn-tick" />}
          <span><b>Add a product with a photo and price</b>{ready > 0 && <small>{ready} added</small>}</span>
          {!ready && <button type="button" className="ui-btn ui-btn--primary" onClick={addProduct}><AddRegular /> Add a product</button>}
        </li>
        <li className={nigerian ? 'done' : ''}>
          {nigerian ? <CheckmarkCircleFilled className="mn-tick" /> : <CircleRegular className="mn-tick" />}
          <span><b>Is what you sell made in Nigeria?</b>{!nigerian && <small>Made or designed by you or other Nigerians</small>}</span>
          {!nigerian && <button type="button" className="ui-btn" onClick={confirmNigerian} disabled={busy}>{busy ? 'Saving…' : 'Yes, it is'}</button>}
        </li>
      </ol>
    </section>
  )
}
