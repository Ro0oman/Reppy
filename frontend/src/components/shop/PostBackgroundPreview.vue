<template>
  <div class="relative h-full w-full overflow-hidden rounded-xl border border-white/10 bg-black" aria-hidden="true">
    <div class="absolute inset-0" :class="cssClass">
      <template v-if="cssClass === 'post-bg-matrix'">
        <div v-for="c in columns" :key="'m' + c.left" class="matrix-column" :style="c.style"></div>
      </template>
      <template v-else-if="cssClass === 'post-bg-inferno'">
        <div v-for="e in embers" :key="'e' + e.left" class="ember" :style="e.style"></div>
      </template>
    </div>
  </div>
</template>

<script setup>
// Misma pintura que ActivityCard (clases globales de cosmetics.css), pero con
// posiciones fijas para que la preview no cambie en cada render.
defineProps({ cssClass: { type: String, default: '' } });

const columns = Array.from({ length: 12 }, (_, i) => ({
  left: i * 8,
  style: { left: i * 8 + 3 + '%', animationDelay: -((i * 0.37) % 2).toFixed(2) + 's', animationDuration: (1.4 + (i % 4) * 0.5) + 's' },
}));
const embers = Array.from({ length: 16 }, (_, i) => ({
  left: i,
  style: { left: ((i * 37) % 96) + 2 + '%', animationDelay: -((i * 0.61) % 4).toFixed(2) + 's', animationDuration: (2.4 + (i % 4) * 0.7) + 's' },
}));
</script>
