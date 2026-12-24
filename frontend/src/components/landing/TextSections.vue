<template>
  <PublicSection v-for="(section, i) in sections" :key="section.title" :title="section.title" :tinted="i % 2 === (tintFirst ? 0 : 1)">
    <div class="space-y-4 text-lg leading-[1.7] text-muted">
      <p v-for="paragraph in [].concat(section.body || [])" :key="paragraph">{{ paragraph }}</p>
      <ul v-if="section.list" class="divide-y divide-border border-y border-border">
        <li v-for="item in section.list" :key="item" class="py-4 text-foreground">{{ item }}</li>
      </ul>
    </div>
  </PublicSection>
</template>

<script setup>
import PublicSection from '@/components/public/PublicSection.vue';

// Los textos de una página de src/data/landings.js, con el fondo alterno.
defineProps({
  sections: { type: Array, default: () => [] }, // [{ title, body: párrafo o [párrafo, …] | list: [punto, …] }, …]
  tintFirst: { type: Boolean, default: false },
});
</script>
