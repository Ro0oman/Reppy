<template>
  <div class="overflow-hidden rounded-2xl border border-border bg-surface">
    <table class="w-full text-left text-sm">
      <caption v-if="title" class="border-b border-border p-4 text-left text-lg font-semibold sm:p-5">{{ title }}</caption>
      <thead>
        <tr class="text-muted">
          <td class="w-[30%]"></td>
          <th v-for="column in columns" :key="column" scope="col" class="px-2 pt-4 font-normal">{{ column }}</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-border">
        <tr v-for="[label, cells] in rows" :key="label">
          <th scope="row" class="py-3 pl-4 pr-2 font-semibold leading-snug sm:pl-5">{{ label }}</th>
          <td v-for="(cell, i) in cells" :key="i" class="px-2 py-3 leading-snug tabular-nums">{{ cell }}</td>
        </tr>
      </tbody>
    </table>
    <p v-if="note" class="border-t border-border p-4 text-sm leading-[1.6] text-muted sm:px-5">{{ note }}</p>
  </div>
</template>

<script setup>
// Una tabla corta que cabe en el móvil. Para comparar apps está public/CompareTable.vue.
defineProps({
  title: { type: String, default: '' },
  columns: { type: Array, required: true },
  rows: { type: Array, required: true }, // [[etiqueta, [celda, …]], …]
  note: { type: String, default: '' },
});
</script>
