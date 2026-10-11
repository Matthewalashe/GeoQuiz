// AudioControls: Floating button bar for music, sound, and vibration toggles
import { useState } from 'react'
import { MusicNote2Regular, MusicNoteOff2Regular, Speaker2Regular, SpeakerMuteRegular, PhoneVibrateRegular } from '@fluentui/react-icons'
import { isSoundEnabled, toggleSound, isVibrationEnabled, toggleVibration } from '../engine/audio.js'
import { isMusicEnabled, toggleMusic } from '../engine/music.js'

export default function AudioControls() {
  const [sound, setSound] = useState(isSoundEnabled)
  const [vibration, setVibration] = useState(isVibrationEnabled)
  const [music, setMusic] = useState(isMusicEnabled)

  return (
    <div className="audio-controls">
      <button
        className={`ac-btn ${music ? 'ac-on' : 'ac-off'}`}
        onClick={() => setMusic(toggleMusic())}
        title={music ? 'Music On' : 'Music Off'}
        aria-label="Toggle music"
      >
        {music ? <MusicNote2Regular /> : <MusicNoteOff2Regular />}
      </button>
      <button
        className={`ac-btn ${sound ? 'ac-on' : 'ac-off'}`}
        onClick={() => setSound(toggleSound())}
        title={sound ? 'Sound On' : 'Sound Off'}
        aria-label="Toggle sound"
      >
        {sound ? <Speaker2Regular /> : <SpeakerMuteRegular />}
      </button>
      <button
        className={`ac-btn ${vibration ? 'ac-on' : 'ac-off'}`}
        onClick={() => setVibration(toggleVibration())}
        title={vibration ? 'Haptic On' : 'Haptic Off'}
        aria-label="Toggle haptic feedback"
      >
        {vibration ? <PhoneVibrateRegular /> : <PhoneVibrateRegular style={{ opacity: 0.4 }} />}
      </button>
    </div>
  )
}
