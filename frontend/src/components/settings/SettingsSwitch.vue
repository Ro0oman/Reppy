<template>
  <button type="button" role="switch" :aria-checked="modelValue" :disabled="disabled" class="flex w-full items-center justify-between gap-4 py-3 text-left disabled:opacity-60" @click="emit('update:modelValue', !modelValue)">
    <span class="min-w-0">
      <span class="block font-medium text-foreground">{{ label }}</span>
      <span v-if="description" class="mt-0.5 block text-sm text-muted">{{ description }}</span>
    </span>
    <span class="relative h-7 w-12 shrink-0 rounded-full transition-colors" :class="modelValue ? 'bg-[var(--os-blue)]' : 'bg-[var(--os-line-strong)]'">
      <span class="absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform" :class="{ 'translate-x-5': modelValue }"></span>
    </span>
  </button>
</template>

<script setup>
defineProps({
  modelValue: Boolean,
  label: { type: String, required: true },
  description: { type: String, default: '' },
  disabled: Boolean,
});
const emit = defineEmits(['update:modelValue']);
</script>
