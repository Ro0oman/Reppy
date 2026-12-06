<template>
  <div class="grid grid-cols-3 gap-2" role="group" :aria-label="label">
    <label v-for="field in fields" :key="field.id" class="block text-center">
      <input type="number" min="0" :max="field.max" inputmode="numeric" :value="field.value"
        class="field" :class="compact ? 'h-11 text-lg' : 'h-16 text-3xl'"
        @focus="$event.target.select()" @change="update(field.id, $event)" />
      <span class="mt-1 block text-xs text-muted">{{ field.name }}</span>
    </label>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useI18nStore } from '@/stores/i18n';

const props = defineProps({
  modelValue: { type: Number, default: 0 }, // segundos
  label: { type: String, default: '' },
  compact: { type: Boolean, default: false },
});
const emit = defineEmits(['update:modelValue']);
const i18n = useI18nStore();

const parts = computed(() => {
  const s = Math.max(0, Math.round(props.modelValue || 0));
  return { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
});
const fields = computed(() => [
  { id: 'h', max: 27, value: parts.value.h, name: i18n.t('time_hours') },
  { id: 'm', max: 59, value: parts.value.m, name: i18n.t('time_minutes') },
  { id: 's', max: 59, value: parts.value.s, name: i18n.t('time_seconds') },
]);

const update = (id, event) => {
  const next = { ...parts.value, [id]: Math.max(0, Math.floor(Number(event.target.value) || 0)) };
  const total = Math.min(100000, next.h * 3600 + next.m * 60 + next.s);
  emit('update:modelValue', total);
};
</script>

<style scoped>
.field {
  width: 100%; border-radius: var(--os-radius); border: 1px solid var(--os-line-strong);
  background: var(--os-panel-raised); text-align: center; font-weight: 600;
  font-variant-numeric: tabular-nums; color: hsl(var(--foreground)); appearance: textfield;
}
.field::-webkit-outer-spin-button, .field::-webkit-inner-spin-button { appearance: none; margin: 0; }
</style>
