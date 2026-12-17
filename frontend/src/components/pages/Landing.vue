<template>
  <!-- Landing pública (rediseño dic 2026, estilo grafito). Estructura alrededor de lo que solo
       tiene Reppy: el jefe en directo, lo que hace una serie y la ficha del personaje.
       Sin cifras inventadas. El SEO de / vive en scripts/fix-ssg-seo.js. -->
  <div class="lp w-full bg-background text-foreground">

    <!-- Hero: texto + el jefe de la comunidad en directo, con el registro rápido delante -->
    <section class="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-5 py-12 md:px-8 lg:min-h-[calc(100svh-80px)] lg:grid-cols-[1fr_1fr] lg:gap-16 lg:py-16">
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

      <div class="lp-rise lp-rise-2 relative mx-auto w-full max-w-[520px] lg:pl-20">
        <figure class="overflow-hidden rounded-[24px] border border-border bg-surface">
          <div class="relative flex aspect-[4/3] items-center justify-center bg-background p-6 lg:aspect-square">
            <img :src="stage.image" :alt="stage.name" width="512" height="512"
              class="max-h-full w-full object-contain" loading="eager" fetchpriority="high" @error="onStageImgError" />
          </div>
          <figcaption class="space-y-4 border-t border-border p-5 md:p-6">
            <div class="flex items-center justify-between gap-4 text-sm">
              <span class="text-muted">{{ i18n.t('lp_stage_current') }}</span>
              <span class="inline-flex items-center gap-2 font-medium text-foreground">
                <span class="lp-live h-2 w-2 rounded-full"></span>{{ i18n.t('lp_stage_live') }}
              </span>
            </div>
            <div class="flex items-baseline justify-between gap-4">
              <p class="text-xl font-semibold leading-tight md:text-2xl">{{ stage.name }}</p>
              <p class="shrink-0 text-sm text-muted">{{ i18n.t('lp_boss_weak') }} <span class="font-mono text-foreground">{{ stage.weak.toUpperCase() }}</span></p>
            </div>
            <div class="space-y-2">
              <div class="h-2 overflow-hidden rounded-full bg-border" role="progressbar" :aria-label="i18n.t('lp_stage_hp')"
                aria-valuemin="0" aria-valuemax="100" :aria-valuenow="stage.pct ?? undefined">
                <div class="lp-hp h-full rounded-full" :style="{ width: (stage.pct ?? 100) + '%' }"></div>
              </div>
              <div class="flex justify-between font-mono text-xs tabular-nums text-muted">
                <span>{{ i18n.t('lp_stage_hp') }} {{ stage.hp != null ? `${fmt(stage.hp)} / ${fmt(stage.total)}` : '—' }}</span>
                <span v-if="stage.hitters">{{ i18n.t('lp_stage_hitters', { n: stage.hitters }) }}</span>
              </div>
            </div>
          </figcaption>
        </figure>
        <div class="lp-phone absolute -left-2 top-10 hidden w-[176px] lg:block">
          <img src="/img/screenshots/reppy-registro-repeticiones.webp" :alt="i18n.t('lp_alt_log')"
            width="390" height="844" class="lp-phone__img" loading="eager" />
        </div>
      </div>
    </section>

    <!-- Qué hace una serie: simulador con las fórmulas reales (rewards.js y damage.js) -->
    <section class="w-full border-y border-border bg-surface/40" id="funcionalidades">
      <div class="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-5 py-20 md:px-8 md:py-28 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <header class="space-y-3">
          <h2 class="text-3xl font-semibold leading-tight tracking-[-0.02em] md:text-[40px]">{{ i18n.t('lp_sim_title') }}</h2>
          <p class="max-w-md text-lg leading-[1.6] text-muted">{{ i18n.t('lp_sim_sub') }}</p>
        </header>

        <div class="space-y-8 rounded-[24px] border border-border bg-background p-6 md:p-8">
          <fieldset class="space-y-3">
            <legend class="mb-3 text-sm text-muted">{{ i18n.t('lp_sim_exercise') }}</legend>
            <div class="flex flex-wrap gap-2" role="radiogroup">
              <button v-for="ex in exercises" :key="ex.id" type="button" role="radio" :aria-checked="simEx === ex.id"
                @click="simEx = ex.id"
                :class="['h-9 rounded-lg border px-3 text-sm font-medium transition-colors',
                  simEx === ex.id ? 'border-primary-500 bg-primary-500/10 text-foreground' : 'border-border text-muted hover:text-foreground']">
                {{ i18n.t(ex.label) }}
              </button>
            </div>
          </fieldset>

          <div class="space-y-3">
            <div class="flex items-baseline justify-between">
              <label for="lp-reps" class="text-sm text-muted">{{ i18n.t('lp_sim_reps') }}</label>
              <span class="font-mono text-3xl font-medium tabular-nums">{{ simReps }}</span>
            </div>
            <input id="lp-reps" v-model.number="simReps" type="range" min="1" max="30" step="1" class="lp-range w-full" />
          </div>

          <dl class="grid grid-cols-3 divide-x divide-border border-t border-border pt-6">
            <div class="space-y-1 pr-3 sm:pr-5">
              <dt class="text-sm text-muted">{{ i18n.t('lp_sim_hit') }}</dt>
              <dd class="font-mono text-xl font-medium sm:text-2xl tabular-nums text-foreground">{{ fmt(simResult.hit) }}</dd>
              <dd class="text-xs text-muted">{{ i18n.t('lp_sim_per_rep', { m: simResult.mult }) }}</dd>
            </div>
            <div class="space-y-1 px-3 sm:px-5">
              <dt class="text-sm text-muted">{{ i18n.t('lp_sim_coins') }}</dt>
              <dd class="font-mono text-xl font-medium sm:text-2xl tabular-nums">+{{ fmt(simResult.coins) }}</dd>
            </div>
            <div class="space-y-1 pl-3 sm:pl-5">
              <dt class="text-sm text-muted">{{ i18n.t('lp_sim_stat') }}</dt>
              <dd class="font-mono text-xl font-medium sm:text-2xl text-primary-500">{{ simResult.stats.join(' + ') }}</dd>
            </div>
          </dl>
          <p class="text-xs leading-[1.6] text-muted">{{ i18n.t('lp_sim_note') }}</p>
        </div>
      </div>
    </section>

    <!-- Jefes: cómo funciona en tres líneas + bestiario -->
    <section class="mx-auto w-full max-w-6xl px-5 py-20 md:px-8 md:py-28" id="boss-fights">
      <div class="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1fr] lg:gap-16">
        <header class="space-y-3">
          <h2 class="text-3xl font-semibold leading-tight tracking-[-0.02em] md:text-[40px]">{{ i18n.t('landing_boss_title') }}</h2>
          <p class="text-lg leading-[1.6] text-muted">{{ i18n.t('landing_boss_desc') }}</p>
        </header>
        <ol class="divide-y divide-border border-y border-border">
          <li v-for="n in 3" :key="n" class="grid grid-cols-[32px_1fr] gap-3 py-4">
            <span class="font-mono text-sm text-muted">0{{ n }}</span>
            <div>
              <h3 class="text-base font-semibold">{{ i18n.t(`landing_boss_step${n}_title`) }}</h3>
              <p class="mt-1 text-sm leading-[1.6] text-muted">{{ i18n.t(`landing_boss_step${n}_desc`) }}</p>
            </div>
          </li>
        </ol>
      </div>

      <h3 class="mt-16 text-xl font-semibold">{{ i18n.t('lp_bosses_gallery') }}</h3>
      <ul class="lp-strip -mx-5 mt-6 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 md:-mx-8 md:scroll-px-8 md:px-8 lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0">
        <li v-for="b in bosses" :key="b.img" class="w-[170px] shrink-0 snap-start overflow-hidden rounded-2xl border border-border bg-surface lg:w-auto">
          <div class="relative flex aspect-[4/5] items-center justify-center bg-background p-3">
            <img :src="`/images/bosses/${b.img}`" :alt="b.name" width="200" height="250" loading="lazy" decoding="async" class="max-h-full w-full object-contain" />
            <span v-if="b.defeated" class="absolute left-2 top-2 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white/80">{{ i18n.t('lp_boss_defeated') }}</span>
          </div>
          <div class="space-y-1 border-t border-border p-3">
            <p class="text-sm font-semibold leading-snug">{{ b.name }}</p>
            <p class="text-xs text-muted">{{ i18n.t('lp_boss_weak') }} <span class="font-mono text-foreground">{{ b.weak.toUpperCase() }}</span></p>
          </div>
        </li>
        <li class="flex w-[220px] shrink-0 snap-start flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-4 lg:w-auto">
          <div class="space-y-2">
            <p class="text-sm font-semibold leading-snug">{{ i18n.t('lp_boss_next_title') }}</p>
            <p class="text-xs leading-[1.6] text-muted">{{ i18n.t('lp_boss_next_desc') }}</p>
          </div>
          <button type="button" @click="$emit('start')" class="lp-btn h-10 rounded-xl bg-primary-500 px-4 text-sm font-medium text-white">
            {{ authStore.isAuthenticated ? i18n.t('lp_cta_continue') : i18n.t('lp_cta_start') }}
          </button>
        </li>
      </ul>
    </section>

    <!-- Ficha del personaje: atributos con su origen real + equipo -->
    <section class="w-full border-y border-border bg-surface/40" id="sistema-rpg">
      <div class="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-5 py-20 md:px-8 md:py-28 lg:grid-cols-[auto_1fr] lg:gap-20">
        <div class="order-2 flex justify-center lg:order-1">
          <div class="lp-phone w-[240px] md:w-[270px]">
            <img src="/img/screenshots/reppy-inventario-armas-armaduras.webp" :alt="i18n.t('lp_alt_gear')"
              width="390" height="844" class="lp-phone__img" loading="lazy" />
          </div>
        </div>
        <div class="order-1 space-y-8 lg:order-2">
          <header class="space-y-3">
            <h2 class="text-3xl font-semibold leading-tight tracking-[-0.02em] md:text-[40px]">{{ i18n.t('lp_rpg_title') }}</h2>
            <p class="max-w-xl text-lg leading-[1.6] text-muted">{{ i18n.t('lp_rpg_desc') }}</p>
          </header>
          <div class="rounded-[24px] border border-border bg-background p-5 md:p-6">
            <div class="flex items-center justify-between text-sm">
              <span class="text-muted">{{ i18n.t('lp_sheet_label') }}</span>
              <span class="font-mono tabular-nums text-muted">{{ i18n.t('lp_sheet_level') }} 12</span>
            </div>
            <div class="mt-5 grid grid-cols-1 items-center gap-6 md:grid-cols-[200px_1fr]">
              <svg viewBox="0 0 200 200" class="mx-auto w-[180px] md:w-full" role="img" :aria-label="i18n.t('lp_sheet_label')">
                <polygon v-for="r in [0.25, 0.5, 0.75, 1]" :key="r" :points="radarPoints(attributes.map(() => r))"
                  fill="none" stroke="currentColor" class="text-foreground" stroke-opacity="0.1" />
                <line v-for="(a, i) in attributes" :key="a" x1="100" y1="100" :x2="radarXY(i, 1)[0]" :y2="radarXY(i, 1)[1]"
                  stroke="currentColor" class="text-foreground" stroke-opacity="0.08" />
                <polygon :points="radarPoints(attributes.map(a => sample[a] / 50))" class="lp-radar" stroke-width="1.5" />
                <text v-for="(a, i) in attributes" :key="'t' + a" :x="radarXY(i, 1.16)[0]" :y="radarXY(i, 1.16)[1] + 3"
                  text-anchor="middle" class="fill-current font-mono text-[10px] text-muted">{{ a.toUpperCase() }}</text>
              </svg>
              <dl class="divide-y divide-border">
                <div v-for="a in attributes" :key="a" class="grid grid-cols-[40px_1fr_auto] items-baseline gap-x-3 py-2.5">
                  <dt class="font-mono text-sm font-medium text-primary-500">{{ a.toUpperCase() }}</dt>
                  <dd class="min-w-0">
                    <span class="text-sm font-medium">{{ i18n.t(`lp_attr_name_${a}`) }}</span>
                    <span class="block text-xs leading-[1.5] text-muted">{{ i18n.t(`lp_attr_${a}`) }}</span>
                  </dd>
                  <dd class="font-mono text-sm tabular-nums">{{ sample[a] }}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- El diario de entrenamiento: tres pantallas reales en fila -->
    <section class="mx-auto w-full max-w-6xl px-5 py-20 md:px-8 md:py-28" id="diario">
      <header class="max-w-2xl space-y-3">
        <h2 class="text-3xl font-semibold leading-tight tracking-[-0.02em] md:text-[40px]">{{ i18n.t('lp_inside_title') }}</h2>
        <p class="text-lg text-muted">{{ i18n.t('lp_inside_sub') }}</p>
      </header>
      <div class="mt-14 grid grid-cols-1 items-start gap-12 md:grid-cols-3 md:gap-6">
        <figure v-for="(row, i) in insideRows" :key="row.title" :class="['space-y-5', i === 1 ? 'md:mt-16' : '']">
          <div v-if="row.phone" class="lp-phone mx-auto w-[240px] md:w-full md:max-w-[260px]">
            <img :src="row.src" :alt="row.alt" width="390" height="844" class="lp-phone__img" loading="lazy" />
          </div>
          <div v-else class="lp-shot">
            <img :src="row.src" :alt="row.alt" :width="row.w" :height="row.h" class="w-full rounded-[10px]" loading="lazy" />
          </div>
          <figcaption class="space-y-2">
            <h3 class="text-lg font-semibold">{{ row.title }}</h3>
            <p class="text-sm leading-[1.65] text-muted">{{ row.desc }}</p>
          </figcaption>
        </figure>
      </div>
    </section>

    <!-- Comunidad + ranking en directo -->
    <section class="w-full border-y border-border bg-surface/40" id="ranking">
      <div class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-12 px-5 py-20 md:px-8 md:py-28 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div class="space-y-8">
          <header class="space-y-3">
            <h2 class="text-3xl font-semibold tracking-[-0.02em] md:text-[40px]">{{ i18n.t('lp_community_title') }}</h2>
            <p class="text-lg text-muted">{{ i18n.t('landing_lb_subtitle_main') }}</p>
          </header>
          <ul class="divide-y divide-border border-y border-border">
            <li v-for="f in community" :key="f.key" class="grid grid-cols-[28px_1fr] gap-3 py-4">
              <component :is="f.icon" class="mt-0.5 h-[18px] w-[18px] text-muted" :stroke-width="1.5" />
              <div>
                <h3 class="text-base font-semibold">{{ i18n.t(`landing_feat_${f.key}_title`) }}</h3>
                <p class="mt-1 text-sm leading-[1.6] text-muted">{{ i18n.t(`landing_feat_${f.key}_desc`) }}</p>
              </div>
            </li>
          </ul>
        </div>
        <div ref="leaderboardTrigger" class="min-h-[400px] overflow-hidden rounded-[24px] border border-border bg-background">
          <Leaderboard v-if="shouldLoadLeaderboard" />
          <div v-else class="flex items-center justify-center py-24 text-sm text-muted">{{ i18n.t('landing_lb_preparing') }}</div>
        </div>
      </div>
    </section>

    <!-- Guía (contenido largo para SEO) con índice fijo -->
    <section class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 px-5 py-20 md:px-8 md:py-28 lg:grid-cols-[220px_1fr] lg:gap-16" id="guia-calistenia">
      <aside class="hidden lg:block">
        <nav class="sticky top-28 space-y-3 text-sm">
          <p class="text-muted">{{ i18n.t('lp_toc') }}</p>
          <ol class="space-y-2 border-l border-border">
            <li v-for="part in guide" :key="part">
              <a :href="`#guia-${part}`" class="-ml-px block border-l border-transparent pl-4 text-muted transition-colors hover:border-foreground hover:text-foreground">
                {{ i18n.t(`landing_art_${part}_title`) }}
              </a>
            </li>
          </ol>
        </nav>
      </aside>
      <article class="max-w-2xl">
        <header class="space-y-3">
          <h2 class="text-3xl font-semibold leading-tight tracking-[-0.02em] md:text-[40px]">{{ i18n.t('landing_guia_title') }}</h2>
          <p class="text-lg text-muted">{{ i18n.t('landing_guia_subtitle') }}</p>
        </header>
        <div class="mt-12 space-y-10 text-base leading-[1.75] text-muted">
          <div v-for="part in guide" :key="part" :id="`guia-${part}`" class="scroll-mt-28 space-y-4">
            <h3 class="text-xl font-semibold text-foreground">{{ i18n.t(`landing_art_${part}_title`) }}</h3>
            <p>{{ i18n.t(`landing_art_${part}_p1`) }}</p>
            <p :class="part === 'concl' ? 'text-foreground' : ''">{{ i18n.t(`landing_art_${part}_p2`) }}</p>
          </div>
        </div>
      </article>
    </section>

    <!-- Blog: una guía destacada y dos más -->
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
      <div class="mt-10 grid grid-cols-1 gap-4 md:grid-cols-[1.3fr_1fr]">
        <router-link v-for="(p, i) in latestPosts" :key="p.slug" :to="`/${i18n.locale}/blog/${postSlugFor(p, i18n.locale)}`"
          :class="['group overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-primary-500/40',
            i === 0 ? 'flex flex-col md:row-span-2' : brokenImg[p.slug] ? 'flex flex-col' : 'grid grid-cols-[120px_1fr] sm:grid-cols-[160px_1fr]']">
          <img v-if="!brokenImg[p.slug]" :src="p.image" :alt="p.locales[i18n.locale]?.title || p.locales.en.title" @error="brokenImg[p.slug] = true"
            :class="i === 0 ? 'aspect-video w-full object-cover' : 'h-full w-full object-cover'" loading="lazy" width="800" height="450" />
          <div class="flex flex-1 flex-col gap-2 p-5">
            <span class="font-mono text-xs text-muted">{{ p.date }}<template v-if="isRead(p.slug)"> · {{ i18n.t('lp_read') }}</template></span>
            <h3 :class="['font-semibold leading-snug transition-colors group-hover:text-primary-500', i === 0 ? 'text-xl' : 'text-base']">
              {{ p.locales[i18n.locale]?.title || p.locales.en.title }}
            </h3>
            <p :class="['text-sm leading-[1.6] text-muted', i === 0 ? 'line-clamp-3' : 'line-clamp-2 max-sm:hidden']">{{ p.locales[i18n.locale]?.excerpt || p.locales.en.excerpt }}</p>
          </div>
        </router-link>
      </div>
    </section>

    <!-- FAQ (coincide con el FAQPage JSON-LD que se inyecta abajo) -->
    <section class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16" id="preguntas-frecuentes">
      <h2 class="text-3xl font-semibold tracking-[-0.02em] md:text-[40px]">{{ i18n.t('landing_faq_title') }}</h2>
      <div class="divide-y divide-border border-y border-border">
        <details v-for="faq in faqs" :key="faq.q" class="group">
          <summary class="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-base font-medium">
            {{ faq.q }}
            <ChevronDown class="h-[18px] w-[18px] shrink-0 text-muted transition-transform group-open:rotate-180" :stroke-width="1.5" />
          </summary>
          <p class="pb-5 text-sm leading-[1.7] text-muted">{{ faq.a }}</p>
        </details>
      </div>
    </section>

    <!-- Cierre: cómo empezar + botón -->
    <section class="mx-auto w-full max-w-6xl px-5 pb-20 md:px-8 md:pb-28" id="como-funciona">
      <div class="grid grid-cols-1 gap-10 rounded-[24px] border border-border bg-surface p-6 md:p-10 lg:grid-cols-2 lg:gap-16 lg:p-14">
        <div class="space-y-4">
          <h2 class="text-3xl font-semibold leading-tight tracking-[-0.02em] md:text-[40px]">{{ i18n.t('landing_final_cta_title') }}</h2>
          <p class="max-w-md text-lg text-muted">{{ i18n.t('landing_final_cta_desc') }}</p>
          <button type="button" @click="$emit('start')"
            class="lp-btn mt-4 h-12 rounded-xl bg-primary-500 px-6 text-base font-semibold text-white">
            {{ authStore.isAuthenticated ? i18n.t('lp_cta_continue') : i18n.t('btn_create_account_free') }}
          </button>
        </div>
        <div class="space-y-4">
          <h3 class="text-sm text-muted">{{ i18n.t('landing_how_title') }}</h3>
          <ol class="divide-y divide-border border-y border-border">
            <li v-for="n in 3" :key="n" class="grid grid-cols-[32px_1fr] gap-3 py-4">
              <span class="inline-flex h-6 w-6 items-center justify-center rounded-md bg-primary-500 font-mono text-xs font-medium text-white">{{ n }}</span>
              <div>
                <p class="text-base font-semibold">{{ i18n.t(`landing_how_step${n}_title`) }}</p>
                <p class="mt-1 text-sm leading-[1.6] text-muted">{{ i18n.t(`landing_how_step${n}_desc`) }}</p>
              </div>
            </li>
          </ol>
        </div>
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
import { ref, reactive, onMounted, onUnmounted, defineAsyncComponent, computed } from 'vue';
import axios from 'axios';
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

const fmt = (n) => new Intl.NumberFormat(lang.value === 'es' ? 'es-ES' : 'en-US').format(n);

// Jefe de la comunidad en directo (GET /api/boss/active sirve también sin sesión).
// En el HTML prerenderizado y si la API falla se queda el último jefe conocido, sin cifras.
const STAGE_FALLBACK = { name: 'Calamity Ganon', image: '/images/bosses/calamity_ganon.webp', weak: 'fth' };
const stage = reactive({ ...STAGE_FALLBACK, hp: null, total: null, pct: null, hitters: 0 });
const onStageImgError = () => { stage.image = STAGE_FALLBACK.image; };

// Simulador de una serie. Monedas y atributo: backend/utils/rewards.js.
// Golpe base = reps × multiplicador del ejercicio (backend/utils/damage.js), antes de
// nivel, atributos y equipo, que solo lo multiplican hacia arriba.
const exercises = [
  { id: 'pullups', label: 'lp_ex_pullups', coins: 1, mult: 3, stats: ['STR'] },
  { id: 'pushups', label: 'lp_ex_pushups', coins: 1, mult: 2, stats: ['END'] },
  { id: 'dips', label: 'lp_ex_dips', coins: 2, mult: 4, stats: ['STR'] },
  { id: 'weighted_pullups', label: 'lp_ex_weighted', coins: 3, mult: 8, stats: ['DEX'] },
  { id: 'muscleups', label: 'lp_ex_muscleups', coins: 5, mult: 10, stats: ['DEX', 'STR'] },
];
const simEx = ref('pullups');
const simReps = ref(10);
const simResult = computed(() => {
  const ex = exercises.find(e => e.id === simEx.value) || exercises[0];
  const reps = Math.max(1, Math.min(30, Number(simReps.value) || 1));
  return { hit: reps * ex.mult, mult: ex.mult, coins: reps * ex.coins, stats: ex.stats };
});

// Ficha de ejemplo (valores ilustrativos, la etiqueta lo dice) y radar hexagonal.
const sample = { str: 34, dex: 14, end: 41, vig: 26, int: 11, fth: 22 };
const radarXY = (i, r) => {
  const ang = (-90 + i * 60) * (Math.PI / 180);
  return [100 + Math.cos(ang) * 78 * r, 100 + Math.sin(ang) * 78 * r];
};
const radarPoints = (values) => values.map((v, i) => radarXY(i, v).map(n => n.toFixed(1)).join(',')).join(' ');

// Jefes que han salido en Reppy (misma imagen que /batalla), en orden de aparición.
// defeated: ya derrotados por la comunidad (dato histórico, no cambia).
const bosses = [
  { name: 'Ornstein Calistenico', img: 'ornstein_calistenico_.webp', weak: 'str', defeated: true },
  { name: 'Artorias the Abysswalker', img: 'artorias_the_abysswalker.webp', weak: 'end', defeated: true },
  { name: 'The Ender Dragon', img: 'the_ender_dragon.webp', weak: 'end', defeated: true },
  { name: 'Rathalos', img: 'rathalos.webp', weak: 'int', defeated: true },
  { name: 'Baldur', img: 'baldur.webp', weak: 'int', defeated: true },
  { name: 'Arthas, El Rey Exánime', img: 'arthas__el_rey_ex_nime.webp', weak: 'vig', defeated: true },
  { name: 'Malenia, Espada de Miquella', img: 'malenia__espada_de_miquella.webp', weak: 'str', defeated: true },
  { name: 'Coloso volcánico', img: 'coloso_volcanico.webp', weak: 'fth', defeated: true },
  { name: 'Calamity Ganon', img: 'calamity_ganon.webp', weak: 'fth' },
  { name: 'Diablo', img: 'diablo.webp', weak: 'int' },
  { name: 'The Nameless King', img: 'the_nameless_king.webp', weak: 'dex' },
];

// Algunas portadas del blog apuntan a Unsplash y ya no existen: si falla, la tarjeta queda solo con texto.
const brokenImg = reactive({});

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
  axios.get('/api/boss/active').then(({ data }) => {
    const b = data?.boss;
    if (!b) return;
    const total = Number(b.total_hp) || 0;
    const hp = Math.max(0, Number(b.current_hp) || 0);
    Object.assign(stage, {
      name: (b.name || STAGE_FALLBACK.name).trim(),
      image: b.image_url || STAGE_FALLBACK.image,
      weak: b.weakness_stat || STAGE_FALLBACK.weak,
      hp, total,
      pct: total ? Math.max(1, Math.round((hp / total) * 100)) : null,
      hitters: Number(data.total_participants) || 0,
    });
  }).catch(() => {});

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

/* Jefe en directo: punto fijo (no parpadea) y barra de vida en rojo apagado, como en /batalla. */
.lp-live { background: #3fb950; }
.lp-hp { background: #e5484d; transition: width 600ms cubic-bezier(0.22, 1, 0.36, 1); }

/* Radar de la ficha. */
.lp-radar { fill: hsl(var(--primary) / 0.16); stroke: hsl(var(--primary)); stroke-linejoin: round; }

/* Deslizador de repeticiones. */
.lp-range { accent-color: hsl(var(--primary)); height: 24px; cursor: pointer; }

/* Tira de jefes en móvil: desliza en horizontal sin barra visible. */
.lp-strip { scrollbar-width: none; }
.lp-strip::-webkit-scrollbar { display: none; }
</style>
