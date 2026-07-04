// Tiny synthesized sound effects (no audio files needed) + haptics.
const SOUND_KEY = 'cupchaos_sound'
const VIBE_KEY = 'cupchaos_vibe'

export const soundOn = () => localStorage.getItem(SOUND_KEY) !== 'off'
export const setSoundOn = (on) => localStorage.setItem(SOUND_KEY, on ? 'on' : 'off')
export const vibeOn = () => localStorage.getItem(VIBE_KEY) !== 'off'
export const setVibeOn = (on) => localStorage.setItem(VIBE_KEY, on ? 'on' : 'off')

let ctx = null
function audio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

function tone(freq, start, duration, type = 'sine', gain = 0.15) {
  const ac = audio()
  const osc = ac.createOscillator()
  const g = ac.createGain()
  osc.type = type
  osc.frequency.value = freq
  g.gain.setValueAtTime(0, ac.currentTime + start)
  g.gain.linearRampToValueAtTime(gain, ac.currentTime + start + 0.02)
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + start + duration)
  osc.connect(g).connect(ac.destination)
  osc.start(ac.currentTime + start)
  osc.stop(ac.currentTime + start + duration + 0.05)
}

export function vibrate(pattern = 40) {
  if (vibeOn() && navigator.vibrate) navigator.vibrate(pattern)
}

export function playFlip() {
  if (!soundOn()) return
  try {
    tone(300, 0, 0.08, 'triangle', 0.1)
    tone(600, 0.06, 0.1, 'triangle', 0.12)
  } catch {}
}

export function playKing() {
  if (!soundOn()) return
  try {
    tone(523, 0, 0.15, 'square', 0.08)
    tone(659, 0.12, 0.15, 'square', 0.08)
    tone(784, 0.24, 0.3, 'square', 0.1)
  } catch {}
}

export function playFinalKing() {
  if (!soundOn()) return
  try {
    tone(392, 0, 0.2, 'sawtooth', 0.07)
    tone(523, 0.18, 0.2, 'sawtooth', 0.07)
    tone(659, 0.36, 0.2, 'sawtooth', 0.07)
    tone(784, 0.54, 0.5, 'sawtooth', 0.09)
    tone(1047, 0.54, 0.5, 'square', 0.06)
  } catch {}
}

export function playTurn() {
  if (!soundOn()) return
  try { tone(880, 0, 0.12, 'sine', 0.1) } catch {}
}
