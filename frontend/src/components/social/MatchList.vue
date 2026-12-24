<template>
  <section v-if="items.length">
    <h2 class="os-section">{{ title }}</h2>
    <ul class="mt-2" :class="cards ? 'space-y-3' : 'os-card os-rows'"><slot v-for="item in items" :key="item.id" :item="item" /></ul>
  </section>
</template>

<script setup>
// Un grupo de duelos o de retos (recibidos, en curso, enviados, terminados); vacío no pinta nada.
defineProps({
  title: { type: String, required: true },
  items: { type: Array, required: true },
  cards: { type: Boolean, default: false }, // cada uno en su tarjeta, y no en filas
});
</script>
