<template>
  <PublicPage :page="page">
    <section class="mx-auto w-full max-w-6xl px-5 pb-16 md:px-8 md:pb-24"><CompareTable :key="id" :columns="text.columns" :rows="text.rows" :note="text.note" /></section>

    <section class="w-full border-y border-border bg-surface/40">
      <div class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 px-5 py-16 md:grid-cols-2 md:gap-x-16 md:gap-y-14 md:px-8 md:py-24">
        <div v-for="part in text.sections" :key="part.title">
          <h2 class="text-2xl font-semibold leading-snug tracking-[-0.01em]">{{ part.title }}</h2>
          <p class="mt-3 text-base leading-[1.7] text-muted">{{ part.body }}</p>
        </div>
      </div>
    </section>

    <PublicSection :title="i18n.t('pub_shots_title')" stacked><AppShots /></PublicSection>
  </PublicPage>
</template>

<script setup>
import { computed } from 'vue';
import AppShots from '@/components/public/AppShots.vue';
import CompareTable from '@/components/public/CompareTable.vue';
import PublicPage from '@/components/public/PublicPage.vue';
import PublicSection from '@/components/public/PublicSection.vue';
import { LANDINGS } from '@/data/landings';
import { useI18nStore } from '@/stores/i18n';

// Reppy frente a otras apps. `id`: la dirección en inglés de la comparativa (src/data/comparisons.js).
const props = defineProps({ id: { type: String, required: true } });

const i18n = useI18nStore();
const page = computed(() => LANDINGS[props.id]);
const text = computed(() => page.value[i18n.locale] ?? page.value.en);
</script>
