<template>
  <div class="lp w-full bg-background text-foreground">
    <section class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-5 pb-16 pt-8 md:px-8 md:pb-24 md:pt-20" :class="$slots.aside ? 'items-center lg:grid-cols-2 lg:gap-16' : ''">
      <header class="lp-rise space-y-4 md:space-y-5">
        <p class="text-sm font-medium text-primary-500">{{ text.eyebrow }}</p>
        <h1 class="max-w-3xl text-[34px] font-semibold leading-[1.1] tracking-[-0.02em] md:text-[56px] md:leading-[1.06]">{{ text.title }}</h1>
        <p class="max-w-xl text-lg leading-[1.6] text-muted">{{ text.intro }}</p>
        <StartButton v-if="!page.count" class="!mt-7" />
        <ul class="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted" :class="page.count ? 'max-lg:hidden' : 'pt-2'">
          <li v-for="fact in ['free', 'web', 'open']" :key="fact" class="inline-flex items-center gap-2"><Check class="text-primary-500" :size="16" />{{ i18n.t(`lp_fact_${fact}`) }}</li>
        </ul>
      </header>
      <div v-if="$slots.aside" class="lp-rise lp-rise-2 min-w-0"><slot name="aside" /></div>
    </section>

    <slot />

    <PublicSection :title="i18n.t('landing_faq_title')"><FaqList :items="text.faqs" /></PublicSection>

    <section class="mx-auto w-full max-w-6xl px-5 pb-16 md:px-8 md:pb-24">
      <div class="rounded-2xl border border-border bg-surface p-6 md:p-12">
        <h2 class="max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.02em] md:text-[40px]">{{ i18n.t('landing_final_cta_title') }}</h2>
        <p class="mt-3 max-w-md text-lg text-muted">{{ i18n.t('landing_final_cta_desc') }}</p>
        <StartButton class="mt-6" />
      </div>
    </section>

    <PublicFooter />
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { Check } from 'lucide-vue-next';
import FaqList from '@/components/public/FaqList.vue';
import PublicFooter from '@/components/public/PublicFooter.vue';
import PublicSection from '@/components/public/PublicSection.vue';
import StartButton from '@/components/public/StartButton.vue';
import { useI18nStore } from '@/stores/i18n';
import './public.css';

// Marco de las páginas a las que se llega desde un buscador (src/data/landings.js): principio,
// preguntas, cierre y pie. `aside`: lo que va junto al título; el resto, en el slot principal.
const props = defineProps({ page: { type: Object, required: true } });

const i18n = useI18nStore();
const text = computed(() => props.page[i18n.locale] ?? props.page.en);
</script>
