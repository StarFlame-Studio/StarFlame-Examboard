/**
 * v-auto-scroll：当文案超出容器被折叠时，改为自动滚动显示。
 *
 * 用途：全屏看板是展示屏，没人会去拖滚动条，所以单行超长文案用「来回平移」，
 * 多行/列表超长内容用「纵向滚动」。内容没超出时指令完全静默（不改样式、不开动画）。
 *
 * 用法：
 *   <span v-auto-scroll>单行超长文案</span>
 *   <span v-auto-scroll="{ axis: 'y' }">两行高度内纵向滚动</span>
 *   <span v-auto-scroll="{ speed: 24, hold: 2000 }">自定义速度/端点停留</span>
 *
 * 细节：
 * - 元素自身必须是可滚动盒（block/inline-block/flex item），inline 元素请先给 display。
 * - 只在 scrollWidth/scrollHeight 超过可视区时才启动；尺寸变化（ResizeObserver）、
 *   文案变化（MutationObserver）、字体加载完成后会重新测量并从头播放。
 * - 用户系统开启「减少动态效果」时不自动播放，只把元素设为可手动滚动。
 */
import type { Directive } from 'vue'

export interface AutoScrollOptions {
  /** 滚动方向：x 横向单行文案，y 纵向多行文案/列表 */
  axis?: 'x' | 'y'
  /** 滚动速度，像素/秒 */
  speed?: number
  /** 到达端点后的停留时间，毫秒 */
  hold?: number
}

const DEFAULT_SPEED = 34
const DEFAULT_HOLD = 1400
const IDLE_RECHECK = 800

interface Control {
  stop: () => void
  /** 参数签名：updated 时参数没变就只重测，不重建（避免看板每秒重绘把动画反复归零） */
  key: string
  restart: () => void
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

function createKey(options: AutoScrollOptions): string {
  return JSON.stringify({
    axis: options.axis ?? 'x',
    speed: Math.max(8, options.speed ?? DEFAULT_SPEED),
    hold: Math.max(0, options.hold ?? DEFAULT_HOLD),
  })
}

function overflowOf(el: HTMLElement, axis: 'x' | 'y'): number {
  return Math.max(0, axis === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth)
}

function setOffset(el: HTMLElement, axis: 'x' | 'y', value: number): void {
  if (axis === 'y') el.scrollTop = value
  else el.scrollLeft = value
}

function create(el: HTMLElement, options: AutoScrollOptions): Control {
  const axis = options.axis ?? 'x'
  const speed = Math.max(8, options.speed ?? DEFAULT_SPEED)
  const hold = Math.max(0, options.hold ?? DEFAULT_HOLD)
  const key = createKey(options)

  el.classList.add('auto-scroll')
  el.style.overflow = 'hidden'
  if (axis === 'x') el.style.whiteSpace = 'nowrap'
  else el.style.overflowWrap = 'break-word'

  if (prefersReducedMotion()) {
    el.style.overflow = 'auto'
    return {
      key,
      restart: () => {},
      stop: () => el.classList.remove('auto-scroll'),
    }
  }

  let raf = 0
  let timer = 0
  let stopped = false
  let startedAt = 0
  let lastLimit = -1

  const clear = () => {
    if (raf) cancelAnimationFrame(raf)
    if (timer) clearTimeout(timer)
    raf = 0
    timer = 0
  }

  const frame = () => {
    raf = 0
    if (stopped) return
    const limit = overflowOf(el, axis)
    if (limit <= 1) {
      setOffset(el, axis, 0)
      timer = window.setTimeout(frame, IDLE_RECHECK)
      return
    }
    const travel = (limit / speed) * 1000
    const total = hold * 2 + travel * 2
    const t = (performance.now() - startedAt) % total
    let pos: number
    if (t < hold) pos = 0
    else if (t < hold + travel) pos = ((t - hold) / travel) * limit
    else if (t < hold * 2 + travel) pos = limit
    else pos = limit - ((t - hold * 2 - travel) / travel) * limit
    setOffset(el, axis, pos)
    raf = requestAnimationFrame(frame)
  }

  /**
   * 重新测量。看板每秒重绘都会触发 updated，若每次都从 0 开始播放，动画永远走不出端点停留，
   * 所以只有在可视区/内容长度真的变了（limit 变化）时才重新计时。
   */
  const restart = (force = false) => {
    if (stopped) return
    const limit = overflowOf(el, axis)
    if (!force && limit === lastLimit && limit > 1) return
    lastLimit = limit
    clear()
    startedAt = performance.now()
    setOffset(el, axis, 0)
    frame()
  }

  const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => restart()) : null
  resize?.observe(el)
  const mutate = typeof MutationObserver !== 'undefined'
    ? new MutationObserver(() => restart())
    : null
  mutate?.observe(el, { childList: true, characterData: true, subtree: true })
  document.fonts?.ready.then(() => restart()).catch(() => {})

  restart()

  return {
    key,
    restart,
    stop: () => {
      stopped = true
      clear()
      resize?.disconnect()
      mutate?.disconnect()
      el.classList.remove('auto-scroll')
      el.style.overflow = ''
      el.style.whiteSpace = ''
      el.style.overflowWrap = ''
    },
  }
}

const controls = new WeakMap<HTMLElement, Control>()

export const autoScroll: Directive<HTMLElement, AutoScrollOptions | undefined> = {
  mounted(el, binding) {
    controls.get(el)?.stop()
    controls.set(el, create(el, binding.value ?? {}))
  },
  updated(el, binding) {
    const current = controls.get(el)
    if (!current) {
      controls.set(el, create(el, binding.value ?? {}))
      return
    }
    if (createKey(binding.value ?? {}) === current.key) {
      current.restart()
      return
    }
    current.stop()
    controls.set(el, create(el, binding.value ?? {}))
  },
  unmounted(el) {
    controls.get(el)?.stop()
    controls.delete(el)
  },
}

export default autoScroll
