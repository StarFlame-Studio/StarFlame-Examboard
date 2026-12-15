/**
 * 带行号定位的 JSON 解析器。
 * 目的：导入失败时能说清「第几行、哪个字段」，而不是只丢一句「格式错误」。
 */
export type JsonNode =
  | { kind: 'object'; line: number; col: number; entries: Map<string, JsonNode>; keys: Map<string, { line: number; col: number }> }
  | { kind: 'array'; line: number; col: number; items: JsonNode[] }
  | { kind: 'string'; line: number; col: number; value: string }
  | { kind: 'number'; line: number; col: number; value: number }
  | { kind: 'boolean'; line: number; col: number; value: boolean }
  | { kind: 'null'; line: number; col: number; value: null }

export class JsonLineError extends Error {
  constructor(message: string, readonly line: number, readonly col: number) {
    super(message)
    this.name = 'JsonLineError'
  }
}

export function toPlain(node: JsonNode): unknown {
  switch (node.kind) {
    case 'object': {
      const out: Record<string, unknown> = {}
      for (const [key, child] of node.entries) out[key] = toPlain(child)
      return out
    }
    case 'array':
      return node.items.map((item) => toPlain(item))
    default:
      return node.value
  }
}

export function parseJsonWithLines(text: string): JsonNode {
  let pos = 0
  let line = 1
  let col = 1
  const raw = text.replace(/^\uFEFF/, '')

  const fail = (message: string): never => {
    throw new JsonLineError(message, line, col)
  }

  const peek = (): string => raw[pos] ?? ''

  const advance = (): string => {
    const ch = raw[pos] ?? ''
    pos += 1
    if (ch === '\n') {
      line += 1
      col = 1
    } else {
      col += 1
    }
    return ch
  }

  const skipWs = (): void => {
    while (pos < raw.length && /\s/.test(raw[pos]!)) advance()
  }

  const expectChar = (ch: string, hint: string): void => {
    skipWs()
    if (peek() !== ch) fail(hint)
    advance()
  }

  const parseString = (): { value: string; line: number; col: number } => {
    const startLine = line
    const startCol = col
    if (peek() !== '"') fail('字符串必须用双引号包裹')
    advance()
    let out = ''
    while (pos < raw.length) {
      const ch = advance()
      if (ch === '"') return { value: out, line: startLine, col: startCol }
      if (ch === '\n') {
        line = startLine
        col = startCol
        fail('字符串里不能直接换行，请用 \\n 转义')
      }
      if (ch === '\\') {
        const esc = advance()
        if (esc === 'n') out += '\n'
        else if (esc === 't') out += '\t'
        else if (esc === 'r') out += '\r'
        else if (esc === 'b') out += '\b'
        else if (esc === 'f') out += '\f'
        else if (esc === '"') out += '"'
        else if (esc === '\\') out += '\\'
        else if (esc === '/') out += '/'
        else if (esc === 'u') {
          const hex = raw.slice(pos, pos + 4)
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail('\\u 后面需要 4 位十六进制数')
          for (let i = 0; i < 4; i += 1) advance()
          out += String.fromCharCode(Number.parseInt(hex, 16))
        } else fail('无法识别的转义字符 \\' + esc)
      } else out += ch
    }
    return fail('字符串没有闭合（缺少结尾的双引号）')
  }

  const parseValue = (): JsonNode => {
    skipWs()
    const startLine = line
    const startCol = col
    const ch = peek()
    if (ch === '') return fail('内容意外结束，可能有括号没闭合')
    if (ch === '{') {
      advance()
      const entries = new Map<string, JsonNode>()
      const keys = new Map<string, { line: number; col: number }>()
      skipWs()
      if (peek() === '}') {
        advance()
        return { kind: 'object', line: startLine, col: startCol, entries, keys }
      }
      for (;;) {
        skipWs()
        if (peek() !== '"') fail('对象的字段名必须用双引号包裹')
        const keyInfo = parseString()
        skipWs()
        expectChar(':', '字段名后面缺少冒号')
        const value = parseValue()
        entries.set(keyInfo.value, value)
        keys.set(keyInfo.value, { line: keyInfo.line, col: keyInfo.col })
        skipWs()
        if (peek() === ',') {
          advance()
          skipWs()
          if (peek() === '}') fail('对象里多余的逗号')
          continue
        }
        expectChar('}', '对象缺少结尾的 }')
        return { kind: 'object', line: startLine, col: startCol, entries, keys }
      }
    }
    if (ch === '[') {
      advance()
      const items: JsonNode[] = []
      skipWs()
      if (peek() === ']') {
        advance()
        return { kind: 'array', line: startLine, col: startCol, items }
      }
      for (;;) {
        items.push(parseValue())
        skipWs()
        if (peek() === ',') {
          advance()
          skipWs()
          if (peek() === ']') fail('数组里多余的逗号')
          continue
        }
        expectChar(']', '数组缺少结尾的 ]')
        return { kind: 'array', line: startLine, col: startCol, items }
      }
    }
    if (ch === '"') {
      const info = parseString()
      return { kind: 'string', line: info.line, col: info.col, value: info.value }
    }
    if (ch === '-' || /\d/.test(ch)) {
      const matched = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/.exec(raw.slice(pos))
      if (!matched) return fail('数字格式不正确')
      for (let i = 0; i < matched[0].length; i += 1) advance()
      return { kind: 'number', line: startLine, col: startCol, value: Number(matched[0]) }
    }
    if (raw.startsWith('true', pos)) {
      for (let i = 0; i < 4; i += 1) advance()
      return { kind: 'boolean', line: startLine, col: startCol, value: true }
    }
    if (raw.startsWith('false', pos)) {
      for (let i = 0; i < 5; i += 1) advance()
      return { kind: 'boolean', line: startLine, col: startCol, value: false }
    }
    if (raw.startsWith('null', pos)) {
      for (let i = 0; i < 4; i += 1) advance()
      return { kind: 'null', line: startLine, col: startCol, value: null }
    }
    return fail('无法识别的内容「' + ch + '」')
  }

  const root = parseValue()
  skipWs()
  if (pos < raw.length) fail('JSON 结束后还有多余内容')
  return root
}
