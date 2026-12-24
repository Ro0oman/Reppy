<template>
  <div>
    <!-- En el móvil, Reppy frente a una app cada vez; en pantallas grandes, todas. -->
    <div v-if="columns.length > 2" class="lp-strip -mx-5 mb-4 flex gap-2 overflow-x-auto px-5 md:hidden" role="group" :aria-label="i18n.t('compare_with')">
      <button v-for="(name, i) in rivals" :key="name" type="button" class="h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors"
        :class="rival === i + 1 ? 'border-primary-500 bg-primary-500/10 text-foreground' : 'border-border text-muted'" :aria-pressed="rival === i + 1" @click="rival = i + 1">{{ name }}</button>
    </div>

    <div class="overflow-hidden rounded-2xl border border-border bg-surface">
      <table class="block w-full text-left text-sm md:table">
        <thead class="block md:table-header-group">
          <tr class="grid grid-cols-2 border-b border-border md:table-row">
            <td class="hidden w-[18%] p-4 md:table-cell"></td>
            <th v-for="(name, i) in columns" :key="name" scope="col" class="p-4 text-base font-semibold md:text-sm" :class="cellClass(i)">{{ name }}</th>
          </tr>
        </thead>
        <tbody class="block md:table-row-group">
          <tr v-for="[label, cells] in rows" :key="label" class="grid grid-cols-2 border-b border-border last:border-0 md:table-row">
            <th scope="row" class="col-span-2 px-4 pt-3 font-normal text-muted md:p-4 md:align-top">{{ label }}</th>
            <td v-for="(cell, i) in cells" :key="i" class="px-4 pb-3 pt-1 leading-snug md:p-4 md:align-top" :class="cellClass(i)">
              <span v-if="cell === true" class="inline-flex items-center gap-1.5"><Check class="text-primary-500" :size="16" />{{ i18n.t('yes') }}</span>
              <span v-else-if="cell === false" class="inline-flex items-center gap-1.5 text-muted"><Minus :size="16" />{{ i18n.t('no') }}</span>
              <span v-else-if="cell === null" class="text-muted">{{ i18n.t('compare_unknown') }}</span>
              <template v-else>{{ cell }}</template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="note" class="mt-3 text-sm leading-[1.6] text-muted">{{ note }}</p>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Check, Minus } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';

// Reppy (primera columna) frente a otras. Cada celda es un texto, sí, no o null: «no consta».
const props = defineProps({
  columns: { type: Array, required: true },
  rows: { type: Array, required: true }, // [[etiqueta, [celda, …]], …]
  note: { type: String, default: '' },
});

const i18n = useI18nStore();
const rivals = computed(() => props.columns.slice(1));
const rival = ref(1);
const cellClass = (i) => [i === 0 ? 'md:bg-primary-500/5' : '', i === 0 || i === rival.value ? '' : 'max-md:hidden'];
</script>
