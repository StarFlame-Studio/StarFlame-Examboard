<template>
  <feature-page
    description="全屏看板的播放参数与时间校准。修改会自动保存，并立即作用于看板。"
    icon="mdi-tune-variant"
    title="设置"
    @back="emit('back')"
  >
    <template #actions>
      <v-chip class="saved-chip" prepend-icon="mdi-check-circle-outline" size="small" variant="tonal">自动保存</v-chip>
      <v-btn prepend-icon="mdi-monitor-eye" variant="outlined" @click="emit('preview')">预览看板</v-btn>
    </template>

    <section aria-labelledby="player-settings-title" class="settings-section">
      <header class="section-head">
        <div class="section-heading">
          <span aria-hidden="true" class="section-icon"><v-icon icon="mdi-television-play" size="20" /></span>
          <div>
            <h2 id="player-settings-title">播放器</h2>
            <p>显示、密度与提醒偏好</p>
          </div>
        </div>
        <v-btn prepend-icon="mdi-restore" size="small" variant="text" @click="restoreDefaults">恢复默认</v-btn>
      </header>

      <div class="card-grid">
        <article class="setting-card" aria-labelledby="screen-settings-title">
          <header class="card-head">
            <v-icon icon="mdi-monitor" size="18" />
            <h3 id="screen-settings-title">画面</h3>
            <span>默认值与缩放</span>
          </header>

          <div class="tile-grid">
            <div class="setting-tile">
              <label class="tile-label" for="default-room">默认考场号</label>
              <p class="tile-desc">看板未填写考场时展示</p>
              <v-text-field
                id="default-room"
                v-model="settings.defaultRoom"
                density="compact"
                hide-details
                maxlength="12"
                placeholder="08"
                variant="outlined"
              />
            </div>

            <div class="setting-tile">
              <div class="tile-top">
                <span class="tile-label">界面缩放</span>
                <span class="tile-value num">{{ settings.uiScale }}%</span>
              </div>
              <v-slider v-model="settings.uiScale" :max="200" :min="50" :step="5" color="primary" density="compact" hide-details thumb-size="28" />
              <div class="slider-scale"><span>50%</span><span>100%</span><span>200%</span></div>
              <p class="tile-desc">看板会按屏幕分辨率自动适配默认缩放（4K 为 140%），此处可在此基础上再手动调整</p>
            </div>

            <div class="setting-tile tile-full">
              <div class="tile-top">
                <span class="tile-label">大时钟模式</span>
                <v-switch v-model="settings.bigClock" color="primary" density="compact" hide-details inset />
              </div>
              <p class="tile-desc">隐藏时钟右侧提示，仅保留更大的时间</p>
            </div>

            <div class="setting-tile tile-full" :class="{ 'is-muted': !settings.bigClock }">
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
                thumb-size="28"
              />
              <p class="tile-desc">仅在大时钟模式下生效</p>
            </div>
          </div>
        </article>

        <article class="setting-card" aria-labelledby="info-settings-title">
          <header class="card-head">
            <v-icon icon="mdi-text-box-outline" size="18" />
            <h3 id="info-settings-title">信息与提醒</h3>
            <span>考试信息区的可读性</span>
          </header>

          <div class="tile-grid">
            <div class="setting-tile tile-full">
              <div class="tile-top">
                <span class="tile-label">界面密度</span>
                <span class="tile-value">{{ densityLabel }}</span>
              </div>
              <v-btn-toggle v-model="settings.density" class="density-toggle" color="primary" divided mandatory variant="outlined">
                <v-btn v-for="item in DENSITY_OPTIONS" :key="item.value" :value="item.value" size="small">{{ item.label }}</v-btn>
              </v-btn-toggle>
              <p class="tile-desc">控制信息卡片的间距与留白</p>
            </div>

            <div class="setting-tile tile-full">
              <div class="tile-top">
                <span class="tile-label">HDR 高亮提醒</span>
                <v-switch v-model="settings.hdrHighlight" color="primary" density="compact" hide-details inset />
              </div>
              <p class="tile-desc">提醒文字使用 P3 高亮，显示器支持时生效</p>
              <span class="tile-foot">{{ supportsP3 ? '当前显示器支持 P3' : '当前显示器未报告 P3' }}</span>
            </div>

            <div class="setting-tile tile-full">
              <div class="tile-top">
                <span class="tile-label">提醒铃声</span>
                <div class="bell-controls">
                  <v-btn size="small" variant="text" @click="playBell">试听</v-btn>
                  <v-switch v-model="settings.reminderBell" color="primary" density="compact" hide-details inset />
                </div>
              </div>
              <p class="tile-desc">彩色提醒亮起时播放铃声</p>
            </div>
          </div>
        </article>

        <article class="setting-card" aria-labelledby="reenter-settings-title">
          <header class="card-head">
            <v-icon icon="mdi-clock-start" size="18" />
            <h3 id="reenter-settings-title">退出与重回</h3>
            <span>考试中离开看板</span>
          </header>

          <div class="tile-grid">
            <div class="setting-tile tile-full">
              <div class="tile-top">
                <span class="tile-label">自动重回看板</span>
                <v-switch v-model="settings.reenterEnabled" color="primary" density="compact" hide-details inset />
              </div>
              <p class="tile-desc">考试进行中退出看板后，到点自动回到全屏看板</p>
            </div>

            <div class="setting-tile tile-full" :class="{ 'is-muted': !settings.reenterEnabled }">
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
                thumb-size="28"
              />
              <p class="tile-desc">仅在页面保持打开时计时，关闭网站即取消</p>
            </div>
          </div>
        </article>
      </div>
    </section>

    <section aria-labelledby="reminder-settings-title" class="settings-section">
      <header class="section-head">
        <div class="section-heading">
          <span aria-hidden="true" class="section-icon"><v-icon icon="mdi-bell-ring-outline" size="20" /></span>
          <div>
            <h2 id="reminder-settings-title">提醒</h2>
            <p>考试结束前的语音提醒</p>
          </div>
        </div>
      </header>

      <div class="card-grid">
        <article class="setting-card" aria-labelledby="end-reminder-title">
          <header class="card-head">
            <v-icon icon="mdi-bell-alert-outline" size="18" />
            <h3 id="end-reminder-title">结束前 15 分钟</h3>
            <span>每个科目</span>
          </header>

          <div class="tile-grid">
            <div class="setting-tile tile-full">
              <div class="tile-top">
                <span class="tile-label">全屏提醒</span>
                <v-switch v-model="settings.endFullscreenReminder" color="primary" density="compact" hide-details inset />
              </div>
              <p class="tile-desc">距离每个科目考试结束还有 15 分钟时，全屏弹出提醒，点击「知道了」关闭</p>
            </div>

            <div class="setting-tile tile-full">
              <div class="tile-top">
                <span class="tile-label">语音提醒</span>
                <v-switch v-model="settings.endVoiceReminder" color="primary" density="compact" hide-details inset />
              </div>
              <p class="tile-desc">距离每个科目考试结束还有 15 分钟时，先「滴」一声，再播放「离考试结束还有 15 分钟」的语音</p>
            </div>

            <div class="setting-tile tile-full">
              <div class="tile-top">
                <span class="tile-label">提醒音量</span>
                <span class="tile-value num">{{ settings.endVoiceVolume }}%</span>
              </div>
              <v-slider v-model="settings.endVoiceVolume" :max="100" :min="0" :step="5" color="primary" density="compact" hide-details thumb-size="28" />
              <div class="row-actions">
                <v-btn size="small" variant="text" prepend-icon="mdi-volume-high" @click="previewEndVoice">试听</v-btn>
              </div>
              <p class="tile-desc">首次使用需先点击页面任意位置，浏览器才允许播放声音</p>
            </div>
          </div>
        </article>
      </div>
    </section>

    <section aria-labelledby="time-settings-title" class="settings-section">
      <header class="section-head">
        <div class="section-heading">
          <span aria-hidden="true" class="section-icon"><v-icon icon="mdi-clock-check-outline" size="20" /></span>
          <div>
            <h2 id="time-settings-title">时间同步</h2>
            <p>服务器校时、偏移与自动同步</p>
          </div>
        </div>
      </header>

      <div class="sync-grid">
        <article class="setting-card status-card" aria-labelledby="sync-status-title">
          <header class="card-head">
            <v-icon icon="mdi-clock-outline" size="18" />
            <h3 id="sync-status-title">当前时间</h3>
            <span>{{ dateLine }}</span>
          </header>

          <div class="sync-clock num">{{ clockLine }}</div>

          <div class="sync-chip-row">
            <v-chip :color="statusColor" size="small" variant="tonal">{{ syncStatusLabel() }}</v-chip>
            <span class="sync-note">上次同步 {{ lastSyncText() }}</span>
          </div>

          <dl class="sync-facts">
            <div class="sync-fact">
              <dt>NTP 服务器</dt>
              <dd :title="sourceDisplay">{{ sourceDisplay }}</dd>
            </div>
            <div class="sync-fact">
              <dt>考试时间偏移</dt>
              <dd class="num">{{ offsetText }}</dd>
            </div>
            <div class="sync-fact">
              <dt>自动同步</dt>
              <dd>{{ settings.autoSync ? '每 ' + settings.syncIntervalMin + ' 分钟' : '已关闭' }}</dd>
            </div>
            <div class="sync-fact">
              <dt>自动偏移</dt>
              <dd>{{ settings.autoOffset ? '每天 ' + signed(settings.autoOffsetSec) + ' 秒' : '未开启' }}</dd>
            </div>
          </dl>

          <v-alert v-if="syncState.lastError" class="sync-alert" density="compact" type="warning" variant="tonal">
            {{ syncState.lastError }}，当前沿用最近一次校准结果。
          </v-alert>

          <div class="sync-actions">
            <v-btn prepend-icon="mdi-refresh" variant="tonal" @click="refreshStatus">刷新状态</v-btn>
            <v-btn color="primary" :loading="syncState.syncing" prepend-icon="mdi-sync" variant="flat" @click="syncNow">立即同步</v-btn>
          </div>
        </article>

        <article class="setting-card" aria-labelledby="sync-config-title">
          <header class="card-head">
            <v-icon icon="mdi-server-network" size="18" />
            <h3 id="sync-config-title">同步配置</h3>
            <span>修改后自动保存</span>
          </header>

          <div class="sync-config-grid">
            <div class="setting-tile tile-full">
              <label class="tile-label" for="ntp-server">NTP 服务器</label>
              <v-text-field
                id="ntp-server"
                v-model="settings.ntpServer"
                density="compact"
                hide-details
                maxlength="100"
                placeholder="ntp.aliyun.com"
                prepend-inner-icon="mdi-web"
                variant="outlined"
              />
              <p class="tile-desc">实际校时由星焰时间服务完成，此地址仅作为播放器偏好记录。</p>
            </div>

            <div class="setting-tile">
              <div class="tile-top">
                <span class="tile-label">时间偏移</span>
                <span class="tile-value num">{{ signed(settings.timeOffsetSec) }} 秒</span>
              </div>
              <div class="step-control">
                <v-btn aria-label="减少时间偏移" icon="mdi-minus" size="28" variant="text" @click="step('timeOffsetSec', -0.05)" />
                <span class="step-value num">{{ signed(settings.timeOffsetSec) }}s</span>
                <v-btn aria-label="增加时间偏移" icon="mdi-plus" size="28" variant="text" @click="step('timeOffsetSec', 0.05)" />
              </div>
              <p class="tile-desc">只影响考试开始、结束判断，屏幕时钟仍显示真实时间；正数提前，负数延后，范围 ±1800 秒</p>
            </div>

            <div class="setting-tile">
              <div class="tile-top">
                <span class="tile-label">自动时间偏移</span>
                <v-switch v-model="settings.autoOffset" color="primary" density="compact" hide-details inset />
              </div>
              <div class="step-control" :class="{ 'is-disabled': !settings.autoOffset }">
                <v-btn aria-label="减少每日增量" :disabled="!settings.autoOffset" icon="mdi-minus" size="28" variant="text" @click="step('autoOffsetSec', -0.05)" />
                <span class="step-value num">{{ signed(settings.autoOffsetSec) }}s/天</span>
                <v-btn aria-label="增加每日增量" :disabled="!settings.autoOffset" icon="mdi-plus" size="28" variant="text" @click="step('autoOffsetSec', 0.05)" />
              </div>
              <p class="tile-desc">{{ autoOffsetDetail }}</p>
            </div>

            <div class="setting-tile">
              <div class="tile-top">
                <span class="tile-label">自动同步</span>
                <v-switch v-model="settings.autoSync" color="primary" density="compact" hide-details inset />
              </div>
              <p class="tile-desc">按设定间隔从时间服务重新校准</p>
            </div>

            <div class="setting-tile" :class="{ 'is-muted': !settings.autoSync }">
              <div class="tile-top">
                <span class="tile-label">同步间隔</span>
                <span class="tile-value num">{{ settings.syncIntervalMin }} 分钟</span>
              </div>
              <div class="step-control">
                <v-btn aria-label="缩短同步间隔" :disabled="!settings.autoSync" icon="mdi-minus" size="28" variant="text" @click="step('syncIntervalMin', -5)" />
                <span class="step-value num">{{ settings.syncIntervalMin }}m</span>
                <v-btn aria-label="延长同步间隔" :disabled="!settings.autoSync" icon="mdi-plus" size="28" variant="text" @click="step('syncIntervalMin', 5)" />
              </div>
              <p class="tile-desc">范围 5–180 分钟</p>
            </div>
          </div>
        </article>
      </div>
    </section>

    <v-snackbar v-model="resetNotice" :timeout="2200" location="bottom">已恢复默认设置</v-snackbar>
  </feature-page>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import FeaturePage from '@/components/FeaturePage.vue'
import {
  DENSITY_OPTIONS,
  autoOffsetDays,
  currentAutoOffsetSec,
  persistSettings,
  resetSettings,
  settings,
} from '@/lib/settings'
import {
  formatClock,
  lastSyncText,
  serverNow,
  syncNow as runSync,
  syncState,
  syncStatusLabel,
} from '@/lib/serverTime'
import { playEndVoiceReminder } from '@/lib/endReminder'

const emit = defineEmits<{ back: []; preview: [] }>()

const statusNow = ref(serverNow())
const resetNotice = ref(false)
let tick: number | undefined
let saveTimer: number | undefined

const supportsP3 = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(color-gamut: p3)').matches
  : false

const clockLine = computed(() => formatClock(statusNow.value))
const dateLine = computed(() => {
  const date = statusNow.value
  const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getDay()]
  return date.getFullYear() + '/' + String(date.getMonth() + 1).padStart(2, '0') + '/' + String(date.getDate()).padStart(2, '0') + ' ' + week
})

const densityLabel = computed(() => DENSITY_OPTIONS.find((item) => item.value === settings.density)?.label ?? '最紧凑')

const offsetText = computed(() => {
  const manual = settings.timeOffsetSec
  const auto = currentAutoOffsetSec(statusNow.value)
  if (!manual && !auto) return '未配置'
  return signedBy(manual + auto)
})

const autoOffsetDetail = computed(() => {
  if (!settings.autoOffset) return '每天自动调整考试时间偏移，增量可正可负；不影响屏幕时钟'
  const days = autoOffsetDays(statusNow.value)
  const value = signed(settings.autoOffsetSec) + ' 秒/天'
  return days > 0
    ? value + '，已累计 ' + days + ' 天（' + signed(currentAutoOffsetSec(statusNow.value)) + ' 秒），仅影响考试时间'
    : value + '，从今天开始累计，仅影响考试时间'
})

const sourceDisplay = computed(() => {
  if (syncState.configuredSource === 'local') return '本地系统时钟'
  return syncState.host || settings.ntpServer || '—'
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

function refreshStatus(): void {
  statusNow.value = serverNow()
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
    const notes = [880, 660]
    notes.forEach((freq, index) => {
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

watch(
  settings,
  () => {
    if (saveTimer) window.clearTimeout(saveTimer)
    saveTimer = window.setTimeout(() => {
      saveTimer = undefined
      persistSettings()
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
.saved-chip {
  background: var(--success-soft);
  color: var(--success-ink);
  font-weight: 600;
}

.settings-section {
  display: grid;
  gap: 12px;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
}

.section-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.section-icon {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: var(--r-sm);
  background: var(--brand-soft);
  color: var(--brand-1);
}

.section-heading h2 {
  font-size: 1.25rem;
  line-height: 1.3;
}

.section-heading p {
  margin-top: 1px;
  color: var(--text-3);
  font-size: 0.8125rem;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(330px, 1fr));
  gap: 14px;
  align-items: start;
}

.setting-card {
  display: grid;
  gap: 12px;
  min-width: 0;
  padding: clamp(14px, 2vw, 20px);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--bg-card);
  box-shadow: 0 1px 2px rgba(31, 27, 24, 0.04);
}

.card-head {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.card-head .v-icon {
  color: var(--text-2);
}

.card-head h3 {
  font-size: 1rem;
  font-weight: 700;
  white-space: nowrap;
}

.card-head span {
  margin-left: auto;
  overflow: hidden;
  color: var(--text-3);
  font-size: 0.8125rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tile-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.tile-full {
  grid-column: 1 / -1;
}

.setting-tile {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  padding: 11px 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  background: var(--bg-card-sub);
}

.setting-tile.is-muted {
  opacity: 0.65;
}

/* 禁用状态下的滑块仍要看得见：主题的 surface 色与卡片底色相近，会直接消失 */
.setting-tile.is-muted :deep(.v-slider-track__background) {
  background: rgba(31, 27, 24, 0.14);
}

.setting-tile.is-muted :deep(.v-slider-thumb__surface) {
  background: var(--bg-card);
  border: 1px solid rgba(31, 27, 24, 0.2);
}

.tile-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}

.tile-label {
  font-size: 0.875rem;
  font-weight: 650;
  color: var(--text-1);
}

.tile-value {
  flex: 0 0 auto;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand-ink);
  font-size: 0.75rem;
  font-weight: 650;
  white-space: nowrap;
}

.tile-desc {
  margin: 0;
  color: var(--text-3);
  font-size: 0.8125rem;
  line-height: 1.45;
}

.tile-foot {
  color: var(--text-3);
  font-size: 0.75rem;
  line-height: 1.4;
}

.bell-controls {
  display: flex;
  align-items: center;
  gap: 4px;
}

.slider-scale {
  display: flex;
  justify-content: space-between;
  color: var(--text-3);
  font-size: 0.75rem;
}

.density-toggle {
  width: 100%;
}

.density-toggle :deep(.v-btn) {
  flex: 1 1 0;
  min-width: 0;
  min-height: 36px;
  padding-inline: 4px;
  font-size: 0.8125rem;
}

.step-control {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--bg-card);
}

.step-control.is-disabled {
  opacity: 0.6;
}

.step-control :deep(.v-btn) {
  color: var(--text-2);
  min-width: 36px;
  min-height: 36px;
}

.step-value {
  min-width: 62px;
  padding-inline: 4px;
  color: var(--text-1);
  font-size: 0.875rem;
  font-weight: 650;
  text-align: center;
  white-space: nowrap;
}

.sync-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
  gap: 14px;
  align-items: start;
}

.status-card {
  background:
    radial-gradient(ellipse at 0% 0%, rgba(244, 81, 30, 0.08), transparent 62%),
    var(--bg-card);
}

.sync-clock {
  font-size: clamp(1.75rem, 5vw, 2.5rem);
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1;
  color: var(--text-1);
}

.sync-chip-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
}

.sync-note {
  color: var(--text-3);
  font-size: 0.8125rem;
}

.sync-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}

.sync-fact {
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-card-sub);
}

.sync-fact dt {
  color: var(--text-3);
  font-size: 0.75rem;
}

.sync-fact dd {
  margin: 2px 0 0;
  overflow: hidden;
  color: var(--text-1);
  font-size: 0.875rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sync-alert {
  font-size: 0.8125rem;
}

.sync-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 2px;
}

.sync-config-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.sync-config-grid .tile-full {
  grid-column: 1 / -1;
}

@media (max-width: 960px) {
  .sync-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 440px) {
  .tile-grid,
  .sync-config-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .density-toggle :deep(.v-btn) {
    font-size: 0.8125rem;
    min-height: 44px;
  }
}

/* 触屏：可点区域至少 44px */
@media (pointer: coarse) {
  .step-control :deep(.v-btn) {
    min-width: 44px;
    min-height: 44px;
  }

  .density-toggle :deep(.v-btn) {
    min-height: 44px;
  }

  .setting-tile :deep(.v-field__input) {
    min-height: 44px;
  }
}
</style>
