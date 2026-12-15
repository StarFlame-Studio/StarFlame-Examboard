/** 科目口径与星焰作业板 packages/shared/src/constants.ts 的 DEFAULT_SUBJECTS 保持一致 */
export interface SubjectInfo {
  code: string
  name: string
  color: string
  icon: string
}

export const DEFAULT_SUBJECTS: SubjectInfo[] = [
  { code: 'chinese', name: '语文', color: '#FF6B2C', icon: 'mdi-book-open-page-variant' },
  { code: 'math', name: '数学', color: '#4C8DFF', icon: 'mdi-function-variant' },
  { code: 'english', name: '英语', color: '#37C6A6', icon: 'mdi-alphabetical' },
  { code: 'physics', name: '物理', color: '#8E7CFF', icon: 'mdi-atom' },
  { code: 'chemistry', name: '化学', color: '#41B883', icon: 'mdi-flask-outline' },
  { code: 'biology', name: '生物', color: '#7DC242', icon: 'mdi-leaf' },
  { code: 'politics', name: '政治', color: '#E05A5A', icon: 'mdi-account-group-outline' },
  { code: 'history', name: '历史', color: '#C08B4B', icon: 'mdi-bank-outline' },
  { code: 'geography', name: '地理', color: '#3FA9F5', icon: 'mdi-earth' },
  { code: 'other', name: '其他', color: '#8A93A6', icon: 'mdi-dots-horizontal-circle-outline' },
]

/** 单堂考试：与星焰作业板一致，名称为科目名 */
export interface ExamInfo {
  name: string
  /** 展示与存储格式统一为 YYYY/MM/DD HH:mm */
  start: string
  end: string
  alertTime: number
}

/** 与 .json / 公开接口完全一致的存储结构 */
export interface ExamConfigData {
  examName: string
  message: string
  room: string
  examInfos: ExamInfo[]
}

export interface ExamConfigRecord extends ExamConfigData {
  id: string
  createdAt: number
  updatedAt: number
  /** 导入来源：remote（远程链接）/ json（粘贴或文件）/ manual（手工新建） */
  origin: 'manual' | 'json' | 'remote'
  originNote?: string
}

/** 编辑器草稿：时间用 datetime-local 的 YYYY-MM-DDTHH:mm */
export interface ExamConfigDraft {
  examName: string
  message: string
  room: string
  rows: Array<{ name: string; start: string; end: string }>
}
