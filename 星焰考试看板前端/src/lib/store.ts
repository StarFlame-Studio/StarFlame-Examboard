import type { ExamConfigData, ExamConfigRecord } from './types'
import { DEFAULT_SUBJECTS, type SubjectInfo } from './types'

const STORAGE_KEY = 'starflame.exam-board.configs.v1'
const ACTIVE_KEY = 'starflame.exam-board.active.v1'

function uid(): string {
  const rand = Math.random().toString(36).slice(2, 8)
  return 'cfg_' + Date.now().toString(36) + rand
}

function normalize(data: ExamConfigData): ExamConfigData {
  return {
    examName: data.examName ?? '',
    message: data.message ?? '',
    room: data.room ?? '',
    examInfos: (data.examInfos ?? []).map((item) => ({
      name: item.name ?? '',
      start: item.start ?? '',
      end: item.end ?? '',
      alertTime: Number.isFinite(item.alertTime) ? item.alertTime : 15,
    })),
  }
}

export function loadConfigs(): ExamConfigRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is ExamConfigRecord => Boolean(item) && typeof item === 'object')
      .map((item) => ({ ...normalize(item), id: item.id, createdAt: item.createdAt ?? 0, updatedAt: item.updatedAt ?? 0, origin: item.origin ?? 'manual', originNote: item.originNote }))
  } catch {
    return []
  }
}

export function saveConfigs(list: ExamConfigRecord[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  window.dispatchEvent(new CustomEvent('exam-board:changed'))
}

export function createConfig(data: ExamConfigData, origin: ExamConfigRecord['origin'] = 'manual', originNote?: string): ExamConfigRecord {
  const now = Date.now()
  const record: ExamConfigRecord = { ...normalize(data), id: uid(), createdAt: now, updatedAt: now, origin, originNote }
  const list = loadConfigs()
  list.unshift(record)
  saveConfigs(list)
  return record
}

export function updateConfig(id: string, data: ExamConfigData): ExamConfigRecord | null {
  const list = loadConfigs()
  const index = list.findIndex((item) => item.id === id)
  if (index < 0) return null
  const current = list[index]!
  const next: ExamConfigRecord = { ...normalize(data), id, createdAt: current.createdAt, updatedAt: Date.now(), origin: current.origin, originNote: current.originNote }
  list[index] = next
  saveConfigs(list)
  return next
}

export function deleteConfig(id: string): void {
  saveConfigs(loadConfigs().filter((item) => item.id !== id))
  if (getActiveId() === id) setActiveId('')
}

export function importConfigs(data: ExamConfigData[], origin: ExamConfigRecord['origin'], originNote?: string): ExamConfigRecord[] {
  const now = Date.now()
  const list = loadConfigs()
  const created = data.map((item) => ({ ...normalize(item), id: uid(), createdAt: now, updatedAt: now, origin, originNote }))
  saveConfigs([...created, ...list])
  return created
}

export function getActiveId(): string {
  try {
    return localStorage.getItem(ACTIVE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function setActiveId(id: string): void {
  try {
    if (id) localStorage.setItem(ACTIVE_KEY, id)
    else localStorage.removeItem(ACTIVE_KEY)
  } catch {
    /* 隐私模式下忽略 */
  }
  window.dispatchEvent(new CustomEvent('exam-board:active', { detail: id }))
}

export function getActiveConfig(): ExamConfigRecord | null {
  const list = loadConfigs()
  const id = getActiveId()
  return list.find((item) => item.id === id) ?? list[0] ?? null
}

/** 科目清单：作业板默认科目 + 当前配置里出现过的自定义科目 */
export function subjectCatalog(configs: ExamConfigRecord[]): SubjectInfo[] {
  const extra: SubjectInfo[] = []
  const seen = new Set(DEFAULT_SUBJECTS.map((item) => item.name))
  for (const config of configs) {
    for (const info of config.examInfos) {
      if (!info.name || seen.has(info.name)) continue
      seen.add(info.name)
      extra.push({ code: 'custom-' + info.name, name: info.name, color: '#8A93A6', icon: 'mdi-book-outline' })
    }
  }
  return [...DEFAULT_SUBJECTS, ...extra]
}

export function subjectColor(name: string): string {
  return DEFAULT_SUBJECTS.find((item) => item.name === name)?.color ?? '#8A93A6'
}
