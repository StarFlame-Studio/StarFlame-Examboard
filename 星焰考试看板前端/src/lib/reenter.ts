/**
 * 退出全屏看板后的「自动重回」计时器。
 *
 * 语义：
 * - 只在考试进行中退出看板时开始计时；
 * - 计时只存在于当前页面（sessionStorage 仅用于刷新后接着计时），关闭网站即失效；
 * - 到点后广播事件，由 App 决定是否真的回到看板（会再次确认考试仍在进行）。
 */

import type { ExamConfigRecord } from './types'
import { buildSchedule } from './schedule'

const STORE_KEY = 'starflame.exam-board.reenter.v1'
/** setTimeout 的上限约 24.8 天，这里再收一层，避免异常的存储值导致立即触发 */
const MAX_DELAY = 6 * 60 * 60 * 1000

interface Pending {
  configId: string
  deadline: number
}

let timer: number | undefined
let pending: Pending | null = null

/** 指定时刻是否有考试正在进行 */
export function examInProgress(config: ExamConfigRecord | null, nowTs = Date.now()): boolean {
  if (!config) return false
  return Boolean(buildSchedule(config, nowTs).current)
}

function writePending(value: Pending | null): void {
  try {
    if (value) window.sessionStorage.setItem(STORE_KEY, JSON.stringify(value))
    else window.sessionStorage.removeItem(STORE_KEY)
  } catch {
    /* 隐私模式或存储禁用时忽略，内存计时仍生效 */
  }
}

function readPending(): Pending | null {
  try {
    const raw = window.sessionStorage.getItem(STORE_KEY)
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<Pending> | null
    if (!value || typeof value.configId !== 'string' || !Number.isFinite(value.deadline)) return null
    return { configId: value.configId, deadline: Number(value.deadline) }
  } catch {
    return null
  }
}

function clearTimer(): void {
  if (timer !== undefined) {
    window.clearTimeout(timer)
    timer = undefined
  }
}

function fire(configId: string): void {
  clearTimer()
  pending = null
  writePending(null)
  window.dispatchEvent(new CustomEvent('exam-board:reenter', { detail: { configId } }))
}

function schedule(configId: string, deadline: number): void {
  pending = { configId, deadline }
  clearTimer()
  const delay = Math.min(MAX_DELAY, Math.max(0, deadline - Date.now()))
  timer = window.setTimeout(() => fire(configId), delay)
}

/** 退出看板时调用：设定到点重回；minutes 为 0 或负数时不安排 */
export function armReenter(configId: string, minutes: number): void {
  const safeMinutes = Number.isFinite(minutes) ? Math.max(0, Math.min(60, minutes)) : 10
  if (!configId || safeMinutes <= 0) {
    cancelReenter()
    return
  }
  const value: Pending = { configId, deadline: Date.now() + safeMinutes * 60_000 }
  writePending(value)
  schedule(value.configId, value.deadline)
}

/** 取消待执行的自动重回（手动重进看板、关闭开关、考试已结束时调用） */
export function cancelReenter(): void {
  clearTimer()
  pending = null
  writePending(null)
}

/** 待执行任务的配置 ID；无待执行任务时返回 null */
export function pendingConfigId(): string | null {
  return pending?.configId ?? readPending()?.configId ?? null
}

/** 页面加载时调用：如果刷新前还在计时，接着计时（已过点则立即触发一次） */
export function resumeReenter(): void {
  const stored = readPending()
  if (!stored) return
  if (stored.deadline - Date.now() > MAX_DELAY) {
    writePending(null)
    return
  }
  schedule(stored.configId, stored.deadline)
}
