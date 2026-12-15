/** 跨页面的一次性提示（例如删除后回到首页显示结果） */
const KEY = 'starflame.exam-board.flash.v1'

export function setFlash(message: string): void {
  try {
    sessionStorage.setItem(KEY, message)
  } catch {
    /* 隐私模式或存储不可用时忽略 */
  }
}

export function takeFlash(): string {
  try {
    const value = sessionStorage.getItem(KEY) ?? ''
    if (value) sessionStorage.removeItem(KEY)
    return value
  } catch {
    return ''
  }
}
