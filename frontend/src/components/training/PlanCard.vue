<template>
  <button type="button" role="radio" :aria-checked="selected" class="plan">
    <span class="min-w-0 flex-1">
      <span class="block font-semibold text-foreground">{{ i18n.t(plan.titleKey) }}</span>
      <span v-if="plan.descriptionKey" class="mt-0.5 block text-sm text-muted">{{ i18n.t(plan.descriptionKey) }}</span>
      <span class="mt-2 flex flex-wrap gap-2">
        <span class="os-chip">{{ i18n.tn('plan_days', plan.durationDays) }}</span>
        <span class="os-chip">{{ i18n.t(`routines_level_${plan.difficulty}`) }}</span>
      </span>
    </span>
    <span class="plan__mark" aria-hidden="true"><Check v-if="selected" class="h-4 w-4" /></span>
  </button>
</template>

<script setup>
// Una rutina guiada en la lista donde se elige.
import { Check } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';

defineProps({
  plan: { type: Object, required: true },
  selected: { type: Boolean, default: false },
});
const i18n = useI18nStore();
</script>

<style scoped>
.plan {
  display: flex;
  width: 100%;
  align-items: flex-start;
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--os-line);
  border-radius: var(--os-radius-card);
  background: var(--os-panel);
  text-align: left;
  transition: border-color var(--os-dur-fast) var(--os-ease), background-color var(--os-dur-fast) var(--os-ease);
}
.plan:hover { border-color: var(--os-line-strong); }
.plan[aria-checked='true'] { border-color: var(--os-blue); background: color-mix(in srgb, var(--os-blue) 9%, var(--os-panel)); }
.plan__mark { display: grid; flex: none; place-items: center; width: 24px; height: 24px; border: 1.5px solid var(--os-line-strong); border-radius: 9999px; color: #fff; }
.plan[aria-checked='true'] .plan__mark { border-color: var(--os-blue); background: var(--os-blue); }
</style>
