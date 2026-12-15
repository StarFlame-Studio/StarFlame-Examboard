<template>
  <v-card>
    <v-card-title class="d-flex align-center py-3 px-4">
      <v-icon class="mr-2">mdi-import</v-icon>
      导入考试配置
      <v-spacer />
      <v-btn aria-label="关闭导入窗口" icon="mdi-close" variant="text" @click="$emit('close')" />
    </v-card-title>

    <v-card-text class="import-body">
      <v-tabs v-model="tab" class="mb-4" color="primary" density="comfortable">
        <v-tab value="paste" prepend-icon="mdi-content-paste">粘贴 JSON</v-tab>
        <v-tab value="url" prepend-icon="mdi-link-variant">远程链接</v-tab>
        <v-tab value="file" prepend-icon="mdi-file-upload-outline">上传文件</v-tab>
      </v-tabs>

      <div v-if="tab === 'paste'">
        <v-textarea
          v-model="text"
          auto-grow
          class="json-input"
          label="考试配置 JSON"
          :placeholder="placeholder"
          prepend-inner-icon="mdi-code-json"
          rows="10"
          variant="outlined"
        />
      </div>

      <div v-else-if="tab === 'url'">
        <v-text-field
          v-model="url"
          :hint="urlHint"
          label="考试配置地址"
          persistent-hint
          placeholder="https://zyapi.yanhuoyiyou.cn/api/public/exams/xxxx"
          prepend-inner-icon="mdi-link-variant"
          variant="outlined"
          @keyup.enter="fetchRemote"
        />
        <div class="d-flex align-center mt-4" style="gap: 8px">
          <v-btn :loading="fetching" color="primary" prepend-icon="mdi-cloud-download" variant="tonal" @click="fetchRemote">拉取并校验</v-btn>
          <span class="text-caption text-medium-emphasis">星焰作业板的公开导出接口可直接填写，例如 /api/public/exams/&lt;id&gt;</span>
        </div>
      </div>

      <div v-else>
        <label class="file-drop">
          <input accept=".json,application/json" class="sr-only" type="file" @change="onFile" />
          <v-icon size="28">mdi-file-upload-outline</v-icon>
          <span>点击选择 .json 文件，格式与星焰作业板导出的 JSON 相同</span>
        </label>
        <div v-if="fileName" class="text-caption text-medium-emphasis mt-2">已读取：{{ fileName }}</div>
      </div>

      <div class="mt-4 d-flex flex-wrap align-center" style="gap: 8px">
        <v-btn color="primary" prepend-icon="mdi-check-decagram" variant="flat" @click="validate">校验</v-btn>
        <span class="text-caption text-medium-emphasis">校验不通过时不会写入任何数据</span>
      </div>

      <issue-list v-if="issues.length || warnings.length" class="mt-4" :issues="issues" :warnings="warnings" />

      <div v-if="parsed.length" class="preview mt-4">
        <div class="preview-head">
          <v-icon color="success" size="18">mdi-check-circle</v-icon>
          <span>校验通过，可导入 {{ parsed.length }} 份配置、{{ totalRows }} 堂考试</span>
        </div>
        <div v-for="(config, index) in parsed" :key="index" class="preview-card">
          <div class="preview-title">{{ config.examName }}</div>
          <div class="preview-meta">
            <span v-if="config.message">{{ config.message }}</span>
            <span v-if="config.room">考场：{{ config.room }}</span>
            <span>{{ config.examInfos.length }} 堂考试</span>
          </div>
          <div class="preview-rows">
            <span v-for="(info, i) in config.examInfos" :key="i" class="preview-row">
              <b>{{ info.name }}</b>
              <span class="num">{{ info.start }} ~ {{ info.end }}</span>
            </span>
          </div>
        </div>
      </div>
    </v-card-text>

    <v-card-actions class="pa-4">
      <v-btn color="grey" prepend-icon="mdi-close" variant="outlined" @click="$emit('close')">取消</v-btn>
      <v-spacer />
      <v-btn :disabled="parsed.length === 0" :loading="importing" color="primary" prepend-icon="mdi-download" variant="flat" @click="doImport">
        导入
      </v-btn>
    </v-card-actions>
  </v-card>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import IssueList from './IssueList.vue'
import type { ExamConfigData } from '@/lib/types'
import { fetchConfigText, parseImportText } from '@/lib/importConfig'
import type { Issue } from '@/lib/validate'

const emit = defineEmits<{
  close: []
  imported: [configs: ExamConfigData[], origin: 'json' | 'remote', note: string]
}>()

const tab = ref<'paste' | 'url' | 'file'>('paste')
const text = ref('')
const url = ref('')
const fileName = ref('')
const fetching = ref(false)
const importing = ref(false)
const issues = ref<Issue[]>([])
const warnings = ref<Issue[]>([])
const parsed = ref<ExamConfigData[]>([])

const placeholder = `{
  "examName": "期末考试",
  "message": "考试信息：带齐准考证、2B铅笔",
  "room": "",
  "examInfos": [
    { "name": "语文", "start": "2025/12/14 09:00", "end": "2025/12/14 11:00", "alertTime": 15 }
  ]
}`

const urlHint = '支持任意公开可访问的 JSON 地址；星焰作业板导出的公开接口直接可用'
const totalRows = computed(() => parsed.value.reduce((sum, item) => sum + item.examInfos.length, 0))

function reset(): void {
  issues.value = []
  warnings.value = []
  parsed.value = []
}

function validate(): void {
  reset()
  const result = parseImportText(text.value)
  issues.value = result.issues
  warnings.value = result.warnings
  parsed.value = result.ok ? result.configs : []
}

async function fetchRemote(): Promise<void> {
  reset()
  fetching.value = true
  try {
    text.value = await fetchConfigText(url.value)
    validate()
    if (parsed.value.length) {
      issues.value = []
    }
  } catch (error) {
    issues.value = [{ line: 0, field: '远程地址', message: error instanceof Error ? error.message : '拉取失败' }]
  } finally {
    fetching.value = false
  }
}

function onFile(event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  reset()
  if (!/\.json$/i.test(file.name)) {
    fileName.value = file.name
    text.value = ''
    issues.value = [{ line: 0, field: '文件类型', message: '只支持 .json 配置文件' }]
    input.value = ''
    return
  }
  fileName.value = file.name
  const reader = new FileReader()
  reader.onload = () => {
    text.value = String(reader.result ?? '')
    tab.value = 'paste'
    validate()
  }
  reader.readAsText(file, 'utf-8')
}

function doImport(): void {
  if (parsed.value.length === 0) return
  importing.value = true
  const origin = tab.value === 'url' ? 'remote' : 'json'
  const note = tab.value === 'url' ? url.value : fileName.value || '粘贴的 JSON'
  emit('imported', parsed.value, origin, note)
  importing.value = false
}
</script>

<style scoped>
.import-body {
  max-height: 68vh;
  overflow-y: auto;
  padding: clamp(12px, 3vw, 22px) !important;
}

.json-input :deep(textarea) {
  font-family: 'SFMono-Regular', 'JetBrains Mono', Consolas, monospace;
  font-size: 12.5px;
  line-height: 1.6;
}

.file-drop {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 30px 16px;
  border: 1px dashed var(--border-strong);
  border-radius: var(--r-md);
  background: var(--bg-card-sub);
  color: var(--text-2);
  font-size: 0.88rem;
  text-align: center;
  cursor: pointer;
}

.file-drop:hover {
  background: var(--bg-hover);
}

.preview {
  border: 1px solid rgba(var(--v-theme-success), 0.4);
  border-radius: var(--r-md);
  background: var(--success-soft);
  padding: 12px 14px;
  display: grid;
  gap: 10px;
}

.preview-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  font-size: 0.92rem;
  color: var(--text-1);
}

.preview-card {
  padding: 10px 12px;
  border-radius: var(--r-sm);
  background: var(--bg-card);
  border: 1px solid var(--border);
}

.preview-title {
  font-weight: 700;
  font-size: 0.95rem;
}

.preview-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 3px;
  color: var(--text-2);
  font-size: 0.82rem;
}

.preview-rows {
  display: grid;
  gap: 4px;
  margin-top: 8px;
}

.preview-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 0.82rem;
  color: var(--text-2);
}
</style>
