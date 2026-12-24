<template>
  <div class="flex flex-col items-center px-6 py-12 text-center">
    <span class="os-tile mb-4 !h-12 !w-12 text-muted"><component :is="icon" class="h-6 w-6" /></span>
    <component :is="heading" class="text-base font-semibold text-foreground">{{ title }}</component>
    <p v-if="text" class="mt-1 max-w-sm text-sm text-muted">{{ text }}</p>
    <div v-if="$slots.default" class="mt-5 flex flex-wrap justify-center gap-2"><slot /></div>
  </div>
</template>

<script setup>
import { Inbox } from 'lucide-vue-next';

defineProps({
  icon: { type: [Object, Function], default: () => Inbox },
  title: { type: String, required: true },
  text: { type: String, default: '' },
  heading: { type: String, default: 'p' }, // 'h1' si es lo único que hay en la página
});
</script>
