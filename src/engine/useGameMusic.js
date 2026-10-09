// useGameMusic — Hook to auto-start/stop background music for a game
import { useEffect } from 'react'
import { startMusic, stopMusic } from './music.js'

/**
 * Starts background music when the component mounts (game starts).
 * Stops music when the component unmounts or gameType changes.
 * @param {string} gameType - e.g. 'trivia', 'wordgame', 'flagstack'
 * @param {boolean} active - whether music should be playing (default true)
 */
export function useGameMusic(gameType, active = true) {
  useEffect(() => {
    if (active) {
      // Small delay so audio context can be created after user gesture
      const t = setTimeout(() => startMusic(gameType), 300)
      return () => { clearTimeout(t); stopMusic() }
    } else {
      stopMusic()
    }
  }, [gameType, active])
}
