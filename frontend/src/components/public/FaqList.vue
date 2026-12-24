<template>
  <div class="divide-y divide-border border-y border-border">
    <details v-for="[question, answer] in items" :key="question" class="group">
      <summary class="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-base font-medium text-foreground [&::-webkit-details-marker]:hidden">
        {{ question }}
        <ChevronDown class="shrink-0 text-muted transition-transform group-open:rotate-180" :size="18" :stroke-width="1.5" />
      </summary>
      <p class="pb-5 text-base leading-[1.7] text-muted">{{ answer }}</p>
    </details>
  </div>
</template>

<script setup>
import { ChevronDown } from 'lucide-vue-next';

// Preguntas frecuentes. scripts/fix-ssg-seo.js pone las mismas en los datos estructurados.
defineProps({ items: { type: Array, required: true } }); // [[pregunta, respuesta], …]
</script>
