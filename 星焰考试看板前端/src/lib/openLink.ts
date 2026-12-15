/**
 * 从星焰作业板「打开星焰考试看板」带来的 URL 参数：
 *   cfg  = base64url(JSON) 考试配置
 *   off  = 当前课铃偏移秒数（→ 时间偏移）
 *   aon  = 1/0 是否开启自动时间偏移（→ 自动时间偏移开关）
 *   aoff = 每天自动偏移增量秒数（→ 自动时间偏移增量）
 *   base = 上次累加日 YYYY-MM-DD（→ 自动偏移起算日，缺省/无效时按今天起算）
 *
 * 在应用挂载前执行：导入/更新配置、设为当前配置、写入时间偏移设置、清掉 query 并进入 #/screen。
 */
import { parseImportText } from './importConfig'
import { loadConfigs, importConfigs, updateConfig, setActiveId } from './store'
import { settings, persistSettings, localDayKey } from './settings'

export const OPEN_LINK_NOTE = '从星焰作业板打开'

let openedFromBoard = false

export function wasOpenedFromBoard(): boolean {
  return openedFromBoard
}

function decodeBase64Url(text: string): string | null {
  try {
    const normalized = text.replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0))
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  } catch {
    return null
  }
}

function sameConfig(a: { examName: string; message: string; room?: string; examInfos: Array<{ name: string; start: string; end: string; alertTime?: number }> }, b: typeof a): boolean {
  const norm = (c: typeof a) => JSON.stringify({
    examName: c.examName ?? '',
    message: c.message ?? '',
    room: c.room ?? '',
    examInfos: (c.examInfos ?? []).map((r) => ({ name: r.name ?? '', start: r.start ?? '', end: r.end ?? '', alertTime: Number.isFinite(r.alertTime) ? r.alertTime : 15 })),
  })
  return norm(a) === norm(b)
}

function parseFinite(value: string | null): number | null {
  if (value === null || value.trim() === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

/** 解析并应用 URL 参数；返回是否来自作业板跳转 */
export function applyOpenLink(): boolean {
  if (typeof window === 'undefined') return false
  const params = new URLSearchParams(window.location.search)
  const cfgText = params.get('cfg')
  if (!cfgText && !params.has('off') && !params.has('aon') && !params.has('aoff')) return false

  openedFromBoard = true

  if (cfgText) {
    const json = decodeBase64Url(cfgText)
    const preview = json ? parseImportText(json) : null
    if (preview?.ok && preview.configs[0]) {
      const data = preview.configs[0]
      const existing = loadConfigs().find((item) => item.examName === data.examName)
      if (existing) {
        if (!sameConfig(existing, data)) updateConfig(existing.id, data)
        setActiveId(existing.id)
      } else {
        const created = importConfigs([data], 'remote', OPEN_LINK_NOTE)
        if (created[0]) setActiveId(created[0].id)
      }
    }
  }

  const off = parseFinite(params.get('off'))
  if (off !== null) settings.timeOffsetSec = Math.round(off * 100) / 100

  const aon = params.get('aon')
  if (aon === '1' || aon === '0') settings.autoOffset = aon === '1'

  const aoff = parseFinite(params.get('aoff'))
  if (aoff !== null) settings.autoOffsetSec = Math.round(aoff * 100) / 100

  const base = params.get('base')
  if (base && /^\d{4}-\d{2}-\d{2}$/.test(base)) settings.autoOffsetBaseDay = base
  else if (settings.autoOffset) settings.autoOffsetBaseDay = localDayKey()

  persistSettings()

  // 清掉 query，避免刷新时重复导入；同时进入全屏看板路由
  try {
    window.history.replaceState(null, '', window.location.pathname + window.location.hash.replace(/^#.*$/, '') + '#/screen')
  } catch {
    /* 忽略 */
  }
  if (!window.location.hash.startsWith('#/screen')) window.location.hash = '#/screen'
  return true
}
