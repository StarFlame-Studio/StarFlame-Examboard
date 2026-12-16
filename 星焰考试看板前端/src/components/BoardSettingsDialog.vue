<template>
  <v-dialog
    :model-value="modelValue"
    class="board-settings-dialog"
    content-class="board-settings-content"
    max-width="980"
    scrollable
    theme="dark"
    transition="dialog-bottom-transition"
    @update:model-value="onClose"
  >
    <div class="settings-shell v-theme--dark">
      <header class="settings-head">
        <div class="head-main">
          <span class="head-icon" aria-hidden="true"><v-icon icon="mdi-cog-outline" size="22" /></span>
          <div class="head-text">
            <h2>看板设置</h2>
            <p>修改会自动保存，并立即作用于当前看板</p>
          </div>
        </div>
        <div class="head-actions">
          <v-btn prepend-icon="mdi-restore" size="small" variant="text" @click="restoreDefaults">恢复默认</v-btn>
          <v-btn icon="mdi-close" size="small" variant="text" aria-label="关闭设置" @click="close" />
        </div>
      </header>

      <div class="settings-body">
        <section class="settings-group" aria-labelledby="bs-screen-title">
          <h3 id="bs-screen-title"><v-icon icon="mdi-monitor" size="16" /> 画面</h3>
          <div class="group-grid">
            <div class="tile">
              <label class="tile-label" for="bs-room">默认考场号</label>
              <v-text-field
                id="bs-room"
                v-model="settings.defaultRoom"
                density="compact"
                hide-details
                maxlength="12"
                placeholder="08"
                variant="outlined"
              />
              <p class="tile-desc">看板未填写考场时展示</p>
            </div>

            <div class="tile">
              <div class="tile-top">
                <span class="tile-label">界面缩放</span>
                <span class="tile-value num">{{ settings.uiScale }}%</span>
              </div>
              <v-slider v-model="settings.uiScale" :max="200" :min="50" :step="5" color="primary" density="compact" hide-details thumb-size="22" />
              <p class="tile-desc">按分辨率自动适配后再手动调整</p>
            </div>

            <div class="tile">
              <div class="tile-top">
                <span class="tile-label">大时钟模式</span>
                <v-switch v-model="settings.bigClock" color="primary" density="compact" hide-details inset />
              </div>
              <p class="tile-desc">隐藏时钟右侧提示，只保留更大的时间</p>
            </div>

            <div class="tile" :class="{ 'is-muted': !settings.bigClock }">
              <div class="tile-top">
                <span class="tile-label">大时钟字号</span>
                <span class="tile-value num">{{ settings.clockScale.toFixed(2) }}×</span>
              </div>
              <v-slider
                v-model="settings.clockScale"
                :disabled="!settings.bigClock"
                :max="2"
                :min="0.8"
                :step="0.05"
                color="primary"
                density="compact"
                hide-details
                thumb-size="22"
              />
              <p class="tile-desc">仅在大时钟模式下生效</p>
            </div>
          </div>
        </section>

        <section class="settings-group" aria-labelledby="bs-info-title">
          <h3 id="bs-info-title"><v-icon icon="mdi-text-box-outline" size="16" /> 信息与提醒</h3>
          <div class="group-grid">
            <div class="tile tile-full">
              <div class="tile-top">
                <span class="tile-label">界面密度</span>
                <span class="tile-value">{{ densityLabel }}</span>
              </div>
              <v-btn-toggle v-model="settings.density" class="density-toggle" color="primary" divided mandatory variant="outlined">
                <v-btn v-for="item in DENSITY_OPTIONS" :key="item.value" :value="item.value" size="small">{{ item.label }}</v-btn>
              </v-btn-toggle>
              <p class="tile-desc">控制信息卡片的间距与留白</p>
            </div>

            <div class="tile">
              <div class="tile-top">
                <span class="tile-label">HDR 高亮提醒</span>
                <v-switch v-model="settings.hdrHighlight" color="primary" density="compact" hide-details inset />
              </div>
              <p class="tile-desc">{{ supportsP3 ? '提醒文字使用 P3 高亮（当前显示器支持）' : '提醒文字使用 P3 高亮（当前显示器未报告支持）' }}</p>
            </div>

            <div class="tile">
              <div class="tile-top">
                <span class="tile-label">提醒铃声</span>
                <div class="row-actions">
                  <v-btn size="small" variant="text" @click="playBell">试听</v-btn>
                  <v-switch v-model="settings.reminderBell" color="primary" density="compact" hide-details inset />
                </div>
              </div>
              <p class="tile-desc">彩色提醒亮起时播放铃声</p>
            </div>
          </div>
        </section>

        <section class="settings-group" aria-labelledby="bs-reenter-title">
          <h3 id="bs-reenter-title"><v-icon icon="mdi-clock-start" size="16" /> 退出与重回</h3>
          <div class="group-grid">
            <div class="tile">
              <div class="tile-top">
                <span class="tile-label">自动重回看板</span>
                <v-switch v-model="settings.reenterEnabled" color="primary" density="compact" hide-details inset />
              </div>
              <p class="tile-desc">考试进行中退出后，到点自动回到全屏看板</p>
            </div>

            <div class="tile" :class="{ 'is-muted': !settings.reenterEnabled }">
              <div class="tile-top">
                <span class="tile-label">重回等待时间</span>
                <span class="tile-value num">{{ settings.reenterMinutes }} 分钟</span>
              </div>
              <v-slider
                v-model="settings.reenterMinutes"
                :disabled="!settings.reenterEnabled"
                :max="60"
                :min="1"
                :step="1"
                color="primary"
                density="compact"
                hide-details
                thumb-size="22"
              />
              <p class="tile-desc">仅在页面保持打开时计时</p>
            </div>
          </div>
        </section>

        <section class="settings-group" aria-labelledby="bs-remind-title">
          <h3 id="bs-remind-title"><v-icon icon="mdi-bell-ring-outline" size="16" /> 提醒</h3>

          <div class="group-grid">
            <div class="tile">
              <div class="tile-top">
                <span class="tile-label">结束前 15 分钟全屏提醒</span>
                <v-switch v-model="settings.endFullscreenReminder" color="primary" density="compact" hide-details inset />
              </div>
              <p class="tile-desc">距离每个科目结束 15 分钟时全屏弹出，点击「知道了」关闭</p>
            </div>

            <div class="tile">
              <div class="tile-top">
                <span class="tile-label">结束前 15 分钟语音提醒</span>
                <v-switch v-model="settings.endVoiceReminder" color="primary" density="compact" hide-details inset />
              </div>
              <p class="tile-desc">每个科目结束前 15 分钟先「滴」一声，再播放语音提醒</p>
            </div>

            <div class="tile">
              <div class="tile-top">
                <span class="tile-label">提醒音量</span>
                <span class="tile-value num">{{ settings.endVoiceVolume }}%</span>
              </div>
              <v-slider
                v-model="settings.endVoiceVolume"
                :max="100"
                :min="0"
                :step="5"
                color="primary"
                density="compact"
                hide-details
              />
              <div class="row-actions">
                <v-btn size="small" variant="text" prepend-icon="mdi-volume-high" @click="previewEndVoice">试听</v-btn>
              </div>
              <p class="tile-desc">首次使用需先点击页面任意位置才会出声</p>
            </div>
          </div>
        </section>

        <section class="settings-group" aria-labelledby="bs-time-title">
          <h3 id="bs-time-title"><v-icon icon="mdi-clock-check-outline" size="16" /> 时间同步</h3>

          <div class="sync-line">
            <span class="sync-clock num">{{ clockLine }}</span>
            <v-chip :color="statusColor" size="small" variant="tonal">{{ syncStatusLabel() }}</v-chip>
            <span class="sync-note">上次同步 {{ lastSyncText() }}</span>
            <span class="sync-note">偏移 {{ offsetText }}</span>
            <v-btn class="sync-now" :loading="syncState.syncing" prepend-icon="mdi-sync" size="small" variant="tonal" @click="syncNow">立即同步</v-btn>
          </div>
          <v-alert v-if="syncState.lastError" class="sync-alert" density="compact" type="warning" variant="tonal">
            {{ syncState.lastError }}，当前沿用最近一次校准结果。
          </v-alert>

          <div class="group-grid">
            <div class="tile tile-full">
              <label class="tile-label" for="bs-ntp">NTP 服务器</label>
              <v-text-field
                id="bs-ntp"
                v-model="settings.ntpServer"
                density="compact"
                hide-details
                maxlength="100"
                placeholder="ntp.aliyun.com"
                prepend-inner-icon="mdi-web"
                variant="outlined"
              />
              <p class="tile-desc">实际校时由星焰时间服务完成，此地址仅作为偏好记录</p>
            </div>

            <div class="tile">
              <div class="tile-top">
                <span class="tile-label">时间偏移</span>
                <span class="tile-value num">{{ signed(settings.timeOffsetSec) }} 秒</span>
              </div>
              <div class="step-control">
                <v-btn aria-label="减少时间偏移" icon="mdi-minus" size="26" variant="text" @click="step('timeOffsetSec', -0.05)" />
                <span class="step-value num">{{ signed(settings.timeOffsetSec) }}s</span>
                <v-btn aria-label="增加时间偏移" icon="mdi-plus" size="26" variant="text" @click="step('timeOffsetSec', 0.05)" />
              </div>
              <p class="tile-desc">只影响考试开始与结束判断，正数提前</p>
            </div>

            <div class="tile">
              <div class="tile-top">
                <span class="tile-label">自动时间偏移</span>
                <v-switch v-model="settings.autoOffset" color="primary" density="compact" hide-details inset />
              </div>
              <div class="step-control" :class="{ 'is-disabled': !settings.autoOffset }">
                <v-btn aria-label="减少每日增量" :disabled="!settings.autoOffset" icon="mdi-minus" size="26" variant="text" @click="step('autoOffsetSec', -0.05)" />
                <span class="step-value num">{{ signed(settings.autoOffsetSec) }}s/天</span>
                <v-btn aria-label="增加每日增量" :disabled="!settings.autoOffset" icon="mdi-plus" size="26" variant="text" @click="step('autoOffsetSec', 0.05)" />
              </div>
              <p class="tile-desc">{{ autoOffsetDetail }}</p>
            </div>

            <div class="tile">
              <div class="tile-top">
                <span class="tile-label">自动同步</span>
                <v-switch v-model="settings.autoSync" color="primary" density="compact" hide-details inset />
              </div>
              <p class="tile-desc">按设定间隔重新校准时间</p>
            </div>

            <div class="tile" :class="{ 'is-muted': !settings.autoSync }">
              <div class="tile-top">
                <span class="tile-label">同步间隔</span>
                <span class="tile-value num">{{ settings.syncIntervalMin }} 分钟</span>
              </div>
              <div class="step-control">
                <v-btn aria-label="缩短同步间隔" :disabled="!settings.autoSync" icon="mdi-minus" size="26" variant="text" @click="step('syncIntervalMin', -5)" />
                <span class="step-value num">{{ settings.syncIntervalMin }}m</span>
                <v-btn aria-label="延长同步间隔" :disabled="!settings.autoSync" icon="mdi-plus" size="26" variant="text" @click="step('syncIntervalMin', 5)" />
              </div>
              <p class="tile-desc">范围 5–180 分钟</p>
            </div>
          </div>
        </section>
      </div>

      <footer class="settings-foot">
        <span class="foot-note">设置自动保存 · <span class="num">{{ savedHint }}</span></span>
        <v-btn color="primary" prepend-icon="mdi-check" variant="flat" @click="close">完成</v-btn>
      </footer>

      <v-snackbar v-model="resetNotice" :timeout="2200" location="bottom">已恢复默认设置</v-snackbar>
    </div>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  DENSITY_OPTIONS,
  autoOffsetDays,
  currentAutoOffsetSec,
  persistSettings,
  resetSettings,
  settings,
} from '@/lib/settings'
import { playEndVoiceReminder } from '@/lib/endReminder'
import {
  formatClock,
  lastSyncText,
  serverNow,
  syncNow as runSync,
  syncState,
  syncStatusLabel,
} from '@/lib/serverTime'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const statusNow = ref(serverNow())
const resetNotice = ref(false)
const savedHint = ref('已保存')
let tick: number | undefined
let saveTimer: number | undefined

const supportsP3 = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(color-gamut: p3)').matches
  : false

const clockLine = computed(() => formatClock(statusNow.value))
const densityLabel = computed(() => DENSITY_OPTIONS.find((item) => item.value === settings.density)?.label ?? '最紧凑')

const offsetText = computed(() => {
  const manual = settings.timeOffsetSec
  const auto = currentAutoOffsetSec(statusNow.value)
  if (!manual && !auto) return '未配置'
  return signedBy(manual + auto)
})

const autoOffsetDetail = computed(() => {
  if (!settings.autoOffset) return '每天自动调整考试时间偏移，仅影响考试时间'
  const days = autoOffsetDays(statusNow.value)
  const value = signed(settings.autoOffsetSec) + ' 秒/天'
  return days > 0
    ? value + '，已累计 ' + days + ' 天（' + signed(currentAutoOffsetSec(statusNow.value)) + ' 秒）'
    : value + '，从今天开始累计'
})

const statusColor = computed(() => {
  const label = syncStatusLabel()
  if (label === '已校准') return 'success'
  if (label === '校准中') return 'info'
  if (label === '同步失败') return 'error'
  return 'warning'
})

function signed(value: number): string {
  const rounded = Math.round(value * 100) / 100
  if (!rounded) return '0'
  return rounded > 0 ? '+' + rounded : String(rounded)
}

function signedBy(value: number): string {
  return signed(value) + ' 秒'
}

function step(field: 'timeOffsetSec' | 'autoOffsetSec' | 'syncIntervalMin' | 'uiScale' | 'clockScale', delta: number): void {
  const min = field === 'syncIntervalMin' ? 5 : field === 'timeOffsetSec' ? -1800 : field === 'autoOffsetSec' ? -60 : field === 'uiScale' ? 50 : 0.8
  const max = field === 'syncIntervalMin' ? 180 : field === 'timeOffsetSec' ? 1800 : field === 'autoOffsetSec' ? 60 : field === 'uiScale' ? 200 : 2
  const value = Math.round((Number(settings[field]) + delta) * 100) / 100
  settings[field] = Math.min(max, Math.max(min, value))
}

function restoreDefaults(): void {
  resetSettings()
  statusNow.value = serverNow()
  resetNotice.value = true
}

function syncNow(): void {
  void runSync().then(() => {
    statusNow.value = serverNow()
  })
}

function playBell(): void {
  try {
    const ctx = new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const start = ctx.currentTime
    ;[880, 660].forEach((freq, index) => {
      const at = start + index * 0.3
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(0.2, at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.85)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(at)
      osc.stop(at + 0.9)
    })
    window.setTimeout(() => void ctx.close(), 2200)
  } catch {
    /* 浏览器拒绝音频时静默 */
  }
}

function previewEndVoice(): void {
  playEndVoiceReminder(settings.endVoiceVolume)
}

function flushSettings(): void {
  if (saveTimer) {
    window.clearTimeout(saveTimer)
    saveTimer = undefined
  }
  persistSettings()
}

function onClose(value: boolean): void {
  if (!value) emit('update:modelValue', false)
}

function close(): void {
  flushSettings()
  emit('update:modelValue', false)
}

watch(
  settings,
  () => {
    savedHint.value = '保存中…'
    if (saveTimer) window.clearTimeout(saveTimer)
    saveTimer = window.setTimeout(() => {
      saveTimer = undefined
      persistSettings()
      savedHint.value = '已保存'
    }, 240)
  },
  { deep: true },
)

onMounted(() => {
  statusNow.value = serverNow()
  tick = window.setInterval(() => {
    statusNow.value = serverNow()
  }, 1000)
})

onBeforeUnmount(() => {
  if (tick) window.clearInterval(tick)
  flushSettings()
})
</script>

<style scoped>
.settings-shell {
  display: flex;
  flex-direction: column;
  max-height: min(88vh, 900px);
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 22px;
  background: var(--bg-card);
  color: var(--text-1);
  box-shadow: 0 28px 70px rgba(0, 0, 0, 0.45);
}

.settings-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-card-sub);
}

.head-main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.head-icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--brand-soft);
  color: var(--brand-ink);
  flex: 0 0 auto;
}

.head-text h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
}

.head-text p {
  margin: 2px 0 0;
  color: var(--text-3);
  font-size: 12.5px;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
}

.settings-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  padding: 16px 20px 20px;
  display: grid;
  gap: 16px;
}

.settings-group {
  display: grid;
  gap: 10px;
}

.settings-group h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--text-2);
}

.group-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--bg-card-sub);
}

.tile {
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--bg-card);
}

.tile-full {
  grid-column: 1 / -1;
}

.tile.is-muted {
  opacity: 0.6;
}

.tile-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 30px;
}

.tile-label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.tile-value {
  color: var(--text-2);
  font-size: 12.5px;
  font-weight: 600;
}

.tile-desc {
  margin: 6px 0 0;
  color: var(--text-3);
  font-size: 11.5px;
  line-height: 1.5;
}

.row-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.density-toggle {
  margin-top: 6px;
}

.step-control {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 6px;
  padding: 2px 4px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--bg-input);
}

.step-control.is-disabled {
  opacity: 0.55;
}

.step-value {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
  white-space: nowrap;
}

.sync-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--bg-card-sub);
}

.sync-clock {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.sync-note {
  color: var(--text-3);
  font-size: 12px;
}

.sync-now {
  margin-left: auto;
}

.sync-alert {
  margin-top: 2px;
}

.settings-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 20px;
  border-top: 1px solid var(--border);
  background: var(--bg-card-sub);
}

.foot-note {
  color: var(--text-3);
  font-size: 12px;
}

.num {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 620px) {
  .settings-head {
    padding: 12px 14px;
    gap: 8px;
  }

  .head-text h2 {
    font-size: 16px;
  }

  .head-text p {
    display: none;
  }

  .settings-body {
    padding: 12px 14px 16px;
  }

  .settings-foot {
    padding: 10px 14px;
  }

  .group-grid {
    grid-template-columns: 1fr;
    padding: 10px;
  }

  .sync-now {
    margin-left: 0;
    width: 100%;
  }
}
</style>
