<template>
  <button type="button" role="switch" :aria-checked="modelValue" :disabled="disabled"
    class="flex w-full items-center justify-between gap-4 rounded-2xl border border-border bg-surface/40 p-4 text-left transition-colors hover:bg-surface/60 disabled:opacity-60"
    @click="$emit('update:modelValue', !modelValue)">
    <span class="min-w-0">
      <span class="block text-sm font-semibold text-foreground">{{ label }}</span>
      <span class="mt-1 block text-xs leading-relaxed text-muted">{{ description }}</span>
    </span>
    <span class="relative h-6 w-11 shrink-0 rounded-full transition-colors" :class="modelValue ? 'bg-primary-500' : 'bg-foreground/20'">
      <span class="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform" :class="{ 'translate-x-5': modelValue }"></span>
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
defineEmits(['update:modelValue']);
</script>
