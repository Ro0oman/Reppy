<template>
  <component :is="numbered ? 'ol' : 'ul'" class="divide-y divide-border border-y border-border">
    <li v-for="([title, text], i) in items" :key="title" class="py-5" :class="numbered ? 'grid grid-cols-[32px_1fr] gap-3' : ''">
      <span v-if="numbered" class="font-mono text-sm leading-6 text-muted" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
      <div>
        <h3 class="text-lg font-semibold leading-snug">{{ title }}</h3>
        <p class="mt-1.5 text-base leading-[1.7] text-muted">{{ text }}</p>
      </div>
    </li>
  </component>
</template>

<script setup>
defineProps({
  items: { type: Array, required: true }, // [[título, texto], …]
  numbered: { type: Boolean, default: false },
});
</script>
