<template>
  <div
    class="exam-screen v-theme--dark"
    :class="['density-' + settings.density, { 'is-high-scale': highScale, 'is-hdr': settings.hdrHighlight && supportsP3 }]"
    :style="screenStyle"
  >
    <div class="screen-scale">
      <!-- 顶栏：与星焰作业板 board-bar 同款（品牌发光块 + 双行标题 + 胶囊操作） -->
      <header class="screen-bar">
      <div class="bar-brand">
        <span class="brand-badge" aria-hidden="true">
          <img class="brand-logo" src="/favicon.svg" alt="" />
        </span>
        <span class="brand-headings">
          <span class="brand-overline" v-auto-scroll>星焰考试看板</span>
          <span class="brand-heading" :title="config?.examName || '考试看板'" v-auto-scroll>{{ config?.examName || '考试看板' }}</span>
        </span>
      </div>

      <div class="bar-right" aria-label="考场">
        <span v-if="roomText" class="bar-chip room-chip">
          考场 <span class="bar-chip-text" v-auto-scroll>{{ roomText }}</span>
        </span>
      </div>
    </header>

    <div class="screen-body">
      <p class="exam-notice" :title="subText">
        <v-icon :size="noticeIconSize">mdi-information-outline</v-icon>
        <span class="notice-text" v-auto-scroll="{ axis: 'y' }">{{ subText }}</span>
      </p>

      <main class="screen-main">
        <div class="col-left">
          <!-- 时钟：TimeCard 风格 -->
          <section class="board-card clock-card" aria-label="当前时间">
            <div class="clock-main">
              <div class="clock-time num">
                <span>{{ clock.hh }}:{{ clock.mm }}</span><span class="clock-sec">:{{ clock.ss }}</span>
              </div>
              <div class="clock-date" v-auto-scroll>{{ dateLine }}</div>
            </div>
          </section>

          <!-- 当前考试信息 -->
          <section class="board-card now-card" :aria-label="nowInfo.title">
            <h2 class="card-title">
              <v-icon :size="titleIconSize">mdi-calendar-clock-outline</v-icon>
              <span>{{ nowInfo.title }}</span>
            </h2>
            <dl class="kv" v-auto-scroll="{ axis: 'y' }">
              <div class="kv-row">
                <dt>{{ nowInfo.subjectLabel }}</dt>
                <dd class="kv-strong" v-auto-scroll>{{ nowInfo.subject }}</dd>
              </div>
              <div class="kv-row">
                <dt>考试时间</dt>
                <dd class="num" v-auto-scroll>{{ nowInfo.range }}</dd>
              </div>
              <div class="kv-row">
                <dt>{{ nowInfo.remainLabel }}</dt>
                <dd class="num" v-auto-scroll>{{ nowInfo.remain }}</dd>
              </div>
            </dl>
            <div class="now-status" :class="'is-' + statusTone">
              <span class="status-dot" />
              <span class="status-text" v-auto-scroll>
                <span class="status-main">{{ statusMain }}</span>
                <span v-if="statusHint" class="status-hint">· {{ statusHint }}</span>
              </span>
            </div>
          </section>

          <div class="corner-chips" aria-label="看板状态">
            <v-btn
              class="exit-btn"
              :class="{ 'is-holding': exitHolding }"
              variant="text"
              aria-label="长按 2 秒退出全屏"
              title="长按 2 秒退出全屏"
              @pointerdown="startExitHold"
              @pointerup="cancelExitHold"
              @pointerleave="cancelExitHold"
              @pointercancel="cancelExitHold"
              @keydown.space="startExitHold"
              @keydown.enter="startExitHold"
              @keyup.space="cancelExitHold"
              @keyup.enter="cancelExitHold"
              @blur="cancelExitHold"
              @contextmenu.prevent
            >
              <v-icon icon="mdi-fullscreen-exit" />
              <span
                v-if="exitHolding"
                class="exit-ring"
                :style="{ '--exit-angle': exitAngle + 'deg' }"
                aria-hidden="true"
              ></span>
            </v-btn>
            <v-btn
              class="settings-btn"
              aria-label="打开看板设置"
              title="看板设置"
              variant="text"
              @click="settingsOpen = true"
            >
              <v-icon icon="mdi-cog-outline" />
            </v-btn>
            <span class="bar-chip" :title="'时间来源：' + sourceLabel">
              <v-icon :size="chipIconSize">mdi-clock-check-outline</v-icon>
              <span class="bar-chip-text" v-auto-scroll>{{ sourceLabel }}</span>
            </span>
          </div>
        </div>

        <!-- 本次考试信息 -->
        <section class="board-card list-card" aria-label="本次考试信息">
          <div class="list-head">
            <h2 class="card-title">
              <v-icon :size="titleIconSize">mdi-format-list-bulleted</v-icon>
              <span>本次考试信息</span>
            </h2>
            <span class="list-count">共 {{ flatRows.length }} 堂</span>
          </div>
          <div v-if="flatRows.length === 0" class="list-empty">
            <v-icon :size="emptyIconSize">mdi-calendar-blank</v-icon>
            <span>该配置还没有考试安排</span>
          </div>
          <div v-else class="list-body" :style="{ '--rows': String(flatRows.length) }">
            <div v-for="row in flatRows" :key="row.startTs" class="srow" :class="['is-' + row.status, { 'is-next': row.status === 'starting' && !schedule.current }]">
              <span class="s-date num" v-auto-scroll>{{ row.showDate ? row.date : '' }}</span>
              <span class="s-name" :title="row.name" v-auto-scroll>{{ row.name }}</span>
              <span class="s-time num" v-auto-scroll>{{ row.range }}</span>
              <span class="s-tag">{{ tagOf(row) }}</span>
            </div>
          </div>
        </section>
      </main>
      </div>
    </div>

    <board-settings-dialog v-model="settingsOpen" />

    <!-- 结束前 15 分钟全屏提醒 -->
    <div
      v-if="fullscreenReminders.length"
      class="end-fullscreen-mask"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="end-fullscreen-title"
    >
      <div class="end-fullscreen-card">
        <div class="end-fullscreen-badge" aria-hidden="true">
          <v-icon icon="mdi-alarm-light-outline" size="64" />
        </div>
        <h2 id="end-fullscreen-title" class="end-fullscreen-title">考试结束提醒</h2>
        <p class="end-fullscreen-sub">距离考试结束还有 15 分钟</p>
        <ul class="end-fullscreen-list">
          <li v-for="item in fullscreenReminders" :key="item.key">
            <span class="ef-name">{{ item.name }}</span>
            <span class="ef-end num">{{ item.endText }} 结束</span>
          </li>
        </ul>
        <p class="end-fullscreen-hint">5 秒后自动关闭</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import BoardSettingsDialog from '@/components/BoardSettingsDialog.vue'
import type { ExamConfigData } from '@/lib/types'
import { buildSchedule } from '@/lib/schedule'
import type { ScheduleRow } from '@/lib/schedule'
import { clockParts, dateText, durationText, pad2, weekdayText } from '@/lib/clockText'
import { examNow, serverNow, timeSourceLabel } from '@/lib/serverTime'
import { settings } from '@/lib/settings'
import { playChime } from '@/lib/chime'
import { END_REMINDER_LEAD_MS, playEndVoiceReminder } from '@/lib/endReminder'
import { autoScroll as vAutoScroll } from '@/lib/autoScroll'
import { autoScaleForViewport } from '@/lib/resolution'

const props = defineProps<{ config: ExamConfigData | null }>()
const emit = defineEmits<{ exit: [] }>()

const now = ref(serverNow())
/** 考试判定时间：叠加了设置里的时间偏移，只影响考试状态与倒计时，不影响时钟 */
const examTime = ref(examNow())
const supportsP3 = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(color-gamut: p3)').matches
  : false

const roomText = computed(() => props.config?.room?.trim() || settings.defaultRoom.trim())

const viewport = ref({
  w: typeof window === 'undefined' ? 1920 : window.innerWidth || 1920,
  h: typeof window === 'undefined' ? 1080 : window.innerHeight || 1080,
})
let tick: number | undefined

/**
 * 宿主页面（星焰作业板桌面端）可能对整棵页面做 CSS zoom 1.15，iframe 的视口
 * 会随之缩小，导致全屏看板拿到的 innerWidth/innerHeight 比真实屏幕小，自动分
 * 辨率缩放就判成低一档。这里在被嵌入时识别这种等比缩放，按屏幕尺寸还原等
 * 效视口（只用于分辨率/设计稿单位换算，不改宿主页面本身的 CSS zoom）。
 */
let hostZoomScale = 1
function compensateHostZoom(): void {
  if (hostZoomScale > 1 || window.self === window.top) return
  const w = window.innerWidth
  const h = window.innerHeight
  if (w <= 0 || h <= 0) return
  const HOST_ZOOM = 1.15
  const rw = window.screen.width / w
  const rh = window.screen.height / h
  const looksZoomed =
    Math.abs(rw - HOST_ZOOM) < 0.02 || Math.abs(rh - HOST_ZOOM) < 0.02
  if (looksZoomed) {
    hostZoomScale = HOST_ZOOM
  }
}

function syncViewport(): void {
  compensateHostZoom()
  viewport.value = {
    w: Math.round((window.innerWidth || 1920) * hostZoomScale),
    h: Math.round((window.innerHeight || 1080) * hostZoomScale),
  }
}

onMounted(() => {
  syncViewport()
  tick = window.setInterval(() => {
    now.value = serverNow()
    examTime.value = examNow()
    checkEndReminder()
  }, 1000)
  checkEndReminder()
  window.addEventListener('resize', syncViewport)
  window.addEventListener('orientationchange', syncViewport)
})

onBeforeUnmount(() => {
  if (tick) window.clearInterval(tick)
  if (fullscreenCloseTimer !== undefined) window.clearTimeout(fullscreenCloseTimer)
  clearExitHold()
  window.removeEventListener('resize', syncViewport)
  window.removeEventListener('orientationchange', syncViewport)
})

const clock = computed(() => clockParts(now.value))
const dateLine = computed(() => dateText(now.value) + ' ' + weekdayText(now.value))
const sourceLabel = computed(() => timeSourceLabel())

/**
 * 按屏幕分辨率自动适配默认缩放：1080p 及以下 1 倍，4K 1.4 倍（140%），
 * 中间按设计稿比例线性过渡；设置里的界面缩放再叠加上去。
 */
const resolutionScale = computed(() => autoScaleForViewport(viewport.value.w, viewport.value.h))
/** 实际生效的缩放：界面缩放 × 分辨率默认缩放 */
const effectiveScale = computed(() => (settings.uiScale / 100) * resolutionScale.value)
/** 实际缩放超过 160% 时收紧列表与状态条字号，避免内容溢出 */
const highScale = computed(() => effectiveScale.value > 1.6)

const screenStyle = computed<Record<string, string>>(() => {
  const scale = effectiveScale.value
  return {
    '--ui-scale': String(scale),
    '--ui-inv': String(1 / scale),
    '--res-inv': String(1 / resolutionScale.value),
    '--clock-scale': '1',
  }
})

const schedule = computed(() => buildSchedule(props.config, examTime.value.getTime()))

/** 已提醒过的场次（科目名 + 结束时间），避免同一场重复播放 */
const remindedKeys = new Set<string>()
/** 当前全屏显示中的结束提醒（可能同时命中多个科目） */
interface FullscreenReminderItem {
  key: string
  name: string
  endText: string
}
const fullscreenReminders = ref<FullscreenReminderItem[]>([])
/** 允许的判定窗口：正常每秒命中；休眠或标签页被节流后，1 分钟内仍补播 */
const END_REMINDER_WINDOW_MS = 60 * 1000

function endClockText(endTs: number): string {
  const d = new Date(endTs)
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes())
}

/** 全屏提醒自动关闭计时器：5 秒后无需任何操作自动收起 */
const FULLSCREEN_AUTO_CLOSE_MS = 5000
let fullscreenCloseTimer: number | undefined

function scheduleFullscreenClose(): void {
  if (fullscreenCloseTimer !== undefined) window.clearTimeout(fullscreenCloseTimer)
  fullscreenCloseTimer = window.setTimeout(() => {
    fullscreenReminders.value = []
    fullscreenCloseTimer = undefined
  }, FULLSCREEN_AUTO_CLOSE_MS)
}

/** 距每个科目结束还有 15 分钟时：全屏弹出提醒 / 播放一次“滴”+语音 */
function checkEndReminder(): void {
  if (!settings.endVoiceReminder && !settings.endFullscreenReminder) return
  const ts = examTime.value.getTime()
  let voicePlayed = false
  for (const day of schedule.value.days) {
    for (const row of day.rows) {
      const remain = row.endTs - ts
      if (remain <= 0 || remain > END_REMINDER_LEAD_MS) continue
      if (remain <= END_REMINDER_LEAD_MS - END_REMINDER_WINDOW_MS) continue
      const key = row.name + '|' + row.endTs
      if (remindedKeys.has(key)) continue
      remindedKeys.add(key)
      if (settings.endFullscreenReminder) {
        fullscreenReminders.value = [
          ...fullscreenReminders.value,
          { key, name: row.name, endText: endClockText(row.endTs) },
        ]
        scheduleFullscreenClose()
      }
      if (settings.endVoiceReminder && !voicePlayed) {
        voicePlayed = true
        playEndVoiceReminder(settings.endVoiceVolume)
      }
    }
  }
}

watch(
  () => schedule.value.current?.name ?? '',
  (name, previous) => {
    if (name && name !== previous && settings.reminderBell) playChime()
  },
)

const subText = computed(() => {
  const message = props.config?.message?.trim()
  if (message) return message
  const parts: string[] = []
  const room = props.config?.room?.trim() || settings.defaultRoom.trim()
  if (room) parts.push('考场 ' + room)
  parts.push('共 ' + schedule.value.total + ' 堂考试')
  if (schedule.value.days.length > 1) parts.push(schedule.value.days.length + ' 天')
  return parts.join(' · ')
})

/** 逐行铺平，同一天的后续行不再重复日期 */
const flatRows = computed(() => {
  const out: Array<ScheduleRow & { date: string; showDate: boolean; range: string }> = []
  for (const day of schedule.value.days) {
    day.rows.forEach((row, index) => {
      const date = new Date(row.startTs)
      out.push({
        ...row,
        date: pad2(date.getMonth() + 1) + '/' + pad2(date.getDate()),
        showDate: index === 0,
        range: row.timeText.replace(' - ', ' ~ '),
      })
    })
  }
  return out
})

const nowInfo = computed(() => {
  const current = schedule.value.current
  if (current) {
    return {
      mode: 'live' as const,
      title: '当前考试信息',
      subjectLabel: '当前科目',
      remainLabel: '剩余时间',
      subject: current.name,
      range: current.timeText.replace(' - ', ' ~ '),
      remain: durationText(current.remain),
    }
  }
  // 不在考试时段：展示下一场考试与开考倒计时
  const next = schedule.value.next
  if (next) {
    return {
      mode: 'next' as const,
      title: '下一场考试信息',
      subjectLabel: '下一科目',
      remainLabel: '距开考',
      subject: next.name,
      range: next.timeText.replace(' - ', ' ~ '),
      remain: durationText(Math.max(0, next.remain)),
    }
  }
  return {
    mode: 'idle' as const,
    title: '当前考试信息',
    subjectLabel: '当前科目',
    remainLabel: '剩余时间',
    subject: '—',
    range: '—',
    remain: '00:00',
  }
})

const statusMain = computed(() => {
  if (!props.config || schedule.value.total === 0) return '暂无考试安排'
  if (schedule.value.current) return schedule.value.current.name + ' 正在进行'
  const next = schedule.value.next
  if (next) return '下一场 ' + next.name
  return '本场次考试已全部结束'
})

const statusHint = computed(() => {
  const current = schedule.value.current
  if (current) return '剩余 ' + durationText(current.remain)
  const next = schedule.value.next
  if (next) {
    const date = new Date(next.startTs)
    return (date.getMonth() + 1) + '/' + date.getDate() + ' ' + pad2(date.getHours()) + ':' + pad2(date.getMinutes()) + ' 开考'
  }
  const last = schedule.value.lastEnded
  if (last) return '最后一场 ' + last.name + ' 已于 ' + last.timeText.split(' - ')[1] + ' 结束'
  return ''
})

const statusTone = computed(() => {
  if (schedule.value.current) return 'live'
  if (schedule.value.next) return 'next'
  if (schedule.value.total === 0) return 'empty'
  return 'done'
})

const vmin = computed(() => Math.min(viewport.value.w, viewport.value.h))

const titleIconSize = computed(() => Math.round(vmin.value * 0.018) + 8)
const noticeIconSize = computed(() => Math.round(vmin.value * 0.014) + 10)
const chipIconSize = computed(() => Math.round(vmin.value * 0.012) + 9)
const emptyIconSize = computed(() => Math.round(vmin.value * 0.07))

function tagOf(row: { status: string }): string {
  if (row.status === 'now') return '进行中'
  if (row.status === 'ending') return '即将结束'
  if (row.status === 'starting') return '即将开始'
  if (row.status === 'next') return '下一场'
  if (row.status === 'past') return '已结束'
  return '未开始'
}

const settingsOpen = ref(false)

const EXIT_HOLD_MS = 2000
const exitHolding = ref(false)
const exitAngle = ref(0)
let exitRaf: number | undefined
let exitStart = 0

function clearExitHold(): void {
  if (exitRaf !== undefined) {
    window.cancelAnimationFrame(exitRaf)
    exitRaf = undefined
  }
  exitHolding.value = false
  exitAngle.value = 0
}

function startExitHold(e?: Event): void {
  if (e instanceof PointerEvent && e.pointerType === 'mouse' && e.button !== 0) return
  if (exitRaf !== undefined) return
  exitHolding.value = true
  exitStart = performance.now()
  const step = (t: number) => {
    const ratio = Math.min(1, (t - exitStart) / EXIT_HOLD_MS)
    exitAngle.value = ratio * 360
    if (ratio >= 1) {
      exitRaf = undefined
      exitHolding.value = false
      exitAngle.value = 0
      emit('exit')
      return
    }
    exitRaf = window.requestAnimationFrame(step)
  }
  exitRaf = window.requestAnimationFrame(step)
}

function cancelExitHold(): void {
  clearExitHold()
}
</script>

<style scoped>
/* ------------------------------------------------------------------
 * 全屏看板 · 星焰作业板视觉语言
 * 卡片：rgba(30,30,30,.4) + 1px rgba(255,255,255,.16) + 22px 圆角
 *       + blur(18px) saturate(1.5) + 12/30 阴影 + 顶部内高光
 * 顶栏：--bg-card 底色、1px --border 下边线
 * ------------------------------------------------------------------ */
.exam-screen {
  --board-card-bg: rgba(30, 30, 30, 0.4);
  --board-card-border: rgba(255, 255, 255, 0.16);
  --board-card-shadow: 0 12px 30px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  --pad-x: clamp(14px, calc(var(--uvw) * 2.6), 44px);
  --d-gap: 1;
  --d-pad: 1;
  --ui-scale: 1;
  --ui-inv: 1;
  --res-inv: 1;
  --clock-scale: 1;
  /* 默认字号整体倍率（调这里即可整体缩放看板文字） */
  --type-boost: 1.12;
  /* 设计稿单位：只按分辨率缩放抵消，界面缩放仍会放大字号 */
  --u: calc(min(100vw, 100vh) * var(--res-inv) / 100);
  --uvh: calc(100vh * var(--res-inv) / 100);
  --uvw: calc(100vw * var(--res-inv) / 100);
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: var(--bg-page-accent), var(--bg-page);
  color: var(--text-1);
  font-family: inherit;
}

/* 界面缩放：外层保持满屏，内层按比例放大后再用反向尺寸铺满 */
.screen-scale {
  flex: none;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  width: calc(100vw * var(--ui-inv));
  height: calc(100vh * var(--ui-inv));
  overflow: hidden;
  transform: scale(var(--ui-scale));
  transform-origin: top left;
}

.density-compact {
  --d-gap: 0.65;
  --d-pad: 0.7;
}

.density-cozy {
  --d-gap: 0.82;
  --d-pad: 0.86;
}

.density-standard {
  --d-gap: 1;
  --d-pad: 1;
}

.density-wide {
  --d-gap: 1.2;
  --d-pad: 1.18;
}

/* ---------- 顶栏 ---------- */
.screen-bar {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: clamp(10px, calc(var(--uvw) * 1.6), 24px);
  min-width: 0;
  height: clamp(56px, calc(var(--u) * 6.8), 76px);
  padding-inline: var(--pad-x);
  background: var(--bg-card);
  border-bottom: 1px solid var(--border);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.18);
}

.bar-brand {
  display: flex;
  align-items: center;
  gap: clamp(9px, calc(var(--uvw) * 1), 16px);
  min-width: 0;
}

.bar-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: clamp(8px, calc(var(--uvw) * 0.8), 12px);
  flex: 0 0 auto;
  min-width: 0;
}

.bar-right .room-chip {
  max-width: calc(var(--uvw) * 30);
}

.brand-badge {
  flex: 0 0 auto;
  width: clamp(32px, calc(var(--u) * 3.6), 42px);
  height: clamp(32px, calc(var(--u) * 3.6), 42px);
  border-radius: clamp(8px, calc(var(--u) * 0.95), 11px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(255, 255, 255, 0.05);
}

.brand-logo {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: inherit;
}

.brand-headings {
  display: grid;
  gap: 1px;
  min-width: 0;
}

.brand-overline {
  font-size: calc((clamp(12px, calc(var(--u) * 1.35), 13px)) * var(--type-boost));
  font-weight: 650;
  letter-spacing: 0.08em;
  color: var(--text-2);
  white-space: nowrap;
  overflow: hidden;
}

.brand-heading {
  font-size: calc((clamp(16px, calc(var(--u) * 2.1), 22px)) * var(--type-boost));
  font-weight: 700;
  line-height: 1.2;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  max-width: calc(var(--uvw) * 48);
}

.bar-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4em;
  padding: 0.36em 0.85em;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: var(--r-pill);
  font-size: calc((clamp(12px, calc(var(--u) * 1.5), 15px)) * var(--type-boost));
  color: var(--text-2);
  white-space: nowrap;
}

.bar-chip :deep(.v-icon) {
  color: #ff8a1f;
  opacity: 0.9;
}

.bar-chip-text {
  overflow: hidden;
  max-width: 12em;
}

.exit-btn {
  position: relative;
  overflow: visible;
  flex: 0 0 auto;
  min-width: clamp(38px, calc(var(--u) * 4.2), 46px);
  width: clamp(38px, calc(var(--u) * 4.2), 46px);
  height: clamp(38px, calc(var(--u) * 4.2), 46px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 50%;
  color: var(--text-2);
  opacity: 0.85;
  transition: opacity 0.2s var(--ease), background-color 0.2s var(--ease);
}

.settings-btn {
  position: relative;
  flex: 0 0 auto;
  min-width: clamp(38px, calc(var(--u) * 4.2), 46px);
  width: clamp(38px, calc(var(--u) * 4.2), 46px);
  height: clamp(38px, calc(var(--u) * 4.2), 46px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 50%;
  color: var(--text-2);
  opacity: 0.85;
  transition: opacity 0.2s var(--ease), background-color 0.2s var(--ease);
}

.settings-btn:hover {
  opacity: 1;
  background: rgba(255, 255, 255, 0.08);
}

.exit-btn:hover {
  opacity: 1;
  background: rgba(255, 255, 255, 0.08);
}

.exit-btn.is-holding {
  opacity: 1;
  background: rgba(255, 138, 31, 0.12);
}

.exit-ring {
  position: absolute;
  inset: -3px;
  border-radius: 50%;
  pointer-events: none;
  background: conic-gradient(#ff8a1f var(--exit-angle, 0deg), transparent 0deg);
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px));
  mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px));
}

/* ---------- 主体 ---------- */
.screen-body {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: calc(clamp(10px, calc(var(--uvh) * 1.6), 20px) * var(--d-gap));
  min-height: 0;
  overflow: hidden;
  padding: calc(clamp(10px, calc(var(--uvh) * 1.8), 22px) * var(--d-pad)) var(--pad-x) calc(clamp(12px, calc(var(--uvh) * 2.2), 28px) * var(--d-pad));
}

.exam-notice {
  display: flex;
  align-items: center;
  gap: 0.6em;
  margin: 0;
  min-width: 0;
  padding: calc(clamp(7px, calc(var(--uvh) * 1.2), 12px) * var(--d-pad)) clamp(12px, calc(var(--uvw) * 1.4), 20px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-left: 3px solid var(--brand-1);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.035);
  color: var(--text-2);
  font-size: calc((clamp(12px, calc(var(--u) * 1.7), 17px)) * var(--type-boost));
  line-height: 1.5;
}

.exam-notice :deep(.v-icon) {
  flex: 0 0 auto;
  color: #ff8a1f;
  opacity: 0.95;
}

.notice-text {
  display: block;
  /* 固定两行高度：超出的提醒文案不再被 line-clamp 截掉，交给 v-auto-scroll 纵向滚动 */
  max-height: 3em;
  overflow: hidden;
  word-break: break-word;
}

.screen-main {
  display: grid;
  grid-template-columns: minmax(0, 0.96fr) minmax(0, 1.04fr);
  gap: calc(clamp(10px, calc(var(--uvw) * 1.7), 30px) * var(--d-gap));
  min-height: 0;
  overflow: hidden;
}

.col-left {
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr) auto;
  align-content: start;
  gap: calc(clamp(10px, calc(var(--uvw) * 1.7), 30px) * var(--d-gap));
  min-height: 0;
  min-width: 0;
}

.corner-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: clamp(8px, calc(var(--uvw) * 0.8), 12px);
  align-self: end;
  padding-left: 2px;
}

.board-card {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--board-card-border);
  border-radius: var(--r-lg);
  background: var(--board-card-bg);
  box-shadow: var(--board-card-shadow);
  backdrop-filter: blur(18px) saturate(1.5);
  -webkit-backdrop-filter: blur(18px) saturate(1.5);
}

/* 时钟卡 */
.clock-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: clamp(8px, calc(var(--uvw) * 1.4), 24px);
  padding: calc(clamp(14px, calc(var(--uvh) * 2.2), 28px) * var(--d-pad)) calc(clamp(18px, calc(var(--uvw) * 1.8), 32px) * var(--d-pad));
  container-type: inline-size;
  background:
    radial-gradient(ellipse at 0% 0%, rgba(244, 81, 30, 0.12), transparent 62%),
    var(--board-card-bg);
}

.clock-main {
  min-width: 0;
}

.clock-time {
  font-size: min(calc(min(clamp(60px, calc(var(--u) * 15.5), 208px), calc(var(--uvh) * 32)) * var(--clock-scale) * var(--type-boost)), calc((100cqw - 72px) * 0.235));
  font-weight: 500;
  line-height: 1.04;
  letter-spacing: -0.02em;
  white-space: nowrap;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}

.clock-sec {
  margin-left: 0.02em;
  font-size: 1em;
  font-weight: inherit;
  letter-spacing: 0;
  opacity: 1;
}

.clock-date {
  margin-top: clamp(6px, calc(var(--uvh) * 1), 12px);
  font-size: calc((clamp(13px, calc(var(--u) * 1.9), 21px)) * var(--type-boost));
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
}

/* 当前考试信息 */
.now-card {
  display: flex;
  flex-direction: column;
  gap: calc(clamp(6px, calc(var(--uvh) * 1), 14px) * var(--d-gap));
  padding: calc(clamp(14px, calc(var(--uvh) * 1.8), 24px) * var(--d-pad)) calc(clamp(16px, calc(var(--uvw) * 1.5), 28px) * var(--d-pad));
}

.card-title {
  margin: 0;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 0.45em;
  font-size: calc((clamp(12px, calc(var(--u) * 1.8), 20px)) * var(--type-boost));
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--text-2);
}

.card-title :deep(.v-icon) {
  color: #ff8a1f;
  opacity: 0.9;
}

.kv {
  flex: 1 1 auto;
  display: grid;
  align-content: safe center;
  gap: clamp(5px, calc(var(--uvh) * 1), 12px);
  margin: 0;
  min-height: 0;
  overflow: hidden;
}

.kv-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: baseline;
  gap: 0.9em;
  min-width: 0;
  padding-bottom: clamp(4px, calc(var(--uvh) * 0.8), 9px);
  border-bottom: 1px dashed rgba(255, 255, 255, 0.08);
}

.kv-row:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.kv dt {
  font-size: calc((clamp(12px, calc(var(--u) * 1.7), 19px)) * var(--type-boost));
  color: var(--text-3);
  white-space: nowrap;
}

.kv dd {
  margin: 0;
  min-width: 0;
  font-size: calc((clamp(15px, calc(var(--u) * 2.2), 26px)) * var(--type-boost));
  font-weight: 600;
  line-height: 1.25;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
}

.kv .kv-strong {
  font-size: calc((clamp(18px, calc(var(--u) * 2.7), 32px)) * var(--type-boost));
  font-weight: 700;
}

.now-status {
  margin-top: auto;
  align-self: flex-start;
  max-width: 100%;
  display: flex;
  align-items: center;
  gap: 0.55em;
  padding: 0.5em 0.95em;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: var(--r-pill);
  background: rgba(255, 255, 255, 0.05);
  font-size: calc((clamp(12px, calc(var(--u) * 1.55), 16px)) * var(--type-boost));
  font-weight: 600;
  color: var(--text-2);
  white-space: nowrap;
}

/* 状态文字可整体滚动，圆点保持固定不动 */
.status-text {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
}

.status-dot {
  flex: 0 0 auto;
  width: 0.55em;
  height: 0.55em;
  border-radius: 50%;
  background: var(--text-3);
}

.status-main,
.status-hint {
  display: inline-block;
  vertical-align: middle;
}

.status-hint {
  font-weight: 400;
  color: #b0a498;
}

.now-status.is-live {
  border-color: rgba(255, 122, 47, 0.35);
  background: rgba(244, 81, 30, 0.14);
}

.now-status.is-live .status-dot {
  background: #ff7a2f;
  box-shadow: 0 0 10px #ff7a2f;
  animation: live-pulse 1.8s ease-in-out infinite;
}

.now-status.is-live .status-main {
  color: #ffb27a;
}

.now-status.is-next {
  border-color: rgba(90, 167, 240, 0.28);
  background: rgba(47, 127, 209, 0.12);
}

.now-status.is-next .status-dot {
  background: #5aa7f0;
}

.now-status.is-next .status-main {
  color: #8dc2f5;
}

@keyframes live-pulse {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.45;
    transform: scale(0.75);
  }
}

.room-chip {
  border-color: rgba(255, 138, 61, 0.35);
  color: #ffc9a3;
}

.exam-screen.is-hdr .notice-text {
  color: #fff;
  text-shadow: 0 0 16px rgba(255, 255, 255, 0.5), 0 0 4px rgba(255, 255, 255, 0.7);
}

@supports (color: color(display-p3 1 1 1)) {
  .exam-screen.is-hdr .notice-text {
    color: color(display-p3 1 1 1);
  }
}

.is-high-scale .srow {
  --fs: clamp(13px, calc(var(--u) * 1.7), 27px);
}

.is-high-scale .now-status {
  font-size: calc((clamp(12px, calc(var(--u) * 1.35), 14px)) * var(--type-boost));
}

/* 本次考试信息 */
.list-card {
  display: flex;
  flex-direction: column;
  gap: calc(clamp(8px, calc(var(--uvh) * 1.3), 16px) * var(--d-gap));
  padding: calc(clamp(14px, calc(var(--uvh) * 1.8), 24px) * var(--d-pad)) calc(clamp(16px, calc(var(--uvw) * 1.5), 28px) * var(--d-pad));
}

.list-head {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}

.list-count {
  flex: 0 0 auto;
  padding: 0.28em 0.75em;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: var(--r-pill);
  font-size: calc((clamp(12px, calc(var(--u) * 1.4), 14px)) * var(--type-boost));
  color: var(--text-3);
  white-space: nowrap;
}

.list-body {
  --sgap: calc(clamp(2px, calc(var(--uvh) * 0.55), 8px) * var(--d-gap));
  --rh: min(calc((100cqh - (var(--rows) - 1) * var(--sgap)) / var(--rows)), 92px);
  display: grid;
  grid-auto-rows: minmax(0, var(--rh));
  align-content: start;
  gap: var(--sgap);
  min-height: 0;
  flex: 1 1 0;
  overflow: hidden;
  container-type: size;
}

.srow {
  --fs: clamp(13px, calc(var(--u) * 2.1), 34px);
  display: grid;
  grid-template-columns: calc(var(--fs) * 5.1) minmax(0, 1fr) auto auto;
  align-items: center;
  gap: clamp(6px, calc(var(--uvw) * 1), 18px);
  min-width: 0;
  overflow: hidden;
  padding: 0 clamp(8px, calc(var(--uvw) * 0.9), 16px);
  border: 1px solid transparent;
  border-radius: 12px;
  font-size: calc((var(--fs)) * var(--type-boost));
  container-type: size;
}

.srow.is-now,
.srow.is-ending {
  background: rgba(244, 81, 30, 0.14);
  border-color: rgba(255, 122, 47, 0.35);
}

.srow.is-next {
  background: rgba(47, 127, 209, 0.12);
  border-color: rgba(90, 167, 240, 0.28);
}

.srow.is-past .s-name,
.srow.is-past .s-time,
.srow.is-past .s-date {
  color: var(--text-3);
}

.s-date {
  font-size: calc((min(calc(var(--fs) * 0.92), 58cqh)) * var(--type-boost));
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
}

.s-name {
  min-width: 0;
  font-size: calc((min(var(--fs), 64cqh)) * var(--type-boost));
  font-weight: 700;
  line-height: 1.2;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
}

.s-time {
  font-size: calc((min(calc(var(--fs) * 0.9), 56cqh)) * var(--type-boost));
  color: var(--text-2);
  white-space: nowrap;
  overflow: hidden;
}

/* v-auto-scroll：滚动条不显示，避免看板出现灰色条 */
.auto-scroll {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.auto-scroll::-webkit-scrollbar {
  display: none;
}

.s-tag {
  flex: 0 0 auto;
  padding: 0 0.65em;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: var(--r-pill);
  font-size: max(12px, calc((min(calc(var(--fs) * 0.7), 32cqh)) * var(--type-boost)));
  font-weight: 700;
  line-height: 1.7;
  color: #b0a498;
  background: rgba(255, 255, 255, 0.06);
  white-space: nowrap;
}

.srow.is-now .s-tag,
.srow.is-ending .s-tag {
  color: #fff;
  border-color: transparent;
  background: linear-gradient(100deg, #d63f0c 0%, #b8450c 100%);
}

.srow.is-next .s-tag {
  color: #fff;
  border-color: transparent;
  background: #2568ad;
}

.list-empty {
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6em;
  color: var(--text-3);
  font-size: calc((clamp(13px, calc(var(--u) * 2), 26px)) * var(--type-boost));
}

/* ---------- 响应式 ---------- */
@media (max-aspect-ratio: 5/4), (max-width: 900px) {
  /* 小屏/竖屏：固定一屏高度，不再出现页面右侧滚动条；超长列表在卡片内部滚动 */
  .exam-screen {
    position: fixed;
    inset: 0;
    height: 100dvh;
    min-height: 0;
    overflow: hidden;
  }

  .screen-scale {
    width: 100%;
    height: 100dvh;
    transform: none;
    overflow: hidden;
  }

  .screen-body {
    overflow: hidden;
  }

  .screen-main {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    overflow: hidden;
  }

  .col-left {
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
    grid-template-rows: auto;
  }

  .list-card {
    min-height: 0;
    overflow: hidden;
  }

  .list-body {
    container-type: size;
    flex: 1 1 0;
    min-height: 0;
    max-height: calc(var(--rows) * 92px + (var(--rows) - 1) * var(--sgap));
    grid-auto-rows: minmax(34px, 1fr);
    overflow-y: auto;
  }

  .srow {
    container-type: normal;
    min-height: 0;
    padding-block: 6px;
    --fs: clamp(14px, calc(var(--u) * 2.1), 34px);
  }

  .clock-time {
    font-size: min(calc(min(clamp(44px, calc(var(--u) * 10.5), 146px), calc(var(--uvh) * 19)) * var(--clock-scale) * var(--type-boost)), calc((100cqw - 48px) * 0.235));
  }

  .clock-card {
    padding: clamp(8px, calc(var(--uvh) * 1.4), 18px) clamp(12px, calc(var(--uvw) * 1.4), 20px);
  }

  .brand-heading {
    max-width: calc(var(--uvw) * 40);
  }
}

@media (max-aspect-ratio: 4/5) {
  .col-left {
    grid-template-columns: minmax(0, 1fr);
  }

  .clock-time {
    font-size: min(calc(min(clamp(44px, calc(var(--u) * 14), 168px), calc(var(--uvh) * 17)) * var(--clock-scale) * var(--type-boost)), calc((100cqw - 48px) * 0.235));
  }

  .brand-heading {
    max-width: calc(var(--uvw) * 62);
  }
}

/* 结束前 15 分钟全屏提醒 */
.end-fullscreen-mask {
  position: fixed;
  inset: 0;
  z-index: 4000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: radial-gradient(circle at 50% 35%, rgba(30, 58, 138, 0.55), rgba(2, 6, 23, 0.94) 70%);
  backdrop-filter: blur(6px);
}
.end-fullscreen-card {
  width: min(720px, 92vw);
  padding: 40px 44px 32px;
  border-radius: 24px;
  border: 1px solid rgba(250, 204, 21, 0.45);
  background: linear-gradient(160deg, rgba(15, 23, 42, 0.96), rgba(2, 6, 23, 0.98));
  box-shadow: 0 0 60px rgba(250, 204, 21, 0.18), 0 24px 80px rgba(0, 0, 0, 0.6);
  text-align: center;
  color: #f8fafc;
  animation: ef-pop 0.28s ease-out;
}
@keyframes ef-pop {
  from { transform: scale(0.92); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
.end-fullscreen-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 104px;
  height: 104px;
  margin-bottom: 16px;
  border-radius: 50%;
  color: #facc15;
  background: rgba(250, 204, 21, 0.12);
  box-shadow: 0 0 36px rgba(250, 204, 21, 0.35);
  animation: ef-pulse 1.6s ease-in-out infinite;
}
@keyframes ef-pulse {
  0%, 100% { box-shadow: 0 0 24px rgba(250, 204, 21, 0.25); }
  50% { box-shadow: 0 0 48px rgba(250, 204, 21, 0.55); }
}
.end-fullscreen-title {
  margin: 0 0 8px;
  font-size: clamp(26px, 3vw, 36px);
  font-weight: 800;
  letter-spacing: 2px;
  color: #fde68a;
}
.end-fullscreen-sub {
  margin: 0 0 22px;
  font-size: clamp(16px, 1.6vw, 20px);
  color: #cbd5e1;
}
.end-fullscreen-list {
  margin: 0 0 26px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.end-fullscreen-list li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 18px;
  border-radius: 12px;
  background: rgba(30, 41, 59, 0.7);
  border: 1px solid rgba(148, 163, 184, 0.2);
}
.ef-name {
  font-size: clamp(18px, 2vw, 24px);
  font-weight: 700;
  text-align: left;
}
.ef-end {
  font-size: clamp(15px, 1.4vw, 18px);
  color: #facc15;
  white-space: nowrap;
}
.end-fullscreen-btn {
  min-width: 180px;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 2px;
}

.end-fullscreen-hint {
  margin: 0;
  font-size: 14px;
  color: #94a3b8;
  letter-spacing: 1px;
}
</style>
