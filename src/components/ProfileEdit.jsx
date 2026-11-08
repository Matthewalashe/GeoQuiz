import { useEffect, useRef, useState } from 'react'
import { editImage } from '../lib/editImage.jsx'
import { useNavigate } from 'react-router-dom'
import { CameraRegular, DismissRegular } from '@fluentui/react-icons'
import { supabase, getProfile, updateProfile, uploadProfileImage, uploadCoverImage } from '../lib/supabase.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { goBack } from '../lib/nav.js'
import { toast } from '../lib/share.js'
import { BirthdayPicker } from './Birthday.jsx'
import { getMyBirthday, saveMyBirthday } from '../lib/birthday.js'
import './profile.css'

const LIMITS = { full_name: 50, username: 20, bio: 160, location: 30, website: 100, phone: 20 }

/** Edit profile, like X: cover and photo at the top, then name, bio, location and website.
 *  `embedded`: inside Settings (no top bar; Save at the bottom and you stay on the page). */
export default function ProfileEdit({ embedded = false }) {
  const navigate = useNavigate()
  const [uid, setUid] = useState(null)
  const [form, setForm] = useState(null)
  const [avatar, setAvatar] = useState(null) // { file, url } picked but not saved yet
  const [cover, setCover] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [bday, setBday] = useState({})
  const bdayLoaded = useRef(null)
  const avatarInput = useRef(null)
  const coverInput = useRef(null)

  useEffect(() => {
    supabase?.auth.getSession().then(async ({ data }) => {
      const id = data?.session?.user?.id
      if (!id) { navigate('/auth?redirect=%2Fprofile%2Fedit', { replace: true }); return }
      const [p, b] = await Promise.all([getProfile(id).catch(() => null), getMyBirthday(id)])
      bdayLoaded.current = JSON.stringify(b || {}); if (b) setBday({ month: b.month, day: b.day, year: b.year || '' })
      setUid(id)
      setForm({
        full_name: p?.full_name || '', username: p?.username || '', bio: p?.bio || '', location: p?.location || '',
        website: p?.website || '', phone: p?.phone || '', avatar_url: p?.avatar_url || '', cover_image: p?.cover_image || '',
      })
    })
  }, [navigate])

  useEffect(() => () => { if (avatar) URL.revokeObjectURL(avatar.url) }, [avatar])
  useEffect(() => () => { if (cover) URL.revokeObjectURL(cover.url) }, [cover])

  if (!form) return <div className="pe"><div className="pe-head"><span /></div><div className="pf-cover bz-skel" /></div>

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value.slice(0, LIMITS[k]) }))
  const pick = (setter, opts) => async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    const edited = f && await editImage(f, opts)
    if (edited) setter({ file: edited, url: URL.createObjectURL(edited) })
  }

  async function save() {
    const name = form.full_name.trim().replace(/\s+/g, ' ')
    const username = form.username.trim().replace(/^@/, '')
    if (name.length < 2) { setError('Enter your name.'); return }
    if (!/^[A-Za-z0-9_.]{3,20}$/.test(username)) { setError('Usernames are 3 to 20 letters, numbers, dots or underscores.'); return }
    let website = form.website.trim()
    if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`
    setSaving(true); setError(null)
    try {
      if (avatar) await uploadProfileImage(uid, avatar.file)
      if (cover) await uploadCoverImage(uid, cover.file)
      const [first, ...rest] = name.split(' ')
      await updateProfile(uid, {
        full_name: name, first_name: first, last_name: rest.join(' '), username,
        bio: form.bio.trim(), location: form.location.trim(), website, phone: form.phone.trim(),
      })
      // the birthday is private and lives in its own table; save it only when it changed
      const nb = bday.month && bday.day ? { month: bday.month, day: bday.day, year: bday.year || null } : {}
      if (JSON.stringify(nb) !== bdayLoaded.current && (nb.month || bdayLoaded.current !== '{}')) await saveMyBirthday(uid, nb)
      toast('Profile saved')
      window.dispatchEvent(new CustomEvent('wanda:profile-updated', { detail: { id: uid, full_name: name, username, bio: form.bio.trim() } }))
      if (embedded) { setSaving(false); setAvatar(null); setCover(null); return }
      navigate(`/profile/${uid}`, { replace: true })
    } catch (e) {
      setError(e.message || 'Your profile didn’t save. Try again.')
      setSaving(false)
    }
  }

  const avatarSrc = avatar?.url || (isImageUrl(form.avatar_url) ? img(form.avatar_url, 200) : null)
  const coverSrc = cover?.url || (form.cover_image ? img(form.cover_image, 960) : null)
  const Field = ({ k, label, multiline, type = 'text', hint }) => (
    <label className="pe-field">
      <span><b>{label}</b><small>{form[k].length}/{LIMITS[k]}</small></span>
      {multiline
        ? <textarea rows={3} value={form[k]} onChange={set(k)} />
        : <input type={type} value={form[k]} onChange={set(k)} autoComplete={k === 'full_name' ? 'name' : k === 'phone' ? 'tel' : 'off'} />}
      {hint && <em>{hint}</em>}
    </label>
  )

  return (
    <div className={`pe ${embedded ? 'pe--embedded' : ''}`}>
      {!embedded && <header className="pe-head">
        <button type="button" className="cv-icon" aria-label="Cancel" onClick={() => goBack(navigate, uid ? `/profile/${uid}` : '/')}><DismissRegular /></button>
        <b>Edit profile</b>
        <button type="button" className="ui-btn ui-btn--primary" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save'}</button>
      </header>}

      <button type="button" className="pe-cover" style={coverSrc ? { backgroundImage: `url(${coverSrc})` } : undefined} onClick={() => coverInput.current?.click()} aria-label="Change cover photo">
        <span className="pe-cam"><CameraRegular /></span>
      </button>
      <input ref={coverInput} type="file" accept="image/*" hidden onChange={pick(setCover, { title: 'Cover photo', ratios: ['3:1'], ratio: '3:1' })} />
      <button type="button" className="pe-avatar" onClick={() => avatarInput.current?.click()} aria-label="Change profile photo">
        {avatarSrc ? <img src={avatarSrc} alt="" /> : <span>{(form.full_name || '?').charAt(0).toUpperCase()}</span>}
        <span className="pe-cam"><CameraRegular /></span>
      </button>
      <input ref={avatarInput} type="file" accept="image/*" hidden onChange={pick(setAvatar, { title: 'Profile photo', ratios: ['1:1'], ratio: '1:1', round: true, maxSize: 800 })} />

      <div className="pe-form">
        {error && <p className="pe-err" role="alert">{error}</p>}
        {Field({ k: 'full_name', label: 'Name' })}
        {Field({ k: 'username', label: 'Username', hint: 'People find you as @username.' })}
        {Field({ k: 'bio', label: 'Bio', multiline: true })}
        {Field({ k: 'location', label: 'Location' })}
        {Field({ k: 'website', label: 'Website', type: 'url' })}
        {Field({ k: 'phone', label: 'Phone', type: 'tel', hint: 'Private. Only you can see it.' })}
        <div className="pe-bday" role="group" aria-label="Birthday">
          <span><b>Birthday</b></span>
          <BirthdayPicker value={bday} onChange={setBday} withYear />
          <em>Private. We’ll celebrate you on the day. The year is optional.</em>
        </div>
        {embedded && <button type="button" className="ui-btn ui-btn--primary pe-save" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save profile'}</button>}
      </div>
    </div>
  )
}
