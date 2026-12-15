import type { ExamConfigData } from './types'
import { DEFAULT_SUBJECTS } from './types'
import { parseExamTime, formatExamTime } from './examTime'

/** 校验问题：直接对应作业板「第 N 行 …」文案，额外补上字段名与原始值 */
export interface Issue {
  /** 源文件行号；本地编辑时为 0 */
  line: number
  /** 字段路径，如 examInfos[0].start */
  field: string
  /** 面向用户的说明 */
  message: string
  /** 原始值，便于用户核对 */
  value?: string
}

const SUBJECT_NAMES = DEFAULT_SUBJECTS.map((item) => item.name)

export interface ValidateResult {
  ok: boolean
  data: ExamConfigData
  issues: Issue[]
  warnings: Issue[]
}

function isBlank(value: string): boolean {
  return !value || !value.trim()
}

/** 本地编辑 / 保存前的校验，规则与作业板 ExamConfigEditor 完全一致 */
export function validateDraft(draft: { examName: string; message: string; room: string; rows: Array<{ name: string; start: string; end: string }> }): ValidateResult {
  const issues: Issue[] = []
  const warnings: Issue[] = []
  const data: ExamConfigData = { examName: draft.examName.trim(), message: draft.message.trim(), room: draft.room.trim(), examInfos: [] }

  if (!draft.examName.trim()) issues.push({ line: 0, field: 'examName', message: '考试名称不能为空' })
  if (draft.rows.length === 0) issues.push({ line: 0, field: 'examInfos', message: '至少需要安排一堂考试' })

  draft.rows.forEach((row, index) => {
    const rowNo = index + 1
    if (!row.name) issues.push({ line: 0, field: 'examInfos[' + index + '].name', message: '第 ' + rowNo + ' 行未选择科目' })
    if (!row.start) issues.push({ line: 0, field: 'examInfos[' + index + '].start', message: '第 ' + rowNo + ' 行缺少开始时间' })
    if (!row.end) issues.push({ line: 0, field: 'examInfos[' + index + '].end', message: '第 ' + rowNo + ' 行缺少结束时间' })
    if (row.start && row.end) {
      const start = parseExamTime(row.start)
      const end = parseExamTime(row.end)
      if (start && end) {
        if (start.ts >= end.ts) issues.push({ line: 0, field: 'examInfos[' + index + '].end', message: '第 ' + rowNo + ' 行结束时间必须晚于开始时间', value: formatExamTime(end.ts) })
      } else {
        if (!start) issues.push({ line: 0, field: 'examInfos[' + index + '].start', message: '第 ' + rowNo + ' 行开始时间格式不正确', value: row.start })
        if (!end) issues.push({ line: 0, field: 'examInfos[' + index + '].end', message: '第 ' + rowNo + ' 行结束时间格式不正确', value: row.end })
      }
    }
    if (row.name && row.start && row.end) {
      data.examInfos.push({ name: row.name.trim(), start: row.start, end: row.end, alertTime: 15 })
    }
  })

  return { ok: issues.length === 0, data, issues, warnings }
}

export { SUBJECT_NAMES }
