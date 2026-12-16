/** 提醒铃声：共享一个 AudioContext，首次用户手势时解锁，避免自动播放策略拦截。 */
let ctx: AudioContext | null = null

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!ctx) ctx = new Ctor()
  return ctx
}

/** 在用户手势里调用一次，让后续提醒能真正发声 */
export function primeChime(): void {
  const audio = context()
  if (audio && audio.state === 'suspended') void audio.resume().catch(() => {})
}

/** 单声提示音（滴），volume 0–1 */
export function playDing(volume = 1): void {
  const audio = context()
  if (!audio) return
  const level = Math.min(1, Math.max(0, volume))
  if (!level) return
  if (audio.state === 'suspended') void audio.resume().catch(() => {})
  const at = audio.currentTime + 0.02
  // 主音 1000Hz + 泛音 2000Hz，0.8 秒保持后收尾，避免指数衰减过快听不清
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(0.55 * level, at + 0.01)
  gain.gain.setValueAtTime(0.55 * level, at + 0.55)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.75)
  gain.connect(audio.destination)
  for (const [freq, levelMul] of [[1000, 1], [2000, 0.25]] as const) {
    const osc = audio.createOscillator()
    const partial = audio.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    partial.gain.value = levelMul
    osc.connect(partial).connect(gain)
    osc.start(at)
    osc.stop(at + 0.77)
  }
}

/** 两声上行的柔和提示音 */
export function playChime(): void {
  const audio = context()
  if (!audio) return
  if (audio.state === 'suspended') void audio.resume().catch(() => {})
  const start = audio.currentTime + 0.02
  const notes = [
    { freq: 784, at: 0 },
    { freq: 1046.5, at: 0.22 },
  ]
  for (const note of notes) {
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.type = 'sine'
    osc.frequency.value = note.freq
    gain.gain.setValueAtTime(0.0001, start + note.at)
    gain.gain.exponentialRampToValueAtTime(0.12, start + note.at + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + note.at + 0.6)
    osc.connect(gain).connect(audio.destination)
    osc.start(start + note.at)
    osc.stop(start + note.at + 0.65)
  }
}
