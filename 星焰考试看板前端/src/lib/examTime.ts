const PAD = (n: number) => String(n).padStart(2, '0')

/** 严格解析：只接受 YYYY/MM/DD HH:mm(:ss)? 与 YYYY-MM-DD HH:mm(:ss)?、ISO 三种写法 */
const SLASH_OR_DASH = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/
const ISO = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?$/

export interface ParsedTime {
  /** 本地时间戳 */
  ts: number
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

export function parseExamTime(input: string): ParsedTime | null {
  const text = String(input ?? '').trim()
  if (!text) return null
  const isoLike = ISO.test(text)
  const match = (isoLike ? ISO : SLASH_OR_DASH).exec(text)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  const second = Number(match[6] ?? 0)
  if (month < 1 || month > 12) return null
  if (day < 1 || day > 31) return null
  if (hour > 23 || minute > 59 || second > 59) return null
  const date = isoLike ? new Date(text) : new Date(year, month - 1, day, hour, minute, second)
  if (isoLike && Number.isNaN(date.getTime())) return null
  if (!isoLike) {
    // 拒绝 2 月 30 日这类被 Date 静默进位的写法
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  }
  return {
    ts: date.getTime(),
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: date.getHours(),
    minute: date.getMinutes(),
  }
}

/** 存储 / 展示格式：YYYY/MM/DD HH:mm */
export function formatExamTime(value: string | number | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return (
    date.getFullYear() + '/' + PAD(date.getMonth() + 1) + '/' + PAD(date.getDate()) +
    ' ' + PAD(date.getHours()) + ':' + PAD(date.getMinutes())
  )
}

/** datetime-local 需要的 YYYY-MM-DDTHH:mm */
export function toLocalInput(value: string | number | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return (
    date.getFullYear() + '-' + PAD(date.getMonth() + 1) + '-' + PAD(date.getDate()) +
    'T' + PAD(date.getHours()) + ':' + PAD(date.getMinutes())
  )
}

export function fromLocalInput(value: string): string {
  const parsed = parseExamTime(value)
  return parsed ? formatExamTime(parsed.ts) : ''
}

export function dateKey(ts: number): string {
  const date = new Date(ts)
  return date.getFullYear() + '-' + PAD(date.getMonth() + 1) + '-' + PAD(date.getDate())
}
