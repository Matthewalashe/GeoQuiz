import React, { useState, useEffect } from 'react'
import { updateProfile } from '../lib/supabase.js'
import { DismissRegular, PersonEditRegular } from '@fluentui/react-icons'

export default function ProfileCompletePrompt({ session, profile }) {
  const [isVisible, setIsVisible] = useState(false)
  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [saving, setSaving] = useState(false)

  const needsUsername = profile && !profile.username
  const needsFullName = profile && !profile.full_name

  useEffect(() => {
    if (!session || !profile) return
    
    const lastDismissed = localStorage.getItem('wanda_profile_prompt_dismissed')
    const hasDismissedRecently = lastDismissed && (Date.now() - parseInt(lastDismissed, 10) < 24 * 60 * 60 * 1000)
    
    if ((needsUsername || needsFullName) && !hasDismissedRecently) {
      setIsVisible(true)
    }
  }, [session, profile, needsUsername, needsFullName])

  const handleDismiss = () => {
    localStorage.setItem('wanda_profile_prompt_dismissed', Date.now().toString())
    setIsVisible(false)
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
      setIsVisible(false)
    } catch (err) {
      console.error('Failed to update profile:', err)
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
