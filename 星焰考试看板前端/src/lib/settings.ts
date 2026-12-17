/**
 * 全屏看板的本地偏好：播放参数 + 时间同步。
 * 与配置分开存储，切换配置不会丢设置；修改后通过 onSettingsChange 通知时间同步等模块。
 */

import { reactive } from 'vue'

export type Density = 'compact' | 'cozy' | 'standard' | 'wide'

export interface BoardSettings {
  /** 默认考场号：看板未填写考场时兜底展示 */
  defaultRoom: string
  /** 界面缩放，百分比 50–200 */
  uiScale: number
  /** 信息区域密度 */
  density: Density
  /** 提醒文字启用 P3 HDR 高亮（显示器支持时） */
  hdrHighlight: boolean
  /** 彩色提醒亮起时播放铃声 */
  reminderBell: boolean
  /** 考试结束前 15 分钟语音提醒（默认开启） */
  endVoiceReminder: boolean
  /** 考试结束前 15 分钟全屏提醒（默认开启） */
  endFullscreenReminder: boolean
  /** 语音提醒音量，百分比 0–100 */
  endVoiceVolume: number
  /** 退出看板后自动重回（仅网站保持打开时生效） */
  reenterEnabled: boolean
  /** 自动重回的等待时间，分钟 1–60 */
  reenterMinutes: number
  /** 记录的 NTP 服务器地址（实际校准由星焰时间服务完成） */
  ntpServer: string
  /** 手动时间偏移，秒；正数提前 */
  timeOffsetSec: number
  /** 开启每天自动累加偏移 */
  autoOffset: boolean
  /** 自动偏移的每日增量，秒；可正可负 */
  autoOffsetSec: number
  /** 自动同步开关 */
  autoSync: boolean
  /** 自动同步间隔，分钟 */
  syncIntervalMin: number
  /** 自动偏移起算日（本地 YYYY-MM-DD） */
  autoOffsetBaseDay: string
}

const STORAGE_KEY = 'starflame.exam-board.settings.v1'

export const DENSITY_OPTIONS: Array<{ value: Density; label: string }> = [
  { value: 'compact', label: '最紧凑' },
  { value: 'cozy', label: '紧凑' },
  { value: 'standard', label: '标准' },
  { value: 'wide', label: '宽松' },
]

const DEFAULT_SETTINGS: BoardSettings = {
  defaultRoom: '',
  uiScale: 100,
  density: 'compact',
  hdrHighlight: false,
  reminderBell: false,
  endVoiceReminder: true,
  endFullscreenReminder: true,
  endVoiceVolume: 75,
  reenterEnabled: true,
  reenterMinutes: 10,
  ntpServer: 'ntp.aliyun.com',
  timeOffsetSec: 0,
  autoOffset: false,
  autoOffsetSec: 0,
  autoSync: true,
  syncIntervalMin: 60,
  autoOffsetBaseDay: '',
}

function clampNumber(value: unknown, min: number, max: number, fallback: number, step = 1): number {
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number)) return fallback
  const stepped = Math.round(number / step) * step
  return Math.min(max, Math.max(min, stepped))
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function localDayKey(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
}

function dayIndex(key: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!match) return Number.NaN
  return Math.floor(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000)
}

function normalize(raw: Partial<BoardSettings> | null | undefined): BoardSettings {
  const source = raw && typeof raw === 'object' ? raw : {}
  const density = DENSITY_OPTIONS.some((item) => item.value === source.density) ? (source.density as Density) : DEFAULT_SETTINGS.density
  return {
    defaultRoom: readString(source.defaultRoom).slice(0, 12),
    uiScale: clampNumber(source.uiScale, 50, 200, DEFAULT_SETTINGS.uiScale, 5),
    density,
    hdrHighlight: Boolean(source.hdrHighlight),
    reminderBell: Boolean(source.reminderBell),
    endVoiceReminder: Boolean(source.endVoiceReminder),
    endFullscreenReminder: source.endFullscreenReminder === undefined ? DEFAULT_SETTINGS.endFullscreenReminder : Boolean(source.endFullscreenReminder),
    endVoiceVolume: clampNumber(source.endVoiceVolume, 0, 100, DEFAULT_SETTINGS.endVoiceVolume, 5),
    reenterEnabled: source.reenterEnabled === undefined ? DEFAULT_SETTINGS.reenterEnabled : Boolean(source.reenterEnabled),
    reenterMinutes: clampNumber(source.reenterMinutes, 1, 60, DEFAULT_SETTINGS.reenterMinutes, 1),
    ntpServer: readString(source.ntpServer).slice(0, 100) || DEFAULT_SETTINGS.ntpServer,
    timeOffsetSec: clampNumber(source.timeOffsetSec, -1800, 1800, 0, 0.01),
    autoOffset: Boolean(source.autoOffset),
    autoOffsetSec: clampNumber(source.autoOffsetSec, -60, 60, 0, 0.01),
    autoSync: source.autoSync === undefined ? DEFAULT_SETTINGS.autoSync : Boolean(source.autoSync),
    syncIntervalMin: clampNumber(source.syncIntervalMin, 5, 180, DEFAULT_SETTINGS.syncIntervalMin, 5),
    autoOffsetBaseDay: readString(source.autoOffsetBaseDay),
  }
}

export const settings = reactive<BoardSettings>(normalize(readStored()))

function readStored(): Partial<BoardSettings> | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<BoardSettings> & { version?: number }
    if (!parsed || typeof parsed !== 'object') return null
    // 旧版默认关闭语音提醒；升级后统一按新默认开启（保存过 v2 设置后以用户选择为准）
    if (parsed.version !== 2) parsed.endVoiceReminder = true
    // v3：语音提醒默认音量由 50% 调整为 75%，旧默认值随之迁移
    if (parsed.version !== 3 && parsed.endVoiceVolume === 50) parsed.endVoiceVolume = 75
    return parsed
  } catch {
    return null
  }
}

type Listener = (current: BoardSettings) => void
const listeners = new Set<Listener>()

export function onSettingsChange(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function notifyListeners(): void {
  for (const listener of [...listeners]) listener(settings)
}

/** 自动偏移的起算日：开启当天开始累加，关闭时清空 */
function normalizeAutoOffsetWindow(): void {
  if (settings.autoOffset && !daysBetween(settings.autoOffsetBaseDay, localDayKey())) {
    settings.autoOffsetBaseDay = localDayKey()
  }
  if (!settings.autoOffset) settings.autoOffsetBaseDay = ''
}

function daysBetween(from: string, to: string): number {
  const start = dayIndex(from)
  const end = dayIndex(to)
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0
  return Math.max(0, end - start)
}

/** 已经生效的天数 */
export function autoOffsetDays(now = new Date()): number {
  if (!settings.autoOffset) return 0
  return daysBetween(settings.autoOffsetBaseDay, localDayKey(now))
}

/** 自动偏移当前累计值（秒） */
export function currentAutoOffsetSec(now = new Date()): number {
  return autoOffsetDays(now) * settings.autoOffsetSec
}

/** 手动偏移 + 自动累计，供时钟统一使用 */
export function effectiveTimeOffsetSec(now = new Date()): number {
  return settings.timeOffsetSec + currentAutoOffsetSec(now)
}

/** 把设置写回本地存储，并通知依赖模块 */
export function persistSettings(): void {
  normalizeAutoOffsetWindow()
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...settings, version: 3 }))
  } catch {
    /* 隐私模式或空间不足时忽略，当前会话仍然生效 */
  }
  notifyListeners()
}

export function resetSettings(): void {
  Object.assign(settings, DEFAULT_SETTINGS)
  normalizeAutoOffsetWindow()
  persistSettings()
}
