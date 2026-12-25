import { useEffect, useState } from 'react'
import { claimPrompt } from '../lib/prompts.js'
import { updateProfile } from '../lib/supabase.js'
import { toast } from '../lib/share.js'
import { DismissRegular, PersonEditRegular } from '@fluentui/react-icons'

export default function ProfileCompletePrompt({ session, profile }) {
  // hidden for a day after "not now"
  const [closed, setClosed] = useState(() => {
    try {
      const at = parseInt(localStorage.getItem('wanda_profile_prompt_dismissed'), 10)
      return !!at && Date.now() - at < 24 * 60 * 60 * 1000
    } catch { return false }
  })
  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [saving, setSaving] = useState(false)

  const needsUsername = profile && !profile.username
  const needsFullName = profile && !profile.full_name
  const wanted = !closed && !!session && !!profile && (needsUsername || needsFullName)
  // waits a moment, never opens over a sheet (writing a post), and takes the visit's one prompt slot
  const [turn, setTurn] = useState(false)
  useEffect(() => {
    if (!wanted) return undefined
    const t = setInterval(() => {
      if (document.querySelector('[aria-modal="true"], .pl-drop')) { setTurn(false); return }
      if (claimPrompt('profile')) setTurn(true)
      else clearInterval(t)
    }, 1500)
    return () => clearInterval(t)
  }, [wanted])
  const isVisible = wanted && turn

  const handleDismiss = () => {
    try { localStorage.setItem('wanda_profile_prompt_dismissed', Date.now().toString()) } catch { /* private mode */ }
    setClosed(true)
  }

  const handleSave = async () => {
    if (needsUsername && username.length < 2) return
    if (needsFullName && fullName.length < 2) return
    
    setSaving(true)
    try {
      const updates = {}
      if (needsUsername) updates.username = username
      if (needsFullName) updates.full_name = fullName
      
      await updateProfile(session.user.id, updates)
      setClosed(true)
      toast('Profile saved')
    } catch (err) {
      toast(err.message || 'That didn’t save. Try again.')
    } finally {
      setSaving(false)
    }
  }

  if (!isVisible) return null

  return (
    <div className="pcp-overlay">
      <div className="pcp-card">
        <button className="pcp-close" onClick={handleDismiss}>
          <DismissRegular fontSize={20} />
        </button>
        
        <div className="pcp-icon"><PersonEditRegular /></div>
        <h2 className="pcp-title">Complete Your Profile</h2>
        <p className="pcp-subtitle">Add your name so others can find you</p>
        
        <div className="pcp-form">
          {needsUsername && (
            <div className="pcp-field">
              <label>Username</label>
              <input 
                type="text" 
                value={username} 
                onChange={(e) => setUsername(e.target.value)} 
                minLength={2} 
                maxLength={20}
                placeholder="Choose a unique username"
              />
            </div>
          )}
          
          {needsFullName && (
            <div className="pcp-field">
              <label>Full Name</label>
              <input 
                type="text" 
                value={fullName} 
                onChange={(e) => setFullName(e.target.value)} 
                minLength={2}
                placeholder="Enter your real name"
              />
            </div>
          )}
          
          <button 
            className="pcp-save-btn" 
            onClick={handleSave} 
            disabled={saving || (needsUsername && username.length < 2) || (needsFullName && fullName.length < 2)}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
          
          <button className="pcp-later-btn" onClick={handleDismiss}>
            Later
          </button>
        </div>
      </div>
    </div>
  )
}
