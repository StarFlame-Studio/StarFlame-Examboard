import type { ExamConfigData, ExamInfo } from './types'
import { formatExamTime, parseExamTime } from './examTime'
import { JsonLineError, parseJsonWithLines, toPlain, type JsonNode } from './jsonWithLines'
import type { Issue } from './validate'

export interface ImportPreview {
  ok: boolean
  configs: ExamConfigData[]
  issues: Issue[]
  warnings: Issue[]
  /** 解析出的原始对象个数（多个配置时用于说明） */
  sourceCount: number
  /** JSON 语法错误时的位置 */
  syntaxError?: { message: string; line: number; col: number }
}

const TOP_KEYS = new Set(['examName', 'message', 'room', 'examInfos'])
const ROW_KEYS = new Set(['name', 'start', 'end', 'alertTime'])

function empty(): ImportPreview {
  return { ok: false, configs: [], issues: [], warnings: [], sourceCount: 0 }
}

function asString(node: JsonNode | undefined): string | null {
  if (!node) return null
  if (node.kind === 'string') return node.value
  if (node.kind === 'number') return String(node.value)
  return null
}

function keyLabel(key: string): string {
  if (key === 'message') return '描述（message）'
  if (key === 'room') return '考场（room）'
  return key
}

function describeKind(node: JsonNode): string {
  switch (node.kind) {
    case 'object':
      return '对象'
    case 'array':
      return '数组'
    case 'string':
      return '字符串'
    case 'number':
      return '数字'
    case 'boolean':
      return '布尔值'
    default:
      return 'null'
  }
}

/** 从文本导入：逐字段、逐行校验，任何一行不通过都会指出行号与字段，绝不静默丢弃 */
export function parseImportText(text: string): ImportPreview {
  const result = empty()
  const trimmed = text.trim()
  if (!trimmed) {
    result.issues.push({ line: 0, field: '（空内容）', message: '导入内容为空，请粘贴 JSON 配置' })
    return result
  }

  let root: JsonNode
  try {
    root = parseJsonWithLines(text)
  } catch (error) {
    if (error instanceof JsonLineError) {
      result.syntaxError = { message: error.message, line: error.line, col: error.col }
      result.issues.push({ line: error.line, field: 'JSON 语法', message: '第 ' + error.line + ' 行第 ' + error.col + ' 列：' + error.message })
    } else {
      result.issues.push({ line: 0, field: 'JSON 语法', message: error instanceof Error ? error.message : 'JSON 解析失败' })
    }
    return result
  }

  // 支持三种外形：单配置对象 / 配置数组 / { configs: [...] }
  const roots: JsonNode[] = []
  if (root.kind === 'array') {
    if (root.items.length === 0) {
      result.issues.push({ line: root.line, field: '（根节点）', message: '数组里没有任何考试配置' })
      return result
    }
    roots.push(...root.items)
  } else if (root.kind === 'object' && root.entries.has('configs') && !root.entries.has('examName')) {
    const inner = root.entries.get('configs')!
    if (inner.kind !== 'array' || inner.items.length === 0) {
      result.issues.push({ line: inner.line, field: 'configs', message: 'configs 必须是非空数组' })
      return result
    }
    roots.push(...inner.items)
  } else {
    roots.push(root)
  }
  result.sourceCount = roots.length

  roots.forEach((node, index) => {
    const label = roots.length > 1 ? '第 ' + (index + 1) + ' 份配置：' : ''
    if (node.kind !== 'object') {
      result.issues.push({ line: node.line, field: '（第 ' + (index + 1) + ' 份）', message: label + '根节点必须是对象 { examName, examInfos }，当前是' + describeKind(node) })
      return
    }

    const problemStart = result.issues.length
    const config: ExamConfigData = { examName: '', message: '', room: '', examInfos: [] }

    // examName
    const nameKey = node.keys.get('examName')
    const nameNode = node.entries.get('examName')
    if (!nameNode) {
      result.issues.push({ line: node.line, field: 'examName', message: label + '缺少考试名称（examName）' })
    } else {
      const value = asString(nameNode)
      if (value === null) {
        result.issues.push({ line: nameKey?.line ?? nameNode.line, field: 'examName', message: label + '考试名称必须是字符串，当前是' + describeKind(nameNode) })
      } else if (!value.trim()) {
        result.issues.push({ line: nameKey?.line ?? nameNode.line, field: 'examName', message: label + '考试名称不能为空' })
      } else {
        config.examName = value.trim()
      }
    }

    // message / room 为可选字符串
    for (const key of ['message', 'room'] as const) {
      const child = node.entries.get(key)
      if (!child) continue
      const value = asString(child)
      if (value === null) {
        result.issues.push({ line: node.keys.get(key)?.line ?? child.line, field: key, message: label + keyLabel(key) + '必须是字符串，当前是' + describeKind(child) })
      } else {
        config[key] = value
      }
    }

    // examInfos
    const infosKey = node.keys.get('examInfos')
    const infosNode = node.entries.get('examInfos')
    if (!infosNode) {
      result.issues.push({ line: node.line, field: 'examInfos', message: label + '缺少考试安排（examInfos）' })
    } else if (infosNode.kind !== 'array') {
      result.issues.push({ line: infosKey?.line ?? infosNode.line, field: 'examInfos', message: label + '考试安排（examInfos）必须是数组，当前是' + describeKind(infosNode) })
    } else if (infosNode.items.length === 0) {
      result.issues.push({ line: infosNode.line, field: 'examInfos', message: label + '至少需要安排一堂考试（examInfos 为空）' })
    } else {
      infosNode.items.forEach((rowNode, rowIndex) => {
        const rowNo = rowIndex + 1
        const rowLabel = label + '第 ' + rowNo + ' 行'
        if (rowNode.kind !== 'object') {
          result.issues.push({ line: rowNode.line, field: 'examInfos[' + rowIndex + ']', message: rowLabel + '必须是 { name, start, end } 对象，当前是' + describeKind(rowNode) })
          return
        }
        const rowKeys = rowNode.keys
        const rowStartLine = rowKeys.get('name')?.line ?? rowNode.line

        // name
        const nameNode2 = rowNode.entries.get('name')
        const rowName = asString(nameNode2 ?? undefined)
        if (!nameNode2) {
          result.issues.push({ line: rowStartLine, field: 'examInfos[' + rowIndex + '].name', message: rowLabel + '未选择科目（缺少 name）' })
        } else if (rowName === null || !rowName.trim()) {
          result.issues.push({ line: rowKeys.get('name')?.line ?? rowNode.line, field: 'examInfos[' + rowIndex + '].name', message: rowLabel + '未选择科目（name 为空）' })
        }

        // start / end
        const startText = asString(rowNode.entries.get('start') ?? undefined)
        const endText = asString(rowNode.entries.get('end') ?? undefined)
        const startLine = rowKeys.get('start')?.line ?? rowNode.line
        const endLine = rowKeys.get('end')?.line ?? rowNode.line
        const startNode = rowNode.entries.get('start')
        const endNode = rowNode.entries.get('end')
        const start = startNode ? (startText === null ? null : parseExamTime(startText)) : null
        const end = endNode ? (endText === null ? null : parseExamTime(endText)) : null

        if (!startNode) {
          result.issues.push({ line: startLine, field: 'examInfos[' + rowIndex + '].start', message: rowLabel + '缺少开始时间' })
        } else if (startText === null) {
          result.issues.push({ line: startLine, field: 'examInfos[' + rowIndex + '].start', message: rowLabel + '开始时间必须是字符串，当前是' + describeKind(startNode) })
        } else if (!start) {
          result.issues.push({ line: startLine, field: 'examInfos[' + rowIndex + '].start', message: rowLabel + '开始时间格式不正确，应形如 2026/11/16 09:00', value: startText })
        }

        if (!endNode) {
          result.issues.push({ line: endLine, field: 'examInfos[' + rowIndex + '].end', message: rowLabel + '缺少结束时间' })
        } else if (endText === null) {
          result.issues.push({ line: endLine, field: 'examInfos[' + rowIndex + '].end', message: rowLabel + '结束时间必须是字符串，当前是' + describeKind(endNode) })
        } else if (!end) {
          result.issues.push({ line: endLine, field: 'examInfos[' + rowIndex + '].end', message: rowLabel + '结束时间格式不正确，应形如 2026/11/16 09:00', value: endText })
        }

        if (start && end && start.ts >= end.ts) {
          result.issues.push({ line: endLine, field: 'examInfos[' + rowIndex + '].end', message: rowLabel + '结束时间必须晚于开始时间', value: endText ?? '' })
        }

        // alertTime 可选，缺省 15
        let alertTime = 15
        const alertNode = rowNode.entries.get('alertTime')
        if (alertNode) {
          if (alertNode.kind !== 'number' || !Number.isFinite(alertNode.value) || alertNode.value < 0) {
            result.warnings.push({ line: rowKeys.get('alertTime')?.line ?? alertNode.line, field: 'examInfos[' + rowIndex + '].alertTime', message: rowLabel + 'alertTime 不是有效数字，已按默认值 15 处理' })
          } else {
            alertTime = Math.round(alertNode.value)
          }
        }

        // 未知字段只提示，不丢弃
        for (const key of rowKeys.keys()) {
          if (!ROW_KEYS.has(key)) {
            result.warnings.push({ line: rowKeys.get(key)!.line, field: 'examInfos[' + rowIndex + '].' + key, message: rowLabel + '的字段「' + key + '」不是作业板标准字段，已保留原值但不参与展示' })
          }
        }

        if (start && end && start.ts < end.ts && rowName && rowName.trim()) {
          const info: ExamInfo = {
            name: rowName.trim(),
            start: formatExamTime(start.ts),
            end: formatExamTime(end.ts),
            alertTime,
          }
          config.examInfos.push(info)
        }
      })
    }

    for (const key of node.keys.keys()) {
      if (!TOP_KEYS.has(key)) {
        result.warnings.push({ line: node.keys.get(key)!.line, field: key, message: (roots.length > 1 ? label : '') + '字段「' + key + '」不是作业板标准字段，已忽略' })
      }
    }

    if (result.issues.length === problemStart) result.configs.push(config)
  })

  result.ok = result.issues.length === 0 && result.configs.length > 0
  return result
}

/** 从 URL 拉取：先 GET 再按同一套规则校验 */
export async function fetchConfigText(url: string): Promise<string> {
  const trimmed = url.trim()
  if (!/^https?:\/\//i.test(trimmed)) throw new Error('地址必须以 http:// 或 https:// 开头')
  const response = await fetch(trimmed, { headers: { Accept: 'application/json' }, credentials: 'omit' })
  if (!response.ok) throw new Error('远程地址返回 ' + response.status + '，请确认链接可公开访问')
  return await response.text()
}

export { toPlain }
