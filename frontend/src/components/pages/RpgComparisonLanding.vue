<template>
  <div class="public-page min-h-screen w-full bg-background text-foreground">
    <article class="mx-auto w-full max-w-4xl px-5 pb-24 pt-16 md:pt-24">
      <header class="space-y-5">
        <p class="text-sm font-semibold text-primary-500">{{ c.eyebrow }}</p>
        <h1 class="text-4xl font-bold leading-tight tracking-tight md:text-5xl">{{ c.title }}</h1>
        <p class="max-w-2xl text-lg leading-relaxed text-muted">{{ c.intro }}</p>
        <div class="flex flex-wrap items-center gap-4 pt-2">
          <button type="button" @click="start" class="rounded-xl bg-primary-500 px-6 py-3 font-semibold text-white transition-opacity hover:opacity-90">
            {{ authStore.isAuthenticated ? i18n.t('nav_go_dashboard') : (isEs ? 'Probar Reppy gratis' : 'Try Reppy free') }}
          </button>
          <span class="text-sm text-muted">{{ isEs ? 'Sin descarga y sin anuncios' : 'No download, no ads' }}</span>
        </div>
      </header>

      <!-- Tabla -->
      <section class="mt-14 space-y-3">
        <div class="overflow-x-auto rounded-2xl border border-border bg-surface">
          <table class="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr class="border-b border-border">
                <th scope="col" class="w-44 p-4 font-medium text-muted"></th>
                <th v-for="(col, i) in c.columns" :key="col" scope="col"
                  :class="['p-4 font-semibold', i === 0 ? 'text-primary-500' : 'text-foreground']">{{ col }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="[label, cells] in c.rows" :key="label" class="border-b border-border last:border-0">
                <th scope="row" class="p-4 align-top font-medium text-muted">{{ label }}</th>
                <td v-for="(cell, i) in cells" :key="i" :class="['p-4 align-top leading-snug', i === 0 ? 'bg-primary-500/5' : '']">
                  <span v-if="cell === true" class="inline-flex items-center gap-1.5 font-medium text-foreground">
                    <Check class="h-4 w-4 text-primary-500" />{{ isEs ? 'Sí' : 'Yes' }}
                  </span>
                  <span v-else-if="cell === false" class="inline-flex items-center gap-1.5 text-muted">
                    <Minus class="h-4 w-4" />No
                  </span>
                  <span v-else-if="cell === null" class="text-muted">{{ isEs ? 'No consta' : 'Not listed' }}</span>
                  <span v-else class="text-foreground">{{ cell }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="text-xs text-muted">
          {{ [c.legend, REVIEWED[lang]].filter(Boolean).join(' ') }}
        </p>
      </section>

      <!-- Texto -->
      <section class="mt-16 space-y-10">
        <div v-for="s in c.sections" :key="s.title" class="space-y-3">
          <h2 class="text-2xl font-bold tracking-tight">{{ s.title }}</h2>
          <p class="text-base leading-relaxed text-muted">{{ s.body }}</p>
        </div>
      </section>

      <!-- Capturas reales -->
      <section class="mt-16 space-y-5">
        <h2 class="text-2xl font-bold tracking-tight">{{ isEs ? 'Así es Reppy por dentro' : 'What Reppy looks like' }}</h2>
        <div class="grid grid-cols-3 gap-3 md:gap-5">
          <figure v-for="shot in shots" :key="shot.src" class="space-y-2">
            <img :src="shot.src" :alt="shot.alt" width="390" height="844" loading="lazy"
              class="w-full rounded-2xl border border-border" />
            <figcaption class="text-xs text-muted">{{ shot.caption }}</figcaption>
          </figure>
        </div>
      </section>

      <!-- FAQ (la misma que el JSON-LD de fix-ssg-seo.js) -->
      <section class="mt-16 space-y-4">
        <h2 class="text-2xl font-bold tracking-tight">{{ isEs ? 'Preguntas frecuentes' : 'FAQ' }}</h2>
        <details v-for="[q, a] in c.faqs" :key="q" class="group rounded-xl border border-border bg-surface p-5" open>
          <summary class="cursor-pointer list-none font-semibold">{{ q }}</summary>
          <p class="mt-2 leading-relaxed text-muted">{{ a }}</p>
        </details>
      </section>

      <!-- Cierre -->
      <section class="mt-16 rounded-2xl border border-border bg-surface p-8 text-center">
        <h2 class="text-2xl font-bold tracking-tight">{{ isEs ? 'Tu próxima serie puede pegar a un jefe' : 'Your next set could hit a boss' }}</h2>
        <p class="mx-auto mt-2 max-w-md text-muted">{{ isEs ? 'Registra tus repeticiones, sube de nivel y equípate. Gratis, en el navegador.' : 'Log your reps, level up and gear up. Free, in your browser.' }}</p>
        <button type="button" @click="start" class="mt-6 rounded-xl bg-primary-500 px-6 py-3 font-semibold text-white transition-opacity hover:opacity-90">
          {{ authStore.isAuthenticated ? i18n.t('nav_go_dashboard') : (isEs ? 'Empezar gratis' : 'Start free') }}
        </button>
      </section>

      <nav class="mt-12 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <router-link v-for="l in related" :key="l.to" :to="l.to" class="text-primary-500 hover:underline">{{ l.label }}</router-link>
      </nav>
    </article>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { Check, Minus } from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { comparisons, comparisonKeyForPath, REVIEWED } from '@/data/comparisons';

const props = defineProps({ variant: { type: String, default: null } });

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();
const i18n = useI18nStore();

const lang = computed(() => (i18n.locale === 'en' ? 'en' : 'es'));
const isEs = computed(() => lang.value === 'es');
const key = computed(() => props.variant || comparisonKeyForPath(route.path) || 'rpgApps');
const c = computed(() => comparisons[key.value][lang.value]);

const shots = computed(() => [
  { src: '/img/screenshots/reppy-registro-repeticiones.webp', caption: isEs.value ? 'Registro rápido' : 'Quick log', alt: isEs.value ? 'Reppy: registro rápido de repeticiones' : 'Reppy: quick rep logging' },
  { src: '/img/screenshots/reppy-inventario-armas-armaduras.webp', caption: isEs.value ? 'Armas y armaduras' : 'Weapons and armor', alt: isEs.value ? 'Reppy: inventario con armas y armaduras con stats' : 'Reppy: inventory with weapons and armor with stats' },
  { src: '/img/screenshots/reppy-rutinas-calistenia.webp', caption: isEs.value ? 'Rutinas' : 'Routines', alt: isEs.value ? 'Reppy: rutinas de calistenia' : 'Reppy: calisthenics routines' },
]);

const related = computed(() => {
  const l = lang.value;
  const others = Object.entries(comparisons)
    .filter(([k]) => k !== key.value)
    .map(([, other]) => ({ to: `/${l}/${other.slugs[l]}`, label: other[l].title }));
  return [
    ...others,
    { to: `/${l}/${l === 'es' ? 'reppy-vs-otras-apps-calistenia' : 'reppy-vs-calisthenics-apps'}`, label: isEs.value ? 'Reppy frente a Freeletics y Madbarz' : 'Reppy vs Freeletics and Madbarz' },
    { to: `/${l}/${l === 'es' ? 'app-calistenia' : 'calisthenics-app'}`, label: isEs.value ? 'La app de calistenia' : 'The calisthenics app' },
    { to: `/${l}`, label: isEs.value ? 'Inicio' : 'Home' },
  ];
});

const start = () => router.push(`/${lang.value}/${authStore.isAuthenticated ? 'dashboard' : 'login'}`);
</script>

<style scoped>
.public-page { font-family: Figtree, Inter, system-ui, sans-serif; }
</style>
