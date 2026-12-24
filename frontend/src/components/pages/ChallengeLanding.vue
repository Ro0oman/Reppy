<template>
  <PublicPage :page="page">
    <template #aside>
      <div class="overflow-hidden rounded-2xl border border-border bg-surface">
        <table class="w-full text-left text-sm">
          <caption class="border-b border-border p-4 text-left sm:p-5">
            <span class="block text-lg font-semibold">{{ text.plan[0] }}</span>
            <span class="mt-1 block leading-[1.6] text-muted">{{ text.plan[1] }}</span>
          </caption>
          <thead>
            <tr class="text-muted">
              <td class="w-[34%]"></td>
              <th v-for="name in text.exercises" :key="name" scope="col" class="px-1 pt-3 text-center font-normal">{{ name }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="([week, goal], i) in text.weeks" :key="week">
              <th scope="row" class="py-3 pl-4 font-normal sm:pl-5"><span class="block font-semibold">{{ week }}</span><span class="block text-muted">{{ goal }}</span></th>
              <template v-if="CHALLENGE_SETS[i]">
                <td v-for="([sets, reps], n) in CHALLENGE_SETS[i]" :key="n" class="px-1 text-center text-base font-medium tabular-nums">{{ sets }} × {{ reps }}</td>
              </template>
              <td v-else v-for="name in text.exercises" :key="name" class="px-1 text-center font-medium text-primary-500">{{ text.max }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <PublicSection :title="text.why[0]" tinted><StepList :items="text.why[1]" numbered /></PublicSection>
    <PublicSection :title="i18n.t('pub_shots_title')" stacked><AppShots /></PublicSection>
    <PublicSection :title="text.guide[0]" tinted><StepList :items="text.guide[1]" /></PublicSection>
  </PublicPage>
</template>

<script setup>
import { computed } from 'vue';
import AppShots from '@/components/public/AppShots.vue';
import PublicPage from '@/components/public/PublicPage.vue';
import PublicSection from '@/components/public/PublicSection.vue';
import StepList from '@/components/public/StepList.vue';
import { CHALLENGE_SETS, LANDINGS } from '@/data/landings';
import { useI18nStore } from '@/stores/i18n';

// El reto de 30 días: el plan, de un vistazo, y cómo adaptarlo.
const props = defineProps({ id: { type: String, required: true } });

const i18n = useI18nStore();
const page = computed(() => LANDINGS[props.id]);
const text = computed(() => page.value[i18n.locale] ?? page.value.en);
</script>
