<template>
  <section class="space-y-3">
    <h2 v-if="title" class="text-2xl font-bold tracking-tight">{{ title }}</h2>
    <div class="overflow-x-auto rounded-2xl border border-border bg-surface">
      <table class="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr class="border-b border-border">
            <th scope="col" class="w-44 p-4 font-medium text-muted"></th>
            <th v-for="(col, i) in columns" :key="col" scope="col"
              :class="['p-4 font-semibold', highlight && i === 0 ? 'text-primary-500' : 'text-foreground']">{{ col }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="[label, cells] in rows" :key="label" class="border-b border-border last:border-0">
            <th scope="row" class="p-4 align-top font-medium text-muted">{{ label }}</th>
            <td v-for="(cell, i) in cells" :key="i" :class="['p-4 align-top leading-snug', highlight && i === 0 ? 'bg-primary-500/5' : '']">
              <span v-if="cell === true" class="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Check class="h-4 w-4 text-primary-500" />{{ i18n.t('lpg_yes') }}
              </span>
              <span v-else-if="cell === false" class="inline-flex items-center gap-1.5 text-muted">
                <Minus class="h-4 w-4" />No
              </span>
              <span v-else-if="cell === null" class="text-muted">{{ i18n.t('lpg_unlisted') }}</span>
              <span v-else class="text-foreground">{{ cell }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="note" class="text-xs text-muted">{{ note }}</p>
  </section>
</template>

<script setup>
import { Check, Minus } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';

const i18n = useI18nStore();

// Celdas: true = sí, false = no, null = no consta, string = texto.
defineProps({
  title: { type: String, default: '' },
  columns: { type: Array, required: true },
  rows: { type: Array, required: true },
  note: { type: String, default: '' },
  highlight: { type: Boolean, default: false },
});
</script>
