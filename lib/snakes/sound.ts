export type SoundName =
  | 'dice'
  | 'hop'
  | 'ladder'
  | 'snake'
  | 'bounce'
  | 'bump'
  | 'win'
  | 'click'
  | 'emote'

let ctx: AudioContext | null = null

function getAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      ctx = new Ctor()
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

interface ToneOptions {
  freq: number
  to?: number
  type?: OscillatorType
  start?: number
  duration: number
  gain?: number
  filter?: { type: BiquadFilterType; freq: number; to?: number }
}

function tone({ freq, to, type = 'sine', start = 0, duration, gain = 0.07, filter }: ToneOptions) {
  const ac = getAudio()
  if (!ac) return
  try {
    const t0 = ac.currentTime + start
    const osc = ac.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + duration)

    const amp = ac.createGain()
    const peak = Math.max(0.0002, gain)
    amp.gain.setValueAtTime(0.0001, t0)
    amp.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.02, duration * 0.35))
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)

    let out: AudioNode = osc
    if (filter) {
      const biquad = ac.createBiquadFilter()
      biquad.type = filter.type
      biquad.frequency.setValueAtTime(filter.freq, t0)
      if (filter.to) biquad.frequency.exponentialRampToValueAtTime(filter.to, t0 + duration)
      osc.connect(biquad)
      out = biquad
    }
    out.connect(amp)
    amp.connect(ac.destination)
    osc.start(t0)
    osc.stop(t0 + duration + 0.03)
  } catch {
    // Audio is a nice-to-have; never break gameplay over it.
  }
}

function noise({
  start = 0,
  duration,
  gain = 0.1,
  freq,
  q = 1.2,
}: {
  start?: number
  duration: number
  gain?: number
  freq: number
  q?: number
}) {
  const ac = getAudio()
  if (!ac) return
  try {
    const t0 = ac.currentTime + start
    const length = Math.max(1, Math.floor(ac.sampleRate * duration))
    const buffer = ac.createBuffer(1, length, ac.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length)
    }
    const src = ac.createBufferSource()
    src.buffer = buffer
    const bandpass = ac.createBiquadFilter()
    bandpass.type = 'bandpass'
    bandpass.frequency.value = freq
    bandpass.Q.value = q
    const amp = ac.createGain()
    amp.gain.setValueAtTime(gain, t0)
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
    src.connect(bandpass)
    bandpass.connect(amp)
    amp.connect(ac.destination)
    src.start(t0)
  } catch {
    // Ignore audio failures.
  }
}

const LADDER_NOTES = [523.25, 659.25, 783.99, 1046.5]
const WIN_NOTES = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]

export function playSound(name: SoundName): void {
  switch (name) {
    case 'dice': {
      for (let i = 0; i < 5; i++) {
        noise({ start: i * 0.085, duration: 0.055, gain: 0.11, freq: 1500 + i * 240 })
      }
      tone({ freq: 320, to: 190, type: 'triangle', start: 0.42, duration: 0.09, gain: 0.07 })
      break
    }
    case 'hop':
      tone({ freq: 540, to: 760, type: 'sine', duration: 0.075, gain: 0.045 })
      break
    case 'ladder':
      LADDER_NOTES.forEach((note, i) => {
        tone({
          freq: note,
          type: 'triangle',
          start: i * 0.075,
          duration: i === LADDER_NOTES.length - 1 ? 0.3 : 0.15,
          gain: 0.07,
        })
      })
      break
    case 'snake':
      tone({
        freq: 540,
        to: 120,
        type: 'sawtooth',
        duration: 0.5,
        gain: 0.05,
        filter: { type: 'lowpass', freq: 1800, to: 420 },
      })
      break
    case 'bounce':
      tone({ freq: 230, to: 110, type: 'sine', duration: 0.18, gain: 0.11 })
      noise({ duration: 0.08, gain: 0.08, freq: 420 })
      break
    case 'bump':
      noise({ duration: 0.13, gain: 0.16, freq: 260, q: 0.8 })
      tone({ freq: 150, to: 70, type: 'square', duration: 0.11, gain: 0.05 })
      break
    case 'win':
      WIN_NOTES.forEach((note, i) => {
        tone({
          freq: note,
          type: 'triangle',
          start: i * 0.095,
          duration: i === WIN_NOTES.length - 1 ? 0.6 : 0.22,
          gain: 0.08,
        })
      })
      break
    case 'click':
      tone({ freq: 880, to: 660, type: 'triangle', duration: 0.05, gain: 0.04 })
      break
    case 'emote':
      tone({ freq: 660, to: 990, type: 'sine', duration: 0.08, gain: 0.06 })
      tone({ freq: 990, to: 1320, type: 'sine', start: 0.08, duration: 0.09, gain: 0.05 })
      break
  }
}
