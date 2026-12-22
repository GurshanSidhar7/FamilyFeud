import type { Sound, Settings } from './game'
let context: AudioContext | undefined
let output: GainNode | undefined
export function enableAudio() {
  context ??= new AudioContext()
  void context.resume()
}
const songs: Record<Sound, number[]> = {
  theme: [60, 67, 72, 76, 74, 72, 67, 69, 71, 72, 76, 79, 84],
  question: [52, 59, 64, 71],
  correct: [79, 84, 88],
  wrong: [38, 36],
  triple: [43, 38, 32],
  buzz: [61, 73],
  tick: [89],
  steal: [45, 48, 45, 51, 45, 54, 57, 60],
  win: [62, 66, 69, 74, 78, 81],
  suspense: [43, 55, 43, 54, 43, 55, 43, 58, 43, 55, 43, 54],
  victory: [60, 64, 67, 72, 76, 79, 76, 77, 79, 81, 83, 84, 88, 91, 96],
  stop: [],
}
export const sounds = Object.keys(songs) as Sound[]
export function play(sound: Sound, s: Settings) {
  output?.disconnect()
  if (!context || s.muted || sound === 'stop') return
  const ctx = context,
    music = songs[sound].length >= 6,
    harsh = ['wrong', 'triple'].includes(sound)
  output = ctx.createGain()
  output.connect(ctx.destination)
  output.gain.value = (s.master * (music ? s.music : s.effects)) / 10000
  const beat = harsh ? 0.22 : music ? 0.15 : 0.093
  songs[sound].forEach((m, i) => {
    const t = ctx.currentTime + i * beat,
      duration = sound === 'tick' ? 0.055 : i === songs[sound].length - 1 ? 0.72 : beat * 1.8
    for (const offset of music ? [0, -12, 7] : [0]) {
      const osc = ctx.createOscillator(),
        env = ctx.createGain()
      osc.type = harsh ? 'sawtooth' : music ? 'triangle' : 'sine'
      osc.frequency.value = 440 * 2 ** ((m + offset - 69) / 12)
      env.gain.setValueAtTime(0.001, t)
      env.gain.linearRampToValueAtTime(offset === 0 ? 0.24 : 0.09, t + 0.012)
      env.gain.exponentialRampToValueAtTime(0.001, t + duration)
      osc.connect(env)
      env.connect(output!)
      osc.start(t)
      osc.stop(t + duration)
    }
  })
}
