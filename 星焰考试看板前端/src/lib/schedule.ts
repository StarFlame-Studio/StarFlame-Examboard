import type { ExamConfigData } from './types'
import { parseExamTime } from './examTime'
import { dayLabel, timeRangeText } from './clockText'

export interface ScheduleRow {
  name: string
  startTs: number
  endTs: number
  timeText: string
  status: 'past' | 'now' | 'ending' | 'next' | 'starting' | 'upcoming'
  /** 与当前时刻的差值（ms）：未开始为正，进行中为距离结束 */
  remain: number
}

export interface ScheduleDay {
  key: string
  label: string
  rows: ScheduleRow[]
}

export interface ScheduleModel {
  days: ScheduleDay[]
  total: number
  current: ScheduleRow | null
  next: ScheduleRow | null
  lastEnded: ScheduleRow | null
  /** 全部场次都已结束 */
  allPast: boolean
  firstStart: number | null
}

/** 开始前 / 结束前多久进入「即将开始 / 即将结束」状态 */
export const SOON_WINDOW_MS = 15 * 60 * 1000

export function buildSchedule(config: ExamConfigData | null, nowTs: number): ScheduleModel {
  const rows: ScheduleRow[] = []
  for (const info of config?.examInfos ?? []) {
    const start = parseExamTime(info.start)
    const end = parseExamTime(info.end)
    if (!start || !end) continue
    rows.push({
      name: info.name || '未命名科目',
      startTs: start.ts,
      endTs: end.ts,
      timeText: timeRangeText(start.ts, end.ts),
      status: 'upcoming',
      remain: start.ts - nowTs,
    })
  }
  rows.sort((a, b) => a.startTs - b.startTs)

  const current = rows.find((row) => nowTs >= row.startTs && nowTs < row.endTs) ?? null
  const next = rows.find((row) => row.startTs > nowTs) ?? null
  const lastEnded = [...rows].reverse().find((row) => row.endTs <= nowTs) ?? null

  for (const row of rows) {
    if (nowTs >= row.endTs) {
      row.status = 'past'
      row.remain = nowTs - row.endTs
    } else if (nowTs >= row.startTs) {
      row.remain = row.endTs - nowTs
      // 距结束不足 15 分钟：即将结束
      row.status = row.remain <= SOON_WINDOW_MS ? 'ending' : 'now'
    } else {
      row.remain = row.startTs - nowTs
      if (row.remain <= SOON_WINDOW_MS) {
        // 距开始不足 15 分钟：即将开始
        row.status = 'starting'
      } else if (next && row === next && !current) {
        // 有科目正在进行时不高亮下一科目；当前科目结束后再高亮
        row.status = 'next'
      } else {
        row.status = 'upcoming'
      }
    }
  }

  const dayMap = new Map<string, ScheduleDay>()
  for (const row of rows) {
    const date = new Date(row.startTs)
    const key = date.getFullYear() + '-' + (date.getMonth() + 1) + '-' + date.getDate()
    let day = dayMap.get(key)
    if (!day) {
      day = { key, label: dayLabel(row.startTs), rows: [] }
      dayMap.set(key, day)
    }
    day.rows.push(row)
  }

  return {
    days: [...dayMap.values()],
    total: rows.length,
    current,
    next,
    lastEnded,
    allPast: rows.length > 0 && !current && !next,
    firstStart: rows.length ? rows[0]!.startTs : null,
  }
}

/** 把按天分组的结果铺成若干列，尽量让每列行数相近 */
export function splitColumns(days: ScheduleDay[], columns: number): ScheduleDay[][] {
  if (columns <= 1 || days.length === 0) return [days]
  const total = days.reduce((sum, day) => sum + day.rows.length, 0)
  if (days.length <= columns) return days.map((day) => [day])
  const target = Math.ceil(total / columns)
  const result: ScheduleDay[][] = []
  let bucket: ScheduleDay[] = []
  let count = 0
  for (const day of days) {
    if (count > 0 && count + day.rows.length > target && result.length < columns - 1) {
      result.push(bucket)
      bucket = []
      count = 0
    }
    bucket.push(day)
    count += day.rows.length
  }
  if (bucket.length) result.push(bucket)
  return result
}
