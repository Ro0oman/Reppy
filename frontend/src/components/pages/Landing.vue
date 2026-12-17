<template>
  <!-- Landing pública (rediseño dic 2026, estilo grafito): capturas reales de la app,
       sin cifras inventadas. El SEO de / vive en scripts/fix-ssg-seo.js. -->
  <div class="lp w-full bg-background text-foreground">

    <!-- Hero -->
    <section class="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-5 py-12 md:px-8 lg:min-h-[calc(100svh-80px)] lg:grid-cols-[1.05fr_1fr] lg:py-16">
      <div class="lp-rise space-y-6">
        <p class="text-sm font-medium text-primary-500">{{ i18n.t('lp_eyebrow') }}</p>
        <h1 class="text-[40px] font-semibold leading-[1.06] tracking-[-0.02em] md:text-[60px] md:tracking-[-0.03em]">
          {{ i18n.t('lp_h1') }}
        </h1>
        <p class="max-w-xl text-lg leading-[1.6] text-muted md:text-xl">{{ i18n.t('landing_hero_subtitle') }}</p>

        <div class="flex flex-wrap items-center gap-x-6 gap-y-4 pt-2">
          <button type="button" @click="$emit('start')"
            class="lp-btn h-12 rounded-xl bg-primary-500 px-6 text-base font-semibold text-white">
            {{ authStore.isAuthenticated ? i18n.t('lp_cta_continue') : i18n.t('lp_cta_start') }}
          </button>
          <a href="https://github.com/Ro0oman/Reppy" target="_blank" rel="noopener"
            class="inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-foreground">
            <Github class="h-4 w-4" :stroke-width="1.5" />{{ i18n.t('lp_cta_github') }}
          </a>
        </div>

        <ul class="flex flex-wrap gap-x-5 gap-y-2 pt-2 text-sm text-muted">
          <li v-for="f in facts" :key="f" class="inline-flex items-center gap-2">
            <Check class="h-4 w-4 text-primary-500" :stroke-width="2" />{{ f }}
          </li>
        </ul>
      </div>

      <!-- Dos pantallas reales: registro rápido delante, inventario detrás -->
      <div class="lp-rise lp-rise-2 relative mx-auto h-[540px] w-full max-w-[440px] md:h-[640px]">
        <div class="lp-phone absolute right-0 top-10 hidden w-[230px] opacity-80 sm:block md:w-[260px]">
          <img src="/img/screenshots/reppy-inventario-armas-armaduras.webp" :alt="i18n.t('lp_alt_gear')"
            width="390" height="844" class="lp-phone__img" loading="eager" />
        </div>
        <div class="lp-phone absolute left-1/2 top-0 w-[250px] -translate-x-1/2 sm:left-0 sm:translate-x-0 md:w-[290px]">
          <img src="/img/screenshots/reppy-registro-repeticiones.webp" :alt="i18n.t('lp_alt_log')"
            width="390" height="844" class="lp-phone__img" loading="eager" fetchpriority="high" />
        </div>
      </div>
    </section>

    <!-- El diario de entrenamiento -->
    <section class="mx-auto w-full max-w-6xl px-5 py-20 md:px-8 md:py-28" id="funcionalidades">
      <header class="max-w-2xl space-y-3">
        <h2 class="text-3xl font-semibold leading-tight tracking-[-0.02em] md:text-[40px]">{{ i18n.t('lp_inside_title') }}</h2>
        <p class="text-lg text-muted">{{ i18n.t('lp_inside_sub') }}</p>
      </header>

      <div class="mt-16 space-y-20 md:space-y-28">
        <div v-for="(row, i) in insideRows" :key="row.title"
          class="grid grid-cols-1 items-center gap-10 md:grid-cols-2 md:gap-16">
          <div :class="['space-y-3', i % 2 === 1 ? 'md:order-2' : '']">
            <h3 class="text-2xl font-semibold tracking-[-0.01em]">{{ row.title }}</h3>
            <p class="max-w-md text-base leading-[1.7] text-muted">{{ row.desc }}</p>
          </div>
          <div :class="['flex justify-center', i % 2 === 1 ? 'md:order-1' : '']">
            <div v-if="row.phone" class="lp-phone w-[250px] md:w-[280px]">
              <img :src="row.src" :alt="row.alt" width="390" height="844" class="lp-phone__img" loading="lazy" />
            </div>
            <div v-else class="lp-shot w-full max-w-[420px]">
              <img :src="row.src" :alt="row.alt" :width="row.w" :height="row.h" class="w-full rounded-[10px]" loading="lazy" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Guía (contenido largo para SEO) -->
    <section class="mx-auto w-full max-w-3xl px-5 py-20 md:px-8 md:py-28" id="guia-calistenia">
      <header class="space-y-3">
        <h2 class="text-3xl font-semibold leading-tight tracking-[-0.02em] md:text-[40px]">{{ i18n.t('landing_guia_title') }}</h2>
        <p class="text-lg text-muted">{{ i18n.t('landing_guia_subtitle') }}</p>
      </header>
      <div class="mt-12 space-y-10 text-base leading-[1.75] text-muted">
        <div v-for="part in guide" :key="part" class="space-y-4">
          <h3 class="text-xl font-semibold text-foreground">{{ i18n.t(`landing_art_${part}_title`) }}</h3>
          <p>{{ i18n.t(`landing_art_${part}_p1`) }}</p>
          <p :class="part === 'concl' ? 'text-foreground' : ''">{{ i18n.t(`landing_art_${part}_p2`) }}</p>
        </div>
      </div>
    </section>

    <!-- Comunidad -->
    <section class="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-24">
      <h2 class="text-3xl font-semibold tracking-[-0.02em] md:text-[40px]">{{ i18n.t('lp_community_title') }}</h2>
      <div class="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
        <article v-for="f in community" :key="f.key" class="rounded-2xl border border-border bg-surface p-6">
          <component :is="f.icon" class="h-[18px] w-[18px] text-muted" :stroke-width="1.5" />
          <h3 class="mt-4 text-lg font-semibold">{{ i18n.t(`landing_feat_${f.key}_title`) }}</h3>
          <p class="mt-2 text-sm leading-[1.65] text-muted">{{ i18n.t(`landing_feat_${f.key}_desc`) }}</p>
        </article>
      </div>
    </section>

    <!-- Sistema RPG: atributos y equipo -->
    <section class="mx-auto w-full max-w-6xl px-5 py-20 md:px-8 md:py-28" id="sistema-rpg">
      <div class="grid grid-cols-1 items-center gap-12 md:grid-cols-2 md:gap-16">
        <div class="space-y-8">
          <div class="space-y-3">
            <h2 class="text-3xl font-semibold leading-tight tracking-[-0.02em] md:text-[40px]">{{ i18n.t('lp_rpg_title') }}</h2>
            <p class="text-lg leading-[1.6] text-muted">{{ i18n.t('lp_rpg_desc') }}</p>
          </div>
          <dl class="divide-y divide-border rounded-2xl border border-border bg-surface">
            <div v-for="a in attributes" :key="a" class="flex items-baseline gap-4 px-5 py-3">
              <dt class="w-10 shrink-0 font-mono text-sm font-medium text-primary-500">{{ a.toUpperCase() }}</dt>
              <dd class="text-sm text-muted">{{ i18n.t(`lp_attr_${a}`) }}</dd>
            </div>
          </dl>
        </div>
        <div class="flex justify-center">
          <div class="lp-phone w-[250px] md:w-[280px]">
            <img src="/img/screenshots/reppy-inventario-armas-armaduras.webp" :alt="i18n.t('lp_alt_gear')"
              width="390" height="844" class="lp-phone__img" loading="lazy" />
          </div>
        </div>
      </div>
    </section>

    <!-- Jefes -->
    <section class="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-24" id="boss-fights">
      <header class="max-w-2xl space-y-3">
        <h2 class="text-3xl font-semibold leading-tight tracking-[-0.02em] md:text-[40px]">{{ i18n.t('landing_boss_title') }}</h2>
        <p class="text-lg leading-[1.6] text-muted">{{ i18n.t('landing_boss_desc') }}</p>
      </header>
      <ol class="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
        <li v-for="n in 3" :key="n" class="rounded-2xl border border-border bg-surface p-6">
          <span class="font-mono text-sm text-muted">0{{ n }}</span>
          <h3 class="mt-3 text-lg font-semibold">{{ i18n.t(`landing_boss_step${n}_title`) }}</h3>
          <p class="mt-2 text-sm leading-[1.65] text-muted">{{ i18n.t(`landing_boss_step${n}_desc`) }}</p>
        </li>
      </ol>
    </section>

    <!-- Blog -->
    <section class="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-24" id="noticias">
      <div class="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <header class="max-w-xl space-y-3">
          <h2 class="text-3xl font-semibold tracking-[-0.02em] md:text-[40px]">{{ i18n.t('lp_blog_title') }}</h2>
          <p class="text-lg text-muted">{{ i18n.t('lp_blog_sub') }}</p>
        </header>
        <router-link :to="`/${i18n.locale}/blog`" class="inline-flex items-center gap-1 text-sm font-medium text-primary-500 hover:underline">
          {{ i18n.t('lp_blog_all') }}<ArrowRight class="h-4 w-4" :stroke-width="1.5" />
        </router-link>
      </div>
      <div class="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
        <router-link v-for="p in latestPosts" :key="p.slug" :to="`/${i18n.locale}/blog/${postSlugFor(p, i18n.locale)}`"
          class="group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-primary-500/40">
          <img :src="p.image" :alt="p.locales[i18n.locale]?.title || p.locales.en.title"
            class="aspect-video w-full object-cover" loading="lazy" width="800" height="450" />
          <div class="flex flex-1 flex-col gap-2 p-5">
            <span class="font-mono text-xs text-muted">{{ p.date }}<template v-if="isRead(p.slug)"> · {{ i18n.t('lp_read') }}</template></span>
            <h3 class="text-lg font-semibold leading-snug transition-colors group-hover:text-primary-500">
              {{ p.locales[i18n.locale]?.title || p.locales.en.title }}
            </h3>
            <p class="line-clamp-2 text-sm leading-[1.6] text-muted">{{ p.locales[i18n.locale]?.excerpt || p.locales.en.excerpt }}</p>
          </div>
        </router-link>
      </div>
    </section>

    <!-- Cómo empezar -->
    <section class="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-24" id="como-funciona">
      <header class="space-y-3">
        <h2 class="text-3xl font-semibold tracking-[-0.02em] md:text-[40px]">{{ i18n.t('landing_how_title') }}</h2>
        <p class="text-lg text-muted">{{ i18n.t('landing_how_subtitle') }}</p>
      </header>
      <ol class="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
        <li v-for="n in 3" :key="n" class="rounded-2xl border border-border bg-surface p-6">
          <span class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary-500 font-mono text-sm font-medium text-white">{{ n }}</span>
          <h3 class="mt-4 text-lg font-semibold">{{ i18n.t(`landing_how_step${n}_title`) }}</h3>
          <p class="mt-2 text-sm leading-[1.65] text-muted">{{ i18n.t(`landing_how_step${n}_desc`) }}</p>
        </li>
      </ol>
    </section>

    <!-- FAQ (coincide con el FAQPage JSON-LD que se inyecta abajo) -->
    <section class="mx-auto w-full max-w-3xl px-5 py-16 md:px-8 md:py-24" id="preguntas-frecuentes">
      <h2 class="text-3xl font-semibold tracking-[-0.02em] md:text-[40px]">{{ i18n.t('landing_faq_title') }}</h2>
      <div class="mt-8 divide-y divide-border border-y border-border">
        <details v-for="faq in faqs" :key="faq.q" class="group">
          <summary class="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-base font-medium">
            {{ faq.q }}
            <ChevronDown class="h-[18px] w-[18px] shrink-0 text-muted transition-transform group-open:rotate-180" :stroke-width="1.5" />
          </summary>
          <p class="pb-5 text-sm leading-[1.7] text-muted">{{ faq.a }}</p>
        </details>
      </div>
    </section>

    <!-- Ranking en directo -->
    <section class="mx-auto w-full max-w-4xl px-5 py-16 md:px-8 md:py-24" id="ranking">
      <header class="space-y-3">
        <h2 class="text-3xl font-semibold tracking-[-0.02em] md:text-[40px]">{{ i18n.t('landing_lb_title_main') }}</h2>
        <p class="text-lg text-muted">{{ i18n.t('landing_lb_subtitle_main') }}</p>
      </header>
      <div ref="leaderboardTrigger" class="mt-8 min-h-[400px] overflow-hidden rounded-2xl border border-border bg-surface">
        <Leaderboard v-if="shouldLoadLeaderboard" />
        <div v-else class="flex items-center justify-center py-24 text-sm text-muted">{{ i18n.t('landing_lb_preparing') }}</div>
      </div>
    </section>

    <!-- Cierre -->
    <section class="mx-auto w-full max-w-6xl px-5 py-20 md:px-8 md:py-28">
      <div class="rounded-2xl border border-border bg-surface px-6 py-14 text-center md:py-20">
        <h2 class="text-3xl font-semibold tracking-[-0.02em] md:text-[40px]">{{ i18n.t('landing_final_cta_title') }}</h2>
        <p class="mx-auto mt-3 max-w-lg text-lg text-muted">{{ i18n.t('landing_final_cta_desc') }}</p>
        <button type="button" @click="$emit('start')"
          class="lp-btn mt-8 h-12 rounded-xl bg-primary-500 px-6 text-base font-semibold text-white">
          {{ authStore.isAuthenticated ? i18n.t('lp_cta_continue') : i18n.t('btn_create_account_free') }}
        </button>
      </div>
    </section>

    <!-- Pie con enlaces internos -->
    <footer class="w-full border-t border-border">
      <div class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 px-5 py-14 text-sm md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
        <div class="space-y-3">
          <p class="text-base font-semibold">Reppy</p>
          <p class="max-w-sm leading-[1.6] text-muted">{{ i18n.t('landing_footer_desc') }}</p>
        </div>
        <nav v-for="col in footerCols" :key="col.title" class="space-y-3">
          <p class="font-medium">{{ col.title }}</p>
          <ul class="space-y-2">
            <li v-for="l in col.links" :key="l.to">
              <router-link :to="l.to" class="text-muted transition-colors hover:text-foreground">{{ l.label }}</router-link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, defineAsyncComponent, computed } from 'vue';
import { Activity, ArrowRight, Check, ChevronDown, Github, Trophy, Users } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { useAuthStore } from '@/stores/auth';
import { blogPosts } from '@/blogIndex';
import { postSlugFor } from '@/blogSlugs';
import { comparisons } from '@/data/comparisons';

const Leaderboard = defineAsyncComponent(() => import('@/components/social/Leaderboard.vue'));

const i18n = useI18nStore();
const authStore = useAuthStore();
const leaderboardTrigger = ref(null);
const shouldLoadLeaderboard = ref(false);

defineEmits(['start', 'viewProfile']);

const lang = computed(() => (i18n.locale === 'en' ? 'en' : 'es'));

const facts = computed(() => [i18n.t('lp_fact_free'), i18n.t('lp_fact_web'), i18n.t('lp_fact_open')]);

const insideRows = computed(() => [
  { title: i18n.t('lp_log_title'), desc: i18n.t('lp_log_desc'), src: '/img/screenshots/reppy-entreno-por-tiempo.webp', alt: i18n.t('lp_alt_time'), w: 780, h: 800 },
  { title: i18n.t('lp_hist_title'), desc: i18n.t('lp_hist_desc'), src: '/img/screenshots/reppy-historial-entrenos.webp', alt: i18n.t('lp_alt_hist'), w: 780, h: 1247 },
  { title: i18n.t('lp_routines_title'), desc: i18n.t('lp_routines_desc'), src: '/img/screenshots/reppy-rutinas-calistenia.webp', alt: i18n.t('lp_alt_routines'), phone: true },
]);

const guide = ['intro', 'pullups', 'psych', 'nutri', 'concl'];

const community = [
  { key: 'heatmap', icon: Activity },
  { key: 'rankings', icon: Trophy },
  { key: 'social', icon: Users },
];

const attributes = ['str', 'dex', 'end', 'vig', 'int', 'fth'];

const isRead = (slug) => !!authStore.user?.read_blogs?.includes(slug);

const latestPosts = computed(() => {
  const today = new Date();
  return blogPosts
    .filter(p => new Date(p.date) <= today)
    .sort((a, b) => {
      if (a.isPillar && !b.isPillar) return -1;
      if (!a.isPillar && b.isPillar) return 1;
      return new Date(b.date) - new Date(a.date);
    })
    .slice(0, 3);
});

const footerCols = computed(() => {
  const l = lang.value;
  const es = l === 'es';
  return [
    {
      title: i18n.t('lp_footer_apps'),
      links: [
        { to: `/${l}/${es ? 'app-calistenia' : 'calisthenics-app'}`, label: es ? 'App de calistenia' : 'Calisthenics app' },
        { to: `/${l}/${es ? 'contador-dominadas' : 'pull-up-counter'}`, label: es ? 'Contador de dominadas' : 'Pull-up counter' },
        { to: `/${l}/${es ? 'contador-flexiones' : 'push-up-counter'}`, label: es ? 'Contador de flexiones' : 'Push-up counter' },
        { to: `/${l}/${es ? 'reto-calistenia-30-dias' : '30-day-calisthenics-challenge'}`, label: es ? 'Reto de 30 días' : '30-day challenge' },
        { to: `/${l}/blog`, label: 'Blog' },
      ],
    },
    {
      title: i18n.t('lp_footer_compare'),
      links: [
        ...Object.values(comparisons).map(c => ({ to: `/${l}/${c.slugs[l]}`, label: c[l].title })),
        { to: `/${l}/${es ? 'reppy-vs-otras-apps-calistenia' : 'reppy-vs-calisthenics-apps'}`, label: es ? 'Reppy frente a Freeletics y Madbarz' : 'Reppy vs Freeletics and Madbarz' },
      ],
    },
  ];
});

const faqs = computed(() => [1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ q: i18n.t(`faq_q${n}`), a: i18n.t(`faq_a${n}`) })));

onMounted(() => {
  const observer = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      shouldLoadLeaderboard.value = true;
      observer.disconnect();
    }
  }, { rootMargin: '200px' });
  if (leaderboardTrigger.value) observer.observe(leaderboardTrigger.value);

  // FAQPage JSON-LD solo de esta página (no en index.html), para que no se
  // filtre a otras rutas y Search Console no lo marque como duplicado.
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.value.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a }
    }))
  };
  document.getElementById('rpg-pullup-jsonld')?.remove();
  document.getElementById('landing-faq-jsonld')?.remove();
  const script = document.createElement('script');
  script.id = 'landing-faq-jsonld';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(faqSchema);
  document.head.appendChild(script);
});

onUnmounted(() => {
  document.getElementById('landing-faq-jsonld')?.remove();
});
</script>

<style scoped>
.lp { font-family: Figtree, Inter, system-ui, sans-serif; }

/* Marco de móvil para las capturas: radio exterior 36 − padding 8 = 28 dentro. */
.lp-phone {
  border-radius: 36px;
  padding: 8px;
  background: #0f0f10;
  border: 1px solid rgb(255 255 255 / 0.1);
  box-shadow: 0 24px 48px rgb(0 0 0 / 0.35);
}
.lp-phone__img { display: block; width: 100%; height: auto; border-radius: 28px; }

/* Recorte de pantalla (no móvil entero): tarjeta 16 − padding 6 = 10 dentro. */
.lp-shot {
  border-radius: 16px;
  padding: 6px;
  background: hsl(var(--surface));
  border: 1px solid hsl(var(--border));
}

.lp-btn { transition: opacity 160ms cubic-bezier(0.22, 1, 0.36, 1), transform 160ms cubic-bezier(0.22, 1, 0.36, 1); }
.lp-btn:hover { opacity: 0.9; }
.lp-btn:active { transform: scale(0.98); }
.lp-btn:focus-visible { outline: 2px solid hsl(var(--primary)); outline-offset: 2px; }

/* Una sola entrada al cargar: el hero sube 8 px y aparece. */
.lp-rise { animation: lp-rise 420ms cubic-bezier(0.22, 1, 0.36, 1) both; }
.lp-rise-2 { animation-delay: 60ms; }
@keyframes lp-rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .lp-rise { animation: none; } }

details summary::-webkit-details-marker { display: none; }
</style>
