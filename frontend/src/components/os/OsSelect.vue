<template>
  <span class="os-filter os-select">
    <span class="truncate">{{ current }}</span>
    <ChevronDown class="h-4 w-4 shrink-0 text-muted" />
    <select :value="modelValue" :aria-label="label" @change="emit('update:modelValue', $event.target.value)">
      <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
    </select>
  </span>
</template>

<script setup>
import { computed } from 'vue';
import { ChevronDown } from 'lucide-vue-next';

// Ficha que despliega el selector del sistema. `options`: [{ value, label }]
const props = defineProps({
  modelValue: { type: String, required: true },
  options: { type: Array, required: true },
  label: { type: String, required: true },
});
const emit = defineEmits(['update:modelValue']);
const current = computed(() => props.options.find((option) => option.value === props.modelValue)?.label || '');
</script>

<style scoped>
.os-select { position: relative; max-width: 100%; padding-right: 10px; }
.os-select:focus-within { outline: 2px solid var(--os-blue); outline-offset: 2px; }
/* El selector de verdad, invisible encima: la ficha mide lo que su texto y no lo que la opción más larga */
.os-select select { position: absolute; inset: 0; width: 100%; background: var(--os-panel); color: var(--os-text); cursor: pointer; font-size: 16px; opacity: 0; }
</style>
