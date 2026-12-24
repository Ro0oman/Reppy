<template>
  <PublicPage :page="page">
    <template #aside>
      <RepCounter v-if="page.count" :key="page.count" :exercise="page.count" class="mx-auto w-full max-w-md" />
      <div v-else class="lp-phone mx-auto w-[260px]">
        <img src="/img/screenshots/reppy-registro-repeticiones.webp" :alt="i18n.t('lp_alt_log')" width="390" height="844" class="lp-phone__img" fetchpriority="high" />
      </div>
    </template>

    <PublicSection v-if="guide.why" :title="guide.why[0]" tinted>
      <div class="space-y-4 text-lg leading-[1.7] text-muted"><p v-for="paragraph in guide.why[1]" :key="paragraph">{{ paragraph }}</p></div>
    </PublicSection>
    <PublicSection :title="guide.tips[0]" :tinted="!page.count"><StepList :items="guide.tips[1]" numbered /></PublicSection>
    <PublicSection v-if="guide.table" :title="guide.table.title" tinted stacked><CompareTable :columns="guide.table.columns" :rows="guide.table.rows" /></PublicSection>
    <PublicSection :title="i18n.t('pub_shots_title')" :tinted="!!guide.why" stacked><AppShots /></PublicSection>
    <PublicSection v-if="guide.guide" :title="guide.guide[0]" :tinted="!!guide.table"><StepList :items="guide.guide[1]" /></PublicSection>
  </PublicPage>
</template>

<script setup>
import { computed } from 'vue';
import AppShots from '@/components/public/AppShots.vue';
import CompareTable from '@/components/public/CompareTable.vue';
import PublicPage from '@/components/public/PublicPage.vue';
import PublicSection from '@/components/public/PublicSection.vue';
import RepCounter from '@/components/public/RepCounter.vue';
import StepList from '@/components/public/StepList.vue';
import { EXERCISE_GUIDES, LANDINGS } from '@/data/landings';
import { useI18nStore } from '@/stores/i18n';

// Contadores y páginas de «app de…» de cada ejercicio. `id`: su dirección en inglés.
const props = defineProps({ id: { type: String, required: true } });

const i18n = useI18nStore();
const page = computed(() => LANDINGS[props.id]);
// La guía es la de su ejercicio o, si no tiene, la que trae la propia página.
const guide = computed(() => {
  const texts = EXERCISE_GUIDES[page.value.guide] ?? page.value;
  return texts[i18n.locale] ?? texts.en;
});
</script>
