<template>
  <div class="issue-list">
    <div class="issue-head">
      <v-icon color="error" size="18">mdi-alert-circle</v-icon>
      <span>校验未通过：共 {{ issues.length }} 处问题，配置未写入</span>
    </div>
    <ul>
      <li v-for="(issue, index) in issues" :key="'i' + index">
        <span class="issue-loc">{{ location(issue) }}</span>
        <span class="issue-field">{{ issue.field }}</span>
        <span class="issue-msg">{{ issue.message }}</span>
        <span v-if="issue.value" class="issue-value">值：{{ issue.value }}</span>
      </li>
    </ul>
    <div v-if="(warnings?.length ?? 0) > 0" class="issue-warn">
      <div class="issue-head issue-head--warn">
        <v-icon color="warning" size="18">mdi-alert</v-icon>
        <span>另有 {{ warnings?.length ?? 0 }} 条提示（不影响导入）</span>
      </div>
      <ul>
        <li v-for="(item, index) in warnings ?? []" :key="'w' + index">
          <span class="issue-loc">{{ location(item) }}</span>
          <span class="issue-field">{{ item.field }}</span>
          <span class="issue-msg">{{ item.message }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Issue } from '@/lib/validate'

withDefaults(defineProps<{ issues: Issue[]; warnings?: Issue[] }>(), { warnings: () => [] })

function location(issue: Issue): string {
  if (!issue.line) return '当前编辑'
  return 'JSON 第 ' + issue.line + ' 行'
}
</script>

<style scoped>
.issue-list {
  border: 1px solid rgba(var(--v-theme-error), 0.42);
  border-radius: var(--r-md);
  background: var(--danger-soft);
  padding: 12px 14px;
}

.issue-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  color: var(--text-1);
  font-size: 0.92rem;
}

.issue-head--warn {
  margin-top: 10px;
  color: var(--text-1);
}

.issue-list ul {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 6px;
  max-height: 240px;
  overflow-y: auto;
}

.issue-list li {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr);
  align-items: baseline;
  gap: 6px 10px;
  font-size: 0.85rem;
  color: var(--text-2);
  padding: 6px 9px;
  border-radius: var(--r-xs);
  background: var(--bg-card);
  border: 1px solid var(--border);
}

.issue-loc {
  font-weight: 700;
  color: var(--danger);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.issue-field {
  font-family: 'SFMono-Regular', 'JetBrains Mono', Consolas, monospace;
  font-size: 0.78rem;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.issue-msg {
  overflow-wrap: anywhere;
}

.issue-value {
  grid-column: 3;
  font-size: 0.78rem;
  color: var(--text-3);
  overflow-wrap: anywhere;
}

.issue-warn {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--border-strong);
}

.issue-warn .issue-loc {
  color: var(--warning);
}

@media (max-width: 620px) {
  .issue-list li {
    grid-template-columns: auto minmax(0, 1fr);
  }
  .issue-msg,
  .issue-value {
    grid-column: 1 / -1;
  }
}
</style>
