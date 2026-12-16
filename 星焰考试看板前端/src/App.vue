<template>
  <v-app>
    <v-main class="app-main">
      <home-page v-if="route === 'home'" @open-config="openConfig" @preview="openScreen" @settings="openSettings" />
      <settings-page v-else-if="route === 'settings'" @back="goHome" @preview="openScreen" />
      <exam-config-page v-else-if="route === 'config'" :config-id="configId" @back="goHome" @preview="openScreen" />
      <exam-screen v-else :config="activeConfig" @exit="goHome" />
    </v-main>
  </v-app>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import HomePage from '@/pages/HomePage.vue'
import SettingsPage from '@/pages/SettingsPage.vue'
import ExamConfigPage from '@/pages/ExamConfigPage.vue'
import ExamScreen from '@/components/ExamScreen.vue'
import { loadConfigs, getActiveId, getActiveConfig } from '@/lib/store'
import type { ExamConfigRecord } from '@/lib/types'
import { startTimeSync } from '@/lib/serverTime'
import { primeChime } from '@/lib/chime'
import { primeEndReminder } from '@/lib/endReminder'
import { settings } from '@/lib/settings'
import { armReenter, cancelReenter, examInProgress, resumeReenter } from '@/lib/reenter'

type RouteName = 'home' | 'settings' | 'config' | 'screen'

/** 被星焰作业板以 iframe 嵌入时，全屏/退出由父页的覆盖层负责 */
const embedded = window.parent !== window
const MSG_BOARD_EXIT = 'starflame-exam-board:exit'
const MSG_BOARD_REENTER = 'starflame-exam-board:reenter'

function notifyParent(type: string): void {
  try {
    window.parent.postMessage({ type }, '*')
  } catch {
    /* 忽略 */
  }
}

const route = ref<RouteName>(readRoute())
const configId = ref(readConfigId())
const configs = ref<ExamConfigRecord[]>([])
const activeId = ref(getActiveId())

function readRoute(): RouteName {
  const hash = window.location.hash.replace(/^#\/?/, '')
  if (hash.startsWith('screen')) return 'screen'
  if (hash.startsWith('settings')) return 'settings'
  if (hash.startsWith('config')) return 'config'
  return 'home'
}

/** 二级页面：#/config/<id>；#/config/new 或空表示新建 */
function readConfigId(): string {
  const hash = window.location.hash.replace(/^#\/?/, '')
  if (!hash.startsWith('config')) return ''
  const rest = hash.slice('config'.length).replace(/^\/+/, '').split(/[?#]/)[0] ?? ''
  if (!rest || rest === 'new') return ''
  try {
    return decodeURIComponent(rest)
  } catch {
    return rest
  }
}

function goHome(): void {
  window.location.hash = '#/'
  if (embedded) {
    notifyParent(MSG_BOARD_EXIT)
    return
  }
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
}

function openSettings(): void {
  window.location.hash = '#/settings'
}

function openScreen(): void {
  window.location.hash = '#/screen'
  if (embedded) {
    notifyParent(MSG_BOARD_REENTER)
    return
  }
  // 进入看板即请求浏览器全屏（投影场景）。部分浏览器/内嵌环境会拒绝，忽略即可。
  const el = document.documentElement
  if (!document.fullscreenElement && el.requestFullscreen) {
    void el.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined)
  }
}

/** id 为空表示新建配置页 */
function openConfig(id: string): void {
  window.location.hash = id ? '#/config/' + encodeURIComponent(id) : '#/config/new'
}

function refresh(): void {
  configs.value = loadConfigs()
  activeId.value = getActiveId()
  configId.value = readConfigId()
}

/** 离开看板：考试进行中则按设置计时自动重回；手动重进看板会取消计时 */
function handleLeaveScreen(): void {
  const config = activeConfig.value
  if (settings.reenterEnabled && config && examInProgress(config)) {
    armReenter(config.id, settings.reenterMinutes)
  } else {
    cancelReenter()
  }
}

function onHashChange(): void {
  const next = readRoute()
  const prev = route.value
  route.value = next
  refresh()
  if (prev === 'screen' && next !== 'screen') handleLeaveScreen()
  else if (prev !== 'screen' && next === 'screen') cancelReenter()
}

function onReenterRequest(event: Event): void {
  const detail = (event as CustomEvent<{ configId?: string }>).detail
  const config = activeConfig.value
  if (route.value === 'screen' || !config) return
  if (detail?.configId && detail.configId !== config.id) return
  if (!settings.reenterEnabled || !examInProgress(config)) {
    cancelReenter()
    return
  }
  openScreen()
}

const activeConfig = computed(() => {
  const hit = configs.value.find((item) => item.id === activeId.value)
  return hit ?? configs.value[0] ?? getActiveConfig() ?? null
})

function unlockChime(): void {
  primeChime()
  primeEndReminder()
  window.removeEventListener('pointerdown', unlockChime)
}

onMounted(() => {
  refresh()
  startTimeSync()
  resumeReenter()
  if (route.value === 'screen') {
    cancelReenter()
    // 从作业板跳转打开时尝试进入全屏（浏览器可能因无用户手势拒绝，忽略即可）
    if (!embedded) {
      const el = document.documentElement
      if (!document.fullscreenElement && el.requestFullscreen) {
        void el.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined)
      }
    }
  }
  window.addEventListener('pointerdown', unlockChime)
  window.addEventListener('hashchange', onHashChange)
  window.addEventListener('exam-board:changed', refresh)
  window.addEventListener('exam-board:active', refresh)
  window.addEventListener('exam-board:reenter', onReenterRequest)
})

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', onHashChange)
  window.removeEventListener('exam-board:changed', refresh)
  window.removeEventListener('exam-board:active', refresh)
  window.removeEventListener('pointerdown', unlockChime)
  window.removeEventListener('exam-board:reenter', onReenterRequest)
})
</script>

<style scoped>
.app-main {
  display: flex;
  flex-direction: column;
  min-height: 100%;
}
</style>
