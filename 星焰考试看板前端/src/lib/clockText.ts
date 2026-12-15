const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

export function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function clockParts(date: Date): { hh: string; mm: string; ss: string } {
  return { hh: pad2(date.getHours()), mm: pad2(date.getMinutes()), ss: pad2(date.getSeconds()) }
}

export function dateText(date: Date): string {
  return date.getFullYear() + ' 年 ' + (date.getMonth() + 1) + ' 月 ' + date.getDate() + ' 日'
}

export function weekdayText(date: Date): string {
  return WEEKDAYS[date.getDay()] ?? ''
}

export function timeRangeText(startTs: number, endTs: number): string {
  const start = new Date(startTs)
  const end = new Date(endTs)
  return pad2(start.getHours()) + ':' + pad2(start.getMinutes()) + ' - ' + pad2(end.getHours()) + ':' + pad2(end.getMinutes())
}

export function dayLabel(ts: number): string {
  const date = new Date(ts)
  return (date.getMonth() + 1) + ' 月 ' + date.getDate() + ' 日 ' + (WEEKDAYS[date.getDay()] ?? '')
}

/** 毫秒差 → 中文时长，用于倒计时（精确到秒，逐秒刷新） */
export function durationText(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (days > 0) return days + ' 天 ' + pad2(hours) + ' 小时 ' + pad2(minutes) + ' 分 ' + pad2(seconds) + ' 秒'
  if (hours > 0) return hours + ' 小时 ' + pad2(minutes) + ' 分 ' + pad2(seconds) + ' 秒'
  if (minutes > 0) return minutes + ' 分 ' + pad2(seconds) + ' 秒'
  return seconds + ' 秒'
}
