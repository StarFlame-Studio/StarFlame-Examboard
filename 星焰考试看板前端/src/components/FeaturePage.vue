<template>
  <main class="feature-page" aria-labelledby="feature-page-title">
    <div class="feature-inner">
      <v-btn class="feature-back" prepend-icon="mdi-arrow-left" variant="text" @click="$emit('back')">返回首页</v-btn>
      <header class="feature-heading">
        <div class="feature-heading-main">
          <span class="feature-icon" aria-hidden="true"><v-icon :icon="icon" size="24" /></span>
          <div class="feature-copy">
            <h1 id="feature-page-title">{{ title }}</h1>
            <p>{{ description }}</p>
          </div>
        </div>
        <div v-if="$slots.actions" class="feature-actions"><slot name="actions" /></div>
      </header>
      <div class="feature-body"><slot /></div>
    </div>
  </main>
</template>

<script setup lang="ts">
defineProps<{ title: string; description: string; icon: string }>()
defineEmits<{ back: [] }>()
</script>

<style scoped>
.feature-page {
  flex: 1 1 auto;
  min-height: 0;
  /* 首页/设置页自身作为滚动容器：限高到一屏，超出内容在页内滚动。
     overflow-y:auto 但不限高时，元素会被内容撑高，
     overscroll-behavior:contain 又会阻止滚动传给文档，导致滚不动。 */
  max-height: 100vh;
  max-height: 100dvh;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--bg-page-accent), var(--bg-page);
  color: var(--text-1);
}

.feature-inner {
  max-width: 1120px;
  margin-inline: auto;
  padding: clamp(10px, 3vw, 28px) clamp(14px, 4vw, 30px) calc(68px + env(safe-area-inset-bottom));
}

.feature-back { min-height: 44px; margin-bottom: 8px; }

.feature-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px 24px;
  padding: clamp(16px, 4vw, 28px);
  border: 1px solid var(--border-strong);
  border-radius: var(--r-xl);
  background: radial-gradient(ellipse at 100% 0%, var(--brand-soft), transparent 75%), var(--bg-card);
}

.feature-heading-main { display: flex; align-items: center; gap: 14px; min-width: 0; }
.feature-icon {
  flex: 0 0 44px;
  display: grid;
  place-items: center;
  height: 44px;
  border-radius: var(--r-sm);
  color: white;
  background: var(--grad-brand-btn);
}

.feature-copy h1 { font-size: clamp(1.45rem, 5vw, 2.1rem); line-height: 1.2; }
.feature-copy p { margin-top: 5px; color: var(--text-2); font-size: 0.88rem; line-height: 1.5; }
.feature-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.feature-actions :slotted(.v-btn) { min-height: 44px; }
.feature-body { display: grid; gap: 16px; margin-top: clamp(14px, 3vw, 22px); }

@media (max-width: 520px) {
  .feature-heading-main { align-items: flex-start; gap: 10px; }
  .feature-icon { flex-basis: 38px; height: 38px; border-radius: var(--r-xs); }
  .feature-actions :slotted(.v-btn) { padding-inline: 10px; }
}
</style>
