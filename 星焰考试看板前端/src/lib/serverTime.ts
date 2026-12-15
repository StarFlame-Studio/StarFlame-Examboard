/**
 * 与星焰作业板 lib/serverTime.ts 同一套口径：
 * GET /public/time 取服务器时间，用请求中点抵消半程 RTT，本地时钟 + offset = 校准后时间。
 * 偏移量、自动同步与同步间隔读取看板设置，设置页可直接查看状态并手动同步。
 * 注意：设置里的「时间偏移 / 自动偏移」只作用于考试开始、结束时间的判断（examNow），
 * 屏幕时钟与日期始终使用校准后的真实时间（serverNow）。
 */
import { reactive } from 'vue'
import { effectiveTimeOffsetSec, onSettingsChange, settings } from './settings'

const PUBLIC_TIME = 'https://zyapi.yanhuoyiyou.cn/api/public/time'

interface TimeResponse {
  now?: number
  iso?: string
  configuredSource?: 'aliyun' | 'local' | 'custom'
  host?: string
  stale?: boolean
  intervalMin?: number
}

export interface TimeSyncState {
  /** 服务器时间与本地时钟的差值（毫秒） */
  offsetMs: number
  syncing: boolean
  synced: boolean
  lastSyncAt: number
  lastError: string
  host: string
  configuredSource: 'aliyun' | 'local' | 'custom' | ''
  stale: boolean
  /** 服务端建议的同步间隔，仅用于展示 */
  serverIntervalMin: number
}

export const syncState = reactive<TimeSyncState>({
  offsetMs: 0,
  syncing: false,
  synced: false,
  lastSyncAt: 0,
  lastError: '',
  host: '',
  configuredSource: '',
  stale: false,
  serverIntervalMin: 0,
})

let timer: number | undefined
let started = false
let generation = 0
let unregisterSettings: (() => void) | null = null

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatClock(date: Date): string {
  return pad2(date.getHours()) + ':' + pad2(date.getMinutes()) + ':' + pad2(date.getSeconds())
}

export function formatDateTime(date: Date): string {
  return date.getFullYear() + '/' + pad2(date.getMonth() + 1) + '/' + pad2(date.getDate()) + ' ' + formatClock(date)
}

export async function syncNow(): Promise<void> {
  if (syncState.syncing) return
  const current = ++generation
  syncState.syncing = true
  const startedAt = performance.now()
  try {
    const response = await fetch(PUBLIC_TIME, { cache: 'no-store', headers: { Accept: 'application/json' } })
    if (!response.ok) throw new Error('时间服务返回 ' + response.status)
    const data = (await response.json()) as TimeResponse
    if (typeof data.now !== 'number' || !Number.isFinite(data.now)) throw new Error('时间服务数据无效')
    if (current !== generation) return
    const rtt = performance.now() - startedAt
    if (data.configuredSource === 'local') syncState.offsetMs = 0
    else syncState.offsetMs = data.now - (Date.now() - rtt / 2)
    syncState.host = typeof data.host === 'string' ? data.host : ''
    syncState.configuredSource = data.configuredSource ?? ''
    syncState.stale = Boolean(data.stale)
    syncState.serverIntervalMin = typeof data.intervalMin === 'number' ? data.intervalMin : 0
    syncState.synced = true
    syncState.lastSyncAt = Date.now()
    syncState.lastError = ''
  } catch (error) {
    if (current !== generation) return
    // 失败时保留上一次成功校准的差值，避免短暂断网把时钟打回本地时间
    syncState.lastError = error instanceof Error ? error.message : '时间同步失败'
  } finally {
    if (current === generation) syncState.syncing = false
  }
}

function scheduleAutoSync(): void {
  if (timer) {
    window.clearInterval(timer)
    timer = undefined
  }
  if (!settings.autoSync) return
  const minutes = Math.min(1440, Math.max(1, Math.round(settings.syncIntervalMin) || 60))
  timer = window.setInterval(() => void syncNow(), minutes * 60_000)
}

export function startTimeSync(): void {
  if (!unregisterSettings) unregisterSettings = onSettingsChange(() => scheduleAutoSync())
  if (started) return
  started = true
  scheduleAutoSync()
  void syncNow()
}

export function stopTimeSync(): void {
  if (timer) window.clearInterval(timer)
  timer = undefined
  if (unregisterSettings) {
    unregisterSettings()
    unregisterSettings = null
  }
  started = false
}

/** 校准后的真实当前时间：只含服务器校时差值，不含用户偏移。时钟、日期展示用它 */
export function serverNow(): Date {
  return new Date(Date.now() + syncState.offsetMs)
}

/** 考试判定用时间：真实校时 + 用户手动/自动偏移，只影响考试开始、结束与倒计时 */
export function examNow(): Date {
  return new Date(Date.now() + syncState.offsetMs + effectiveTimeOffsetSec() * 1000)
}

export function timeSourceLabel(): string {
  if (!syncState.synced) return '本地时间'
  if (syncState.configuredSource === 'local') return '本地时间'
  return syncState.lastError || syncState.stale ? '离线校准' : '已校准'
}

export function syncStatusLabel(): string {
  if (syncState.syncing) return '校准中'
  if (syncState.lastError) return '同步失败'
  if (!syncState.synced) return '未同步'
  if (syncState.stale) return '缓存校准'
  return '已校准'
}

export function lastSyncText(): string {
  if (!syncState.lastSyncAt) return '尚未同步'
  return formatClock(new Date(syncState.lastSyncAt))
}
