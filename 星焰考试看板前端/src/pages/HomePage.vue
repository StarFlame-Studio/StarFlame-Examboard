<template>
  <FeaturePage
    description="管理考试安排，也可以将配置用于全屏考场看板。"
    icon="mdi-calendar-check"
    title="星焰考试看板"
    @back="noop"
  >
    <template #actions>
      <v-btn color="primary" prepend-icon="mdi-plus" variant="flat" @click="createNewConfig">新建配置</v-btn>
      <v-btn prepend-icon="mdi-import" variant="outlined" @click="showImportDialog">导入配置</v-btn>
      <v-btn prepend-icon="mdi-monitor-eye" variant="outlined" @click="openScreen">全屏看板</v-btn>
      <v-btn prepend-icon="mdi-cog-outline" variant="text" @click="emit('settings')">设置</v-btn>
      <v-btn prepend-icon="mdi-refresh" variant="text" @click="loadConfigs">刷新</v-btn>
    </template>

    <v-alert v-if="success" closable density="comfortable" type="success" variant="tonal" @click:close="success = ''">{{ success }}</v-alert>

    <section aria-labelledby="exam-config-title" class="exam-panel">
      <header class="exam-section-heading">
        <h2 id="exam-config-title">考试配置</h2>
        <span>{{ configs.length }} 个配置</span>
      </header>
      <ul v-if="configs.length" class="exam-list">
        <li v-for="config in configs" :key="config.id" :class="{ 'is-active': config.id === activeId }">
          <span aria-hidden="true" class="exam-row-icon"><v-icon icon="mdi-calendar-text" size="21" /></span>
          <div class="exam-details">
            <h3>
              {{ config.examName || '配置 ' + config.id }}
              <v-chip v-if="config.id === activeId" class="ml-2" color="primary" size="x-small" variant="tonal">全屏展示中</v-chip>
            </h3>
            <p v-if="config.message">{{ config.message }}</p>
            <span>
              {{ config.examInfos.length }} 堂考试<span v-if="config.room"> · {{ config.room }}</span>
              <template v-if="config.examInfos.length">· {{ rangeText(config) }}</template>
              · 来源：{{ originText(config.origin) }}
            </span>
          </div>
          <div class="exam-actions">
            <v-btn :disabled="config.id === activeId" prepend-icon="mdi-monitor-eye" size="small" variant="tonal" @click="activate(config)">
              全屏展示
            </v-btn>
            <v-btn :aria-label="'打开配置详情' + (config.examName || config.id)" append-icon="mdi-chevron-right" variant="text" @click="openConfig(config.id)">
              查看 / 编辑
            </v-btn>
          </div>
        </li>
      </ul>
      <div v-else class="exam-empty">
        <v-icon aria-hidden="true" icon="mdi-calendar-blank" size="32" />
        <h3>还没有考试配置</h3>
        <p>新建一份配置，或导入星焰作业板已有的 JSON 配置。</p>
      </div>
    </section>

    <v-dialog v-model="importDialog" max-width="800" persistent>
      <import-dialog @close="importDialog = false" @imported="onImported" />
    </v-dialog>
  </FeaturePage>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import FeaturePage from '@/components/FeaturePage.vue'
import ImportDialog from '@/components/ImportDialog.vue'
import type { ExamConfigData, ExamConfigRecord } from '@/lib/types'
import { getActiveId, importConfigs, loadConfigs as readConfigs, setActiveId } from '@/lib/store'
import { takeFlash } from '@/lib/flash'

const emit = defineEmits<{ preview: []; settings: []; 'open-config': [id: string] }>()

const configs = ref<ExamConfigRecord[]>([])
const activeId = ref('')
const success = ref('')
const importDialog = ref(false)

function loadConfigs(): void {
  configs.value = readConfigs()
  activeId.value = getActiveId()
}

function noop(): void {
  /* 首页不需要返回 */
}

function originText(origin: ExamConfigRecord['origin']): string {
  if (origin === 'remote') return '远程导入'
  if (origin === 'json') return 'JSON 导入'
  return '手工新建'
}

function rangeText(config: ExamConfigRecord): string {
  const first = config.examInfos[0]
  const last = config.examInfos[config.examInfos.length - 1]
  if (!first || !last) return ''
  return first.start.slice(0, 10) + (first.start.slice(0, 10) === last.start.slice(0, 10) ? '' : ' ~ ' + last.start.slice(0, 10))
}

function createNewConfig(): void {
  emit('open-config', '')
}

function openConfig(id: string): void {
  emit('open-config', id)
}

function showImportDialog(): void {
  importDialog.value = true
}

function onImported(list: ExamConfigData[], origin: 'json' | 'remote', note: string): void {
  const created = importConfigs(list, origin, note)
  importDialog.value = false
  success.value = '导入成功：' + created.length + ' 份配置、' + created.reduce((sum, item) => sum + item.examInfos.length, 0) + ' 堂考试'
  if (created[0]) setActiveId(created[0].id)
  loadConfigs()
}

function activate(config: ExamConfigRecord): void {
  setActiveId(config.id)
  activeId.value = config.id
  emit('preview')
}

function openScreen(): void {
  emit('preview')
}

onMounted(() => {
  loadConfigs()
  const flash = takeFlash()
  if (flash) success.value = flash
})
</script>

<style scoped>
.exam-panel {
  min-width: 0;
  padding: clamp(14px, 3vw, 22px);
  border: 1px solid var(--border-strong);
  border-radius: var(--r-lg);
  background: var(--bg-card);
}

.exam-section-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px 12px;
  margin-bottom: 12px;
}

.exam-section-heading h2 {
  font-size: 1.25rem;
  line-height: 1.3;
}

.exam-section-heading span,
.exam-details span,
.exam-empty p {
  color: var(--text-2);
  font-size: 0.875rem;
  line-height: 1.55;
}

.exam-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.exam-list li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  background: var(--bg-card-sub);
  transition: border-color var(--dur-fast) var(--ease), background-color var(--dur-fast) var(--ease);
}

@media (hover: hover) {
  .exam-list li:hover {
    border-color: var(--border-strong);
    background: var(--bg-hover);
  }

  .exam-list li.is-active:hover {
    background: var(--brand-soft);
  }
}

.exam-list li.is-active {
  border-color: rgba(244, 81, 30, 0.45);
  background: var(--brand-soft);
}

.exam-row-icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: var(--r-xs);
  background: var(--brand-soft);
  color: var(--text-2);
}

.exam-details {
  min-width: 0;
  overflow-wrap: anywhere;
}

.exam-details h3,
.exam-empty h3 {
  font-size: 1rem;
}

.exam-details h3 {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.exam-details p {
  margin: 4px 0;
  color: var(--text-2);
  font-size: 0.875rem;
  line-height: 1.55;
}

.exam-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.exam-actions :deep(.v-btn) {
  min-height: 36px;
}

.exam-empty {
  display: grid;
  justify-items: center;
  gap: 7px;
  padding: 26px 14px;
  border: 1px dashed var(--border-strong);
  border-radius: var(--r-sm);
  background: var(--bg-card-sub);
  text-align: center;
}

.exam-empty .v-icon {
  color: var(--text-2);
}

@media (max-width: 720px) {
  .exam-list li {
    grid-template-columns: auto minmax(0, 1fr);
    align-items: start;
  }
  .exam-actions {
    grid-column: 2;
    justify-self: start;
    margin-inline-start: -8px;
    flex-wrap: wrap;
  }
}

/* 触屏：可点区域至少 44px */
@media (pointer: coarse) {
  .exam-actions :deep(.v-btn) {
    min-height: 44px;
  }
}
</style>
