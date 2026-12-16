/**
 * 考试结束前 15 分钟语音提醒：
 * 先“滴”一声，再播放本地语音（public/reminders/exam-end-15min.mp3）。
 * 音频由用户手势解锁，避免被浏览器自动播放策略拦截。
 */
import { playDing } from './chime'

/** 距离考试结束多少毫秒时提醒（15 分钟） */
export const END_REMINDER_LEAD_MS = 15 * 60 * 1000

const VOICE_FILE = 'reminders/exam-end-15min.mp3'
const DING_TO_VOICE_DELAY_MS = 1150

let voice: HTMLAudioElement | null = null
let unlocked = false

function voiceUrl(): string {
  return new URL(VOICE_FILE, document.baseURI).href
}

function element(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof window.Audio === 'undefined') return null
  if (!voice) {
    voice = new window.Audio(voiceUrl())
    voice.preload = 'auto'
  }
  return voice
}

/** 在用户手势里调用一次：创建音频并静音试播，让后续自动提醒可正常发声 */
export function primeEndReminder(): void {
  const audio = element()
  if (!audio || unlocked) return
  unlocked = true
  audio.volume = 0
  const played = audio.play()
  if (played && typeof played.then === 'function') {
    played
      .then(() => {
        audio.pause()
        audio.currentTime = 0
        audio.volume = 1
      })
      .catch(() => {
        audio.volume = 1
      })
  } else {
    audio.volume = 1
  }
}

/** 播放一次提醒：滴声 + 语音，音量按百分比 0–100 缩放，0 为静音 */
export function playEndVoiceReminder(volumePercent: number): void {
  const level = Math.min(1, Math.max(0, Number(volumePercent) / 100))
  if (!level) return
  playDing(level)
  const audio = element()
  if (!audio) return
  audio.volume = level
  try {
    audio.currentTime = 0
  } catch {
    /* 元数据未就绪时忽略 */
  }
  window.setTimeout(() => {
    const played = audio.play()
    if (played && typeof played.catch === 'function') played.catch(() => undefined)
  }, DING_TO_VOICE_DELAY_MS)
}
