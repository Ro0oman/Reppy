<template>
  <!-- Plantilla de las páginas públicas de producto: contadores, app, reto y
       comparativas. El contenido está en src/data/landings.js y comparisons.js;
       el título, la descripción y el hreflang, en src/data/seoMeta.js. -->
  <div class="public-page min-h-screen w-full bg-background text-foreground">
    <article class="mx-auto w-full max-w-4xl px-5 pb-24 pt-16 md:pt-24">
      <header class="space-y-5">
        <p class="text-sm font-semibold text-primary-500">{{ c.eyebrow }}</p>
        <h1 class="text-4xl font-bold leading-tight tracking-tight md:text-5xl">{{ c.title }}</h1>
        <p class="max-w-2xl text-lg leading-relaxed text-muted">{{ c.intro }}</p>
        <div class="flex flex-wrap items-center gap-4 pt-2">
          <button type="button" @click="start" class="rounded-xl bg-primary-500 px-6 py-3 font-semibold text-white transition-opacity hover:opacity-90">
            {{ authStore.isAuthenticated ? i18n.t('nav_go_dashboard') : i18n.t('lpg_try') }}
          </button>
          <span class="text-sm text-muted">{{ i18n.t('lpg_note') }}</span>
        </div>
      </header>

      <!-- Lo que vale una repetición -->
      <section v-if="c.facts" class="mt-14 space-y-3">
        <h2 class="text-2xl font-bold tracking-tight">{{ i18n.t('lpg_facts_title') }}</h2>
        <dl class="grid overflow-hidden rounded-2xl border border-border bg-surface sm:grid-cols-2">
          <div v-for="([label, value], i) in c.facts" :key="label"
            :class="['p-5', i > 0 && 'border-t border-border', i === 1 && 'sm:border-t-0', i % 2 === 1 && 'sm:border-l']">
            <dt class="text-sm text-muted">{{ label }}</dt>
            <dd class="mt-1 font-semibold">{{ value }}</dd>
          </div>
        </dl>
        <p v-if="c.note" class="text-xs text-muted">{{ c.note }}</p>
      </section>

      <!-- Comparativa: la tabla va delante del texto -->
      <DataTable v-if="c.rows" class="mt-14" highlight :columns="c.columns" :rows="c.rows"
        :note="[c.legend, REVIEWED[lang]].filter(Boolean).join(' ')" />

      <TextSections :sections="c.sections" />

      <DataTable v-if="c.table" class="mt-16" :title="c.table.title" :columns="c.table.columns" :rows="c.table.rows" :note="c.table.note" />

      <TextSections v-if="c.after" :sections="c.after" />

      <!-- Capturas reales -->
      <section class="mt-16 space-y-5">
        <h2 class="text-2xl font-bold tracking-tight">{{ i18n.t('lpg_shots_title') }}</h2>
        <div class="grid grid-cols-2 items-start gap-3 md:grid-cols-3 md:gap-5">
          <figure v-for="shot in shots" :key="shot.src" class="space-y-2">
            <img :src="shot.src" :alt="shot.alt" :width="shot.w" :height="shot.h" loading="lazy"
              class="w-full rounded-2xl border border-border" />
            <figcaption class="text-xs text-muted">{{ shot.caption }}</figcaption>
          </figure>
        </div>
      </section>

      <!-- FAQ (la misma que el JSON-LD de fix-ssg-seo.js: sale de los mismos datos) -->
      <section class="mt-16 space-y-4">
        <h2 class="text-2xl font-bold tracking-tight">{{ i18n.t('landing_faq_title') }}</h2>
        <details v-for="[q, a] in c.faqs" :key="q" class="group rounded-xl border border-border bg-surface p-5" open>
          <summary class="cursor-pointer list-none font-semibold">{{ q }}</summary>
          <p class="mt-2 leading-relaxed text-muted">{{ a }}</p>
        </details>
      </section>

      <!-- Guías del blog sobre lo mismo -->
      <section v-if="guides.length" class="mt-16 space-y-4">
        <h2 class="text-2xl font-bold tracking-tight">{{ i18n.t('lpg_guides_title') }}</h2>
        <ul class="divide-y divide-border border-y border-border">
          <li v-for="g in guides" :key="g.to">
            <router-link :to="g.to" class="group block py-4">
              <span class="font-semibold transition-colors group-hover:text-primary-500">{{ g.title }}</span>
              <span class="mt-1 block text-sm leading-relaxed text-muted">{{ g.excerpt }}</span>
            </router-link>
          </li>
        </ul>
      </section>

      <!-- Cierre -->
      <section class="mt-16 rounded-2xl border border-border bg-surface p-8 text-center">
        <h2 class="text-2xl font-bold tracking-tight">{{ i18n.t('landing_final_cta_title') }}</h2>
        <p class="mx-auto mt-2 max-w-md text-muted">{{ i18n.t('landing_final_cta_desc') }}</p>
        <button type="button" @click="start" class="mt-6 rounded-xl bg-primary-500 px-6 py-3 font-semibold text-white transition-opacity hover:opacity-90">
          {{ authStore.isAuthenticated ? i18n.t('nav_go_dashboard') : i18n.t('btn_create_account_free') }}
        </button>
      </section>

      <nav class="mt-12 flex flex-wrap gap-x-6 gap-y-2 text-sm" :aria-label="i18n.t('lpg_related')">
        <router-link v-for="l in related" :key="l.to" :to="l.to" class="text-primary-500 hover:underline">{{ l.label }}</router-link>
      </nav>
    </article>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import DataTable from '@/components/landing/DataTable.vue';
import TextSections from '@/components/landing/TextSections.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { blogPosts } from '@/blogIndex';
import { comparisons, REVIEWED } from '@/data/comparisons';
import { landings } from '@/data/landings';
import { SHOTS } from '@/data/screenshots';
import { blogMeta, labelFor, pathFor } from '@/data/seoMeta';

const props = defineProps({ page: { type: String, required: true } });

const router = useRouter();
const authStore = useAuthStore();
const i18n = useI18nStore();

const ALL = { ...landings, ...comparisons };

const lang = computed(() => (i18n.locale === 'en' ? 'en' : 'es'));
const entry = computed(() => ALL[props.page]);
const c = computed(() => entry.value[lang.value]);

const shots = computed(() => (entry.value.shots || ['log', 'history', 'gear']).map((k) => {
  const { src, w, h, [lang.value]: [caption, alt] } = SHOTS[k];
  return { src, w, h, caption, alt };
}));

const guides = computed(() => (entry.value.posts || [])
  .map((slug) => blogPosts.find((p) => p.slug === slug))
  .filter(Boolean)
  .map((p) => {
    const meta = blogMeta(p, lang.value);
    return { to: meta.path, title: meta.heading, excerpt: meta.description };
  }));

const related = computed(() => [
  ...entry.value.related, 'home',
].map((key) => ({ to: pathFor(key, lang.value), label: labelFor(key, lang.value) })));

const start = () => router.push(`/${lang.value}/${authStore.isAuthenticated ? 'dashboard' : 'login'}`);
</script>

<style scoped>
.public-page { font-family: Figtree, Inter, system-ui, sans-serif; }
</style>
