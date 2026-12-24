<template>
  <!-- Páginas públicas de producto: contadores, app, reto y comparativas. El contenido está en
       src/data/landings.js y comparisons.js; título, descripción e idiomas, en seoMeta.js. -->
  <div class="lp w-full bg-background text-foreground">
    <section class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-5 pb-16 pt-8 md:px-8 md:pb-24 md:pt-20" :class="c.rows ? '' : 'items-center lg:grid-cols-2 lg:gap-16'">
      <header class="lp-rise space-y-4 md:space-y-5">
        <p class="text-sm font-medium text-primary-500">{{ c.eyebrow }}</p>
        <h1 class="max-w-3xl text-[34px] font-semibold leading-[1.1] tracking-[-0.02em] md:text-[56px] md:leading-[1.06]">{{ c.title }}</h1>
        <p class="max-w-xl text-lg leading-[1.6] text-muted">{{ c.intro }}</p>
        <StartButton v-if="!counter" class="!mt-7" />
        <ul class="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted" :class="counter ? 'max-lg:hidden' : 'pt-2'">
          <li v-for="fact in ['free', 'web', 'open']" :key="fact" class="inline-flex items-center gap-2"><Check class="text-primary-500" :size="16" />{{ i18n.t(`lp_fact_${fact}`) }}</li>
        </ul>
      </header>
      <div v-if="!c.rows" class="lp-rise lp-rise-2 min-w-0">
        <RepCounter v-if="counter" :key="counter" :exercise="counter" class="mx-auto w-full max-w-md" />
        <DataTable v-else-if="planFirst" v-bind="c.table" />
        <div v-else class="lp-phone mx-auto w-[260px]"><AppShot name="log" class="lp-phone__img" fetchpriority="high" /></div>
      </div>
    </section>

    <section v-if="c.rows" class="mx-auto w-full max-w-6xl px-5 pb-16 md:px-8 md:pb-24">
      <CompareTable :key="page" :columns="c.columns" :rows="c.rows" :note="[c.legend, REVIEWED[i18n.locale]].filter(Boolean).join(' ')" />
    </section>

    <PublicSection v-if="c.facts" :title="i18n.t('lpg_facts_title')" :text="c.note" tinted>
      <dl class="divide-y divide-border border-y border-border">
        <div v-for="[label, value] in c.facts" :key="label" class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
          <dt class="text-muted">{{ label }}</dt>
          <dd class="font-medium">{{ value }}</dd>
        </div>
      </dl>
    </PublicSection>

    <TextSections :sections="c.sections" :tint-first="!c.facts" />
    <div v-if="c.table && !planFirst" class="mx-auto w-full max-w-4xl px-5 py-16 md:px-8 md:py-24"><DataTable v-bind="c.table" /></div>
    <TextSections :sections="c.after" tint-first />

    <PublicSection :title="i18n.t('pub_shots_title')" stacked><AppShots :names="entry.shots || ['log', 'history', 'gear']" /></PublicSection>
    <PublicSection :title="i18n.t('landing_faq_title')" tinted><FaqList :items="c.faqs" /></PublicSection>

    <PublicSection v-if="guides.length" :title="i18n.t('lpg_guides_title')" stacked>
      <div class="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-4"><PostCard v-for="post in guides" :key="post.slug" :post="post" layout="auto" /></div>
    </PublicSection>

    <section class="mx-auto w-full max-w-6xl px-5 pb-16 md:px-8 md:pb-24" :class="guides.length ? '' : 'pt-16 md:pt-24'">
      <div class="rounded-2xl border border-border bg-surface p-6 md:p-12">
        <h2 class="max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.02em] md:text-[40px]">{{ i18n.t('landing_final_cta_title') }}</h2>
        <p class="mt-3 max-w-md text-lg text-muted">{{ i18n.t('landing_final_cta_desc') }}</p>
        <StartButton class="mt-6" />
      </div>
      <nav class="mt-8 flex flex-wrap gap-2" :aria-label="i18n.t('lpg_related')">
        <router-link v-for="key in [...entry.related, 'home']" :key="key" :to="pathFor(key, i18n.locale)" class="inline-flex h-10 items-center rounded-full border border-border px-4 text-sm font-medium text-muted transition-colors hover:text-foreground">{{ labelFor(key, i18n.locale) }}</router-link>
      </nav>
    </section>

    <PublicFooter />
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { Check } from 'lucide-vue-next';
import { blogPosts } from '@/blogIndex';
import DataTable from '@/components/landing/DataTable.vue';
import TextSections from '@/components/landing/TextSections.vue';
import AppShot from '@/components/public/AppShot.vue';
import AppShots from '@/components/public/AppShots.vue';
import CompareTable from '@/components/public/CompareTable.vue';
import FaqList from '@/components/public/FaqList.vue';
import PostCard from '@/components/public/PostCard.vue';
import PublicFooter from '@/components/public/PublicFooter.vue';
import PublicSection from '@/components/public/PublicSection.vue';
import RepCounter from '@/components/public/RepCounter.vue';
import StartButton from '@/components/public/StartButton.vue';
import { comparisons, REVIEWED } from '@/data/comparisons';
import { landings } from '@/data/landings';
import { labelFor, pathFor } from '@/data/seoMeta';
import { useI18nStore } from '@/stores/i18n';
import '@/components/public/public.css';

const props = defineProps({ page: { type: String, required: true } });

// Lo que se cuenta en cada contador: las supinas se registran como dominadas.
const COUNTERS = { pullups: 'pullups', chinups: 'pullups', pushups: 'pushups', dips: 'dips', muscleups: 'muscleups' };

const i18n = useI18nStore();
const entry = computed(() => landings[props.page] ?? comparisons[props.page]);
const c = computed(() => entry.value[i18n.locale]);
const counter = computed(() => COUNTERS[props.page]);
// En el reto, el plan es lo primero que se busca: va junto al título.
const planFirst = computed(() => props.page === 'challenge');
const guides = computed(() => (entry.value.posts || []).map((slug) => blogPosts.find((post) => post.slug === slug)).filter(Boolean));
</script>
