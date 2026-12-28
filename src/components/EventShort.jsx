import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { EmptyState } from './ui/index.jsx'
import './event.css'

/** /e/x7k2m: an event's short link. */
export default function EventShort() {
  const { code } = useParams()
  const [slug, setSlug] = useState(undefined)
  useEffect(() => {
    let live = true
    supabase?.from('events').select('slug').eq('short_code', String(code).toLowerCase()).maybeSingle()
      .then(({ data }) => { if (live) setSlug(data?.slug || null) }, () => { if (live) setSlug(null) })
    return () => { live = false }
  }, [code])
  if (slug === undefined) return <div className="ed-spinner" style={{ margin: '80px auto' }} />
  if (slug) return <Navigate to={`/pass/${slug}`} replace />
  return <EmptyState noIndex mark title="We couldn’t find this event" action={<Link to="/pass" className="ui-btn ui-btn--primary">See events</Link>}>The link may be wrong or the event was removed.</EmptyState>
}
