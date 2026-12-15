<template>
  <div class="config-editor">
    <v-alert v-if="error" border="start" class="mb-4" closable type="error" variant="tonal" @click:close="error = ''">
      <div class="d-flex align-center">
        <v-icon class="mr-2">mdi-alert-circle</v-icon>
        {{ error }}
      </div>
    </v-alert>
    <v-alert v-if="success" border="start" class="mb-4" closable type="success" variant="tonal" @click:close="success = ''">
      <div class="d-flex align-center">
        <v-icon class="mr-2">mdi-check-circle</v-icon>
        {{ success }}
      </div>
    </v-alert>

    <v-alert v-if="isEditMode && showErrors && validationErrors.length > 0" border="start" class="mb-4" type="warning" variant="tonal">
      <div class="font-weight-bold">配置验证失败，请检查以下问题：</div>
      <v-list class="bg-transparent" density="compact">
        <v-list-item v-for="(item, index) in validationErrors" :key="index" class="px-0 py-0">
          <template #prepend>
            <v-icon color="warning" size="small">mdi-circle-small</v-icon>
          </template>
          <v-list-item-title class="text-body-2">{{ item }}</v-list-item-title>
        </v-list-item>
      </v-list>
    </v-alert>

    <div class="d-flex flex-wrap align-center mb-4" style="gap: 8px">
      <v-btn :disabled="!isValidConfig" color="primary" prepend-icon="mdi-link-variant" size="small" variant="elevated" @click="copyConfigJson">
        复制配置 JSON
      </v-btn>
      <v-btn :disabled="!isValidConfig" color="primary" prepend-icon="mdi-download" size="small" variant="elevated" @click="downloadJson">
        JSON 文件
      </v-btn>
      <v-btn :disabled="!isValidConfig" color="primary" prepend-icon="mdi-monitor-eye" size="small" variant="elevated" @click="preview">
        全屏预览
      </v-btn>
      <v-spacer />
      <v-btn-toggle v-model="isEditMode" color="primary" divided variant="outlined">
        <v-btn :value="false" prepend-icon="mdi-eye" size="small">查看</v-btn>
        <v-btn :value="true" prepend-icon="mdi-pencil" size="small">编辑</v-btn>
      </v-btn-toggle>
    </div>

    <!-- 查看模式 -->
    <div v-if="!isEditMode">
      <div class="mb-2">
        <div class="text-h4 font-weight-bold" style="line-height: 1.35">{{ draft.examName || '未命名考试' }}</div>
        <div class="text-body-1 text-medium-emphasis mt-2">{{ draft.message }}</div>
        <v-chip v-if="draft.room" class="mt-3" prepend-icon="mdi-home-city" size="small" variant="tonal">
          考场: {{ draft.room }}
        </v-chip>
      </div>

      <v-row class="mt-2">
        <v-col v-for="(info, index) in sortedRows" :key="index" cols="12" md="6">
          <v-card border class="h-100" variant="flat">
            <v-card-title class="d-flex align-center py-3">
              <v-icon class="mr-2" color="primary" size="small">mdi-book-open-page-variant</v-icon>
              <span class="text-h6 font-weight-bold">{{ info.name || '未命名科目' }}</span>
              <v-spacer />
              <v-chip size="x-small" variant="tonal">{{ statusOf(info.start, info.end) }}</v-chip>
            </v-card-title>
            <v-card-text>
              <div class="mb-2">
                <div class="text-caption text-medium-emphasis">开始时间</div>
                <div class="d-flex align-center">
                  <v-icon class="mr-2" color="success" size="small">mdi-clock-start</v-icon>
                  <span class="text-body-1 font-weight-medium text-success">{{ display(info.start) }}</span>
                </div>
              </div>
              <div>
                <div class="text-caption text-medium-emphasis">结束时间</div>
                <div class="d-flex align-center">
                  <v-icon class="mr-2" color="error" size="small">mdi-clock-end</v-icon>
                  <span class="text-body-1 font-weight-medium text-error">{{ display(info.end) }}</span>
                </div>
              </div>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>

      <v-card class="mt-4" variant="outlined">
        <v-card-title class="d-flex align-center py-2 px-4">
          <v-icon class="mr-2" size="small">mdi-code-json</v-icon>
          <span class="text-body-2">配置预览（与作业板 JSON 结构一致）</span>
          <v-spacer />
          <v-btn prepend-icon="mdi-content-copy" size="small" variant="text" @click="copyConfigJson">复制</v-btn>
          <v-btn :icon="showPreview ? 'mdi-chevron-up' : 'mdi-chevron-down'" size="small" variant="text" @click="showPreview = !showPreview" />
        </v-card-title>
        <v-expand-transition>
          <div v-if="showPreview">
            <v-divider />
            <v-card-text>
              <pre class="json-preview">{{ storageJson }}</pre>
            </v-card-text>
          </div>
        </v-expand-transition>
      </v-card>
    </div>

    <!-- 编辑模式 -->
    <div v-else>
      <v-row dense>
        <v-col cols="12" md="5">
          <v-text-field v-model="draft.examName" label="考试名称" prepend-inner-icon="mdi-calendar-text" variant="outlined" />
        </v-col>
        <v-col cols="12" md="5">
          <v-text-field v-model="draft.message" label="描述" prepend-inner-icon="mdi-information-outline" variant="outlined" />
        </v-col>
        <v-col cols="12" md="2">
          <v-text-field v-model="draft.room" label="考场" prepend-inner-icon="mdi-home-city" variant="outlined" />
        </v-col>
      </v-row>

      <div class="d-flex align-center mb-3">
        <div class="text-subtitle-1 font-weight-bold d-flex align-center">
          <v-icon class="mr-1" size="small">mdi-book-multiple</v-icon>
          考试安排（{{ draft.rows.length }} 堂）
        </div>
        <v-spacer />
        <v-btn color="primary" prepend-icon="mdi-plus" size="small" variant="tonal" @click="addRow">添加科目</v-btn>
      </div>

      <v-card border variant="flat">
        <v-table density="comfortable">
          <thead>
            <tr>
              <th style="width: 180px">科目</th>
              <th>开始时间</th>
              <th>结束时间</th>
              <th style="width: 64px"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, index) in draft.rows" :key="index">
              <td>
                <v-combobox
                  v-model="row.name"
                  density="compact"
                  hide-details
                  :hide-no-data="true"
                  :items="subjectNames"
                  placeholder="可直接输入科目名称"
                  variant="outlined"
                />
              </td>
              <td><v-text-field v-model="row.start" density="compact" hide-details type="datetime-local" variant="outlined" /></td>
              <td><v-text-field v-model="row.end" density="compact" hide-details type="datetime-local" variant="outlined" /></td>
              <td><v-btn color="error" icon="mdi-delete" size="small" variant="text" :aria-label="'删除第 ' + (index + 1) + ' 行'" @click="removeRow(index)" /></td>
            </tr>
            <tr v-if="draft.rows.length === 0">
              <td class="text-center text-medium-emphasis py-6" colspan="4">还没有考试安排，点击「添加科目」开始</td>
            </tr>
          </tbody>
        </v-table>
      </v-card>
    </div>

    <div v-if="isEditMode" class="d-flex justify-space-between align-center mt-4">
      <v-btn v-if="examId" color="error" prepend-icon="mdi-delete" variant="outlined" @click="$emit('delete')">删除配置</v-btn>
      <span v-else />
      <v-btn :loading="saving" color="success" prepend-icon="mdi-content-save" variant="elevated" @click="save">
        保存配置
      </v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { ExamConfigDraft } from '@/lib/types'
import { formatExamTime, parseExamTime } from '@/lib/examTime'
import { examNow } from '@/lib/serverTime'

const props = withDefaults(
  defineProps<{
    modelValue: ExamConfigDraft
    subjects: string[]
    saving?: boolean
    examId?: string
    /** 首次渲染是否直接进入编辑态（新建配置时用） */
    initialEdit?: boolean
  }>(),
  { saving: false, examId: '', initialEdit: false },
)

const emit = defineEmits<{
  'update:modelValue': [value: ExamConfigDraft]
  save: [value: ExamConfigDraft]
  delete: []
  preview: []
}>()

const error = ref('')
const success = ref('')
const isEditMode = ref(props.initialEdit)
/** 首次进入编辑态时不提前报错，点击「保存配置」后才展示校验结果 */
const showErrors = ref(false)
const showPreview = ref(false)

const draft = reactive<ExamConfigDraft>({
  examName: props.modelValue.examName,
  message: props.modelValue.message,
  room: props.modelValue.room ?? '',
  rows: props.modelValue.rows.map((item) => ({ ...item })),
})

const subjectNames = computed(() => props.subjects)

watch(
  () => props.modelValue,
  (value) => {
    draft.examName = value.examName
    draft.message = value.message
    draft.room = value.room ?? ''
    draft.rows = value.rows.map((item) => ({ ...item }))
  },
  { deep: true },
)

watch(
  () => isEditMode.value,
  (editing) => {
    if (!editing) {
      showErrors.value = false
      emit('update:modelValue', { ...draft, rows: draft.rows.map((item) => ({ ...item })) })
    }
  },
)

const sortedRows = computed(() =>
  [...draft.rows].sort((a, b) => (parseExamTime(a.start)?.ts ?? 0) - (parseExamTime(b.start)?.ts ?? 0)),
)

function display(value: string): string {
  const parsed = parseExamTime(value)
  return parsed ? formatExamTime(parsed.ts) : value || '—'
}

function statusOf(start: string, end: string): string {
  const s = parseExamTime(start)
  const e = parseExamTime(end)
  if (!s || !e) return '待完善'
  // 与看板一致：偏移只影响考试开始/结束判断
  const now = examNow().getTime()
  if (now >= e.ts) return '已结束'
  if (now >= s.ts) return '进行中'
  return '待开始'
}

/** 存储格式（与作业板 .json / 公开接口一致） */
const storageObject = computed(() => ({
  examName: draft.examName,
  message: draft.message,
  room: draft.room,
  examInfos: draft.rows.map((info) => ({
    name: info.name,
    start: display(info.start),
    end: display(info.end),
    alertTime: 15,
  })),
}))

const storageJson = computed(() => JSON.stringify(storageObject.value, null, 2))

const isValidConfig = computed(
  () => Boolean(draft.examName?.trim()) && draft.rows.length > 0 && draft.rows.every((info) => info.name && info.start && info.end),
)

const validationErrors = computed(() => {
  const errors: string[] = []
  if (!draft.examName.trim()) errors.push('考试名称不能为空')
  if (draft.rows.length === 0) errors.push('至少需要安排一堂考试')
  draft.rows.forEach((info, index) => {
    if (!info.name) errors.push('第 ' + (index + 1) + ' 行未选择科目')
    if (!info.start) errors.push('第 ' + (index + 1) + ' 行缺少开始时间')
    if (!info.end) errors.push('第 ' + (index + 1) + ' 行缺少结束时间')
    if (info.start && info.end && new Date(info.start) >= new Date(info.end)) {
      errors.push('第 ' + (index + 1) + ' 行结束时间必须晚于开始时间')
    }
  })
  return errors
})

function addRow(): void {
  draft.rows.push({ name: subjectNames.value[0] ?? '', start: '', end: '' })
}

function removeRow(index: number): void {
  draft.rows.splice(index, 1)
}

async function copyConfigJson(): Promise<void> {
  try {
    await navigator.clipboard.writeText(storageJson.value)
    success.value = '配置已复制到剪贴板'
  } catch {
    error.value = '复制失败，请手动从「配置预览」中复制'
  }
}

function downloadJson(): void {
  const blob = new Blob([storageJson.value], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = (draft.examName || 'exam-config') + '.json'
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
  success.value = '已下载 JSON 文件'
}

function preview(): void {
  emit('update:modelValue', { ...draft, rows: draft.rows.map((item) => ({ ...item })) })
  emit('preview')
}

function save(): void {
  showErrors.value = true
  if (validationErrors.value.length > 0) return
  emit('save', {
    examName: draft.examName.trim(),
    message: draft.message.trim(),
    room: draft.room.trim(),
    rows: draft.rows.map((row) => ({ name: row.name.trim(), start: row.start, end: row.end })),
  })
}

function setError(message: string): void {
  error.value = message
}

function setSuccess(message: string): void {
  success.value = message
}

/** 切换查看 / 编辑态（由页面在切换配置时调用） */
function setEditMode(editing: boolean): void {
  if (!editing) showErrors.value = false
  isEditMode.value = editing
}

defineExpose({ setError, setSuccess, setEditMode })
</script>

<style scoped>
.json-preview {
  max-height: 320px;
  overflow: auto;
  font-size: 12px;
  line-height: 1.6;
  margin: 0;
  white-space: pre-wrap;
  word-break: break-all;
}

.h-100 {
  height: 100%;
}
</style>
