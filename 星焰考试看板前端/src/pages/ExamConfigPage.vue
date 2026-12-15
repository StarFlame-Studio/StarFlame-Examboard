<template>
  <FeaturePage :description="description" icon="mdi-calendar-text" :title="title" @back="emit('back')">
    <template #actions>
      <v-chip v-if="isActive" color="primary" prepend-icon="mdi-monitor-eye" size="small" variant="tonal">全屏展示中</v-chip>
      <v-btn v-if="!notFound" prepend-icon="mdi-monitor-eye" variant="outlined" @click="preview">全屏预览</v-btn>
      <v-btn prepend-icon="mdi-arrow-left" variant="text" @click="emit('back')">返回列表</v-btn>
    </template>

    <v-alert v-if="success" border="start" closable type="success" variant="tonal" @click:close="success = ''">
      <div class="d-flex align-center">
        <v-icon class="mr-2">mdi-check-circle</v-icon>
        {{ success }}
      </div>
    </v-alert>
    <v-alert v-if="failure" border="start" closable type="error" variant="tonal" @click:close="failure = ''">
      <div class="d-flex align-center">
        <v-icon class="mr-2">mdi-alert-circle</v-icon>
        {{ failure }}
      </div>
    </v-alert>

    <v-alert v-if="notFound" border="start" type="warning" variant="tonal">
      <div class="font-weight-bold">找不到这份考试配置</div>
      <div class="mt-1 text-body-2">它可能已被删除，或者链接不完整。请回到首页重新选择。</div>
      <v-btn class="mt-3" prepend-icon="mdi-arrow-left" variant="outlined" @click="emit('back')">返回首页</v-btn>
    </v-alert>

    <section v-else aria-labelledby="config-editor-title" class="config-panel">
      <h2 id="config-editor-title" class="sr-only">考试配置查看与编辑</h2>
      <exam-config-editor
        ref="editorRef"
        v-model="draft"
        :exam-id="currentId"
        :initial-edit="isNew"
        :saving="saving"
        :subjects="subjectNames"
        @delete="confirmDelete"
        @preview="preview"
        @save="saveConfig"
      />
    </section>

    <v-dialog v-model="deleteDialog" max-width="420">
      <v-card>
        <v-card-title>确认删除</v-card-title>
        <v-card-text>确定要删除「{{ draft.examName || '该配置' }}」吗？删除后无法恢复。</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="deleteDialog = false">取消</v-btn>
          <v-btn color="error" variant="elevated" @click="doDelete">删除</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </FeaturePage>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import FeaturePage from '@/components/FeaturePage.vue'
import ExamConfigEditor from '@/components/ExamConfigEditor.vue'
import type { ExamConfigData, ExamConfigDraft, ExamConfigRecord } from '@/lib/types'
import { fromLocalInput, toLocalInput } from '@/lib/examTime'
import {
  createConfig,
  deleteConfig,
  getActiveId,
  loadConfigs,
  setActiveId,
  subjectCatalog,
  updateConfig,
} from '@/lib/store'
import { setFlash } from '@/lib/flash'

const props = defineProps<{ configId: string }>()
const emit = defineEmits<{ back: []; preview: [] }>()

const emptyDraft = (): ExamConfigDraft => ({ examName: '', message: '', room: '', rows: [] })

const configs = ref<ExamConfigRecord[]>([])
const currentId = ref(props.configId)
const draft = ref<ExamConfigDraft>(emptyDraft())
const saving = ref(false)
const success = ref('')
const failure = ref('')
const notFound = ref(false)
const deleteDialog = ref(false)
const activeId = ref(getActiveId())
const editorRef = ref<InstanceType<typeof ExamConfigEditor> | null>(null)

const isNew = computed(() => !currentId.value)
const record = computed(() => configs.value.find((item) => item.id === currentId.value) ?? null)
const isActive = computed(() => Boolean(currentId.value) && activeId.value === currentId.value)
const subjectNames = computed(() => subjectCatalog(configs.value).map((item) => item.name))

const title = computed(() => {
  if (isNew.value) return '新建考试配置'
  return record.value?.examName?.trim() || '未命名考试'
})

const description = computed(() => {
  if (isNew.value) return '填写考试名称、描述、考场与各堂考试时间，保存后会出现在首页配置列表。'
  if (!record.value) return '该配置可能已被删除，请返回首页重新选择。'
  return (
    record.value.examInfos.length +
    ' 堂考试 · 来源：' +
    originText(record.value.origin) +
    ' · 最近更新 ' +
    updatedText(record.value.updatedAt)
  )
})

function originText(origin: ExamConfigRecord['origin']): string {
  if (origin === 'remote') return '远程导入'
  if (origin === 'json') return 'JSON 导入'
  return '手工新建'
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function updatedText(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return '未知'
  const date = new Date(ts)
  return (
    date.getFullYear() + '/' + pad(date.getMonth() + 1) + '/' + pad(date.getDate()) +
    ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
  )
}

function toDraft(source: ExamConfigRecord): ExamConfigDraft {
  return {
    examName: source.examName,
    message: source.message,
    room: source.room,
    rows: source.examInfos.map((info) => ({
      name: info.name,
      start: toLocalInput(info.start),
      end: toLocalInput(info.end),
    })),
  }
}

function toData(source: ExamConfigDraft): ExamConfigData {
  return {
    examName: source.examName,
    message: source.message,
    room: source.room,
    examInfos: source.rows.map((row) => ({
      name: row.name,
      start: fromLocalInput(row.start),
      end: fromLocalInput(row.end),
      alertTime: 15,
    })),
  }
}

function refreshConfigs(): void {
  configs.value = loadConfigs()
  activeId.value = getActiveId()
  notFound.value = Boolean(currentId.value) && !configs.value.some((item) => item.id === currentId.value)
}

/** 加载某个配置；id 为空表示新建 */
function load(id: string): void {
  currentId.value = id
  refreshConfigs()
  const found = configs.value.find((item) => item.id === id) ?? null
  // 先退出编辑态（会回传旧草稿），再灌入新草稿，避免旧值覆盖新配置
  editorRef.value?.setEditMode(false)
  if (found) {
    draft.value = toDraft(found)
  } else {
    draft.value = emptyDraft()
    editorRef.value?.setEditMode(true)
  }
}

watch(
  () => props.configId,
  (next) => {
    if (next !== currentId.value) load(next)
  },
)

function saveConfig(nextDraft: ExamConfigDraft): void {
  if (saving.value) return
  saving.value = true
  failure.value = ''
  try {
    const data = toData(nextDraft)
    if (currentId.value) {
      const updated = updateConfig(currentId.value, data)
      if (!updated) throw new Error('配置不存在或已被删除')
      draft.value = toDraft(updated)
      success.value = '配置已保存'
    } else {
      const created = createConfig(data, 'manual')
      setActiveId(created.id)
      // 先改本地 id 再把 URL 从 /new 改成具体配置页，避免父级刷新时把页面重置为新建态
      currentId.value = created.id
      window.history.replaceState(null, '', '#/config/' + encodeURIComponent(created.id))
      draft.value = toDraft(created)
      success.value = '配置已创建'
    }
    refreshConfigs()
  } catch (error) {
    failure.value = error instanceof Error ? error.message : '保存失败'
  } finally {
    saving.value = false
  }
}

function preview(): void {
  failure.value = ''
  try {
    const data = toData(draft.value)
    if (currentId.value) {
      const updated = updateConfig(currentId.value, data)
      if (!updated) throw new Error('配置不存在或已被删除')
    } else {
      const created = createConfig(data, 'manual')
      setActiveId(created.id)
      currentId.value = created.id
      window.history.replaceState(null, '', '#/config/' + encodeURIComponent(created.id))
    }
    refreshConfigs()
    emit('preview')
  } catch (error) {
    failure.value = error instanceof Error ? error.message : '无法进入全屏预览'
  }
}

function confirmDelete(): void {
  deleteDialog.value = true
}

function doDelete(): void {
  if (!currentId.value) return
  deleteConfig(currentId.value)
  deleteDialog.value = false
  setFlash('配置已删除')
  emit('back')
}

onMounted(() => load(props.configId))
</script>

<style scoped>
.config-panel {
  min-width: 0;
  padding: clamp(14px, 3vw, 22px);
  border: 1px solid var(--border-strong);
  border-radius: var(--r-lg);
  background: var(--bg-card);
}
</style>
