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
