export type SoundName = 'move' | 'capture' | 'success' | 'error' | 'click' | 'tick'

let context: AudioContext | null = null

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!context) {
    const AudioContextClass =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return null
    context = new AudioContextClass()
  }
  if (context.state === 'suspended') void context.resume()
  return context
}

type Tone = { frequency: number; duration: number; type: OscillatorType; volume: number; delay?: number }

const TONES: Record<SoundName, Tone[]> = {
  move: [{ frequency: 520, duration: 0.055, type: 'sine', volume: 0.035 }],
  capture: [
    { frequency: 210, duration: 0.08, type: 'triangle', volume: 0.06 },
    { frequency: 150, duration: 0.07, type: 'sine', volume: 0.04, delay: 0.03 },
  ],
  success: [
    { frequency: 523.25, duration: 0.1, type: 'sine', volume: 0.05 },
    { frequency: 659.25, duration: 0.1, type: 'sine', volume: 0.05, delay: 0.09 },
    { frequency: 783.99, duration: 0.16, type: 'sine', volume: 0.05, delay: 0.18 },
  ],
  error: [
    { frequency: 160, duration: 0.16, type: 'sawtooth', volume: 0.04 },
    { frequency: 120, duration: 0.14, type: 'sawtooth', volume: 0.03, delay: 0.05 },
  ],
  click: [{ frequency: 700, duration: 0.03, type: 'sine', volume: 0.02 }],
  tick: [{ frequency: 900, duration: 0.025, type: 'square', volume: 0.015 }],
}

export function playSound(name: SoundName): void {
  const audio = getContext()
  if (!audio) return
  const tones = TONES[name]
  const now = audio.currentTime
  for (const tone of tones) {
    const start = now + (tone.delay ?? 0)
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.type = tone.type
    oscillator.frequency.setValueAtTime(tone.frequency, start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(tone.volume, start + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.duration)
    oscillator.connect(gain)
    gain.connect(audio.destination)
    oscillator.start(start)
    oscillator.stop(start + tone.duration + 0.02)
  }
}

export function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // Vibration is optional.
  }
}
