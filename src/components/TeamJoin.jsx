import { useEffect, useState } from 'react'
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom'
import { PeopleTeamRegular, CheckmarkCircleFilled } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { img } from '../lib/imageOptimizer.js'
import { EmptyState } from './ui/index.jsx'
import Mascot from './Mascot.jsx'

const ROLE = { admin: 'co-admin', door: 'door staff' }

/** /pass/:slug/team?code=… — accept an invite to help run an event. */
export default function TeamJoin() {
  const { slug } = useParams()
  const [params] = useSearchParams()
  const code = params.get('code') || ''
  const navigate = useNavigate()
  const [info, setInfo] = useState(undefined)
  const [session, setSession] = useState(undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase?.rpc('event_team_peek', { p_code: code }).then(({ data }) => setInfo(data || null), () => setInfo(null))
    supabase?.auth.getSession().then(({ data }) => setSession(data.session || null))
  }, [code])

  async function accept() {
    setBusy(true); setError('')
    const { data, error: e } = await supabase.rpc('event_team_accept', { p_code: code })
    setBusy(false)
    if (e || !data?.success) {
      setError({ not_yours: 'This invite was sent to another Wanda account.', not_found: 'This invite was already used or cancelled.', sign_in: 'Sign in first.' }[data?.reason] || 'That didn’t work. Try again.')
      return
    }
    navigate(`/pass/${data.slug || slug}`, { replace: true })
  }

  if (info === undefined || session === undefined) return <div className="tj"><div className="ed-skel" style={{ height: 220, borderRadius: 24 }} /></div>
  if (!info) return <EmptyState icon={<PeopleTeamRegular />} title="This invite isn’t valid" action={<Link className="ui-btn ui-btn--primary" to={`/pass/${slug}`}>Go to the event</Link>}>It may have been used already or cancelled by the organiser.</EmptyState>

  return (
    <div className="tj">
      <div className="tj-card">
        {info.image_url ? <img className="tj-img" src={img(info.image_url, 720)} alt="" /> : <Mascot mood="wave" size={110} />}
        <span className="tj-role">{info.role === 'admin' ? 'Co-admin' : 'Door staff'}</span>
        <h1>{info.by} invited you to help with {info.title}</h1>
        <p>{info.role === 'admin'
          ? 'As a co-admin you can manage guests, approve requests, check people in and edit the event.'
          : 'As door staff you can scan passes and check guests in on the day.'}</p>
        {error && <p className="tj-err" role="alert">{error}</p>}
        {session
          ? <button className="ui-btn ui-btn--gold tj-go" disabled={busy} onClick={accept}><CheckmarkCircleFilled /> {busy ? 'Joining…' : `Join as ${ROLE[info.role]}`}</button>
          : <Link className="ui-btn ui-btn--primary tj-go" to={`/auth?redirect=${encodeURIComponent(`/pass/${slug}/team?code=${code}`)}`}>Sign in to accept</Link>}
        <Link className="tj-link" to={`/pass/${slug}`}>See the event</Link>
      </div>
    </div>
  )
}
