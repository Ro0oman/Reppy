<template>
  <button type="button" class="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-[var(--os-panel-raised)]" @click="emit('open')">
    <span class="os-tile !h-12 !w-12" aria-hidden="true"><slot name="icon" /></span>
    <span class="min-w-0 flex-1">
      <span class="block text-sm font-medium text-foreground">{{ title }}</span>
      <span class="block text-sm leading-snug text-muted">{{ text }}</span>
    </span>
    <PriceTag :item="item" class="shrink-0 text-sm font-semibold text-foreground" />
  </button>
</template>

<script setup>
import PriceTag from '@/components/items/PriceTag.vue';

// Fila de la tienda: un cofre, una poción o un pack. Al tocarla se abre su ficha.
defineProps({
  item: { type: Object, required: true },
  title: { type: String, required: true },
  text: { type: String, default: '' },
});
const emit = defineEmits(['open']);
</script>
