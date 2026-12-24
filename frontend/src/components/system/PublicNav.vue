<template>
  <!-- `contents`: al bajar solo se queda fija la primera fila. -->
  <nav class="contents" :aria-label="i18n.t('nav_main')">
    <div class="public-nav">
      <div class="mx-auto flex h-16 max-w-6xl items-center gap-2 px-5 md:px-8">
        <router-link :to="{ name: 'landing', params: { lang: i18n.locale } }" class="mr-auto flex items-center gap-2.5 sm:mr-4">
          <span class="grid h-9 w-9 place-items-center rounded-lg bg-primary-500 font-bold text-white" aria-hidden="true">R</span>
          <span class="text-xl font-bold tracking-tight text-foreground">Reppy</span>
        </router-link>

        <router-link v-for="nav in LINKS" :key="nav.id" :to="{ name: nav.id, params: { lang: i18n.locale } }"
          class="public-nav__link hidden sm:inline-flex" :class="{ 'public-nav__link--on': isOn(nav.id) }">{{ i18n.t(nav.label) }}</router-link>

        <button type="button" class="public-nav__link sm:ml-auto" :aria-label="i18n.t('nav_switch_language')" @click="switchLocale">
          {{ i18n.locale === 'es' ? 'EN' : 'ES' }}
        </button>
        <router-link :to="{ name: 'login', params: { lang: i18n.locale } }" class="public-nav__link">{{ i18n.t('login_btn') }}</router-link>
        <router-link :to="{ name: 'login', params: { lang: i18n.locale }, query: { mode: 'signup' } }"
          class="os-command os-command--sm">{{ i18n.t('signup_btn') }}</router-link>
      </div>
    </div>

    <div class="public-nav__more flex gap-1 px-2 pb-2 sm:hidden">
      <router-link v-for="nav in LINKS" :key="nav.id" :to="{ name: nav.id, params: { lang: i18n.locale } }"
        class="public-nav__link" :class="{ 'public-nav__link--on': isOn(nav.id) }">{{ i18n.t(nav.label) }}</router-link>
    </div>
  </nav>
</template>

<script setup>
import { useRoute, useRouter } from 'vue-router';
import { useI18nStore } from '@/stores/i18n';
import { localizedPath } from '@/utils/localizedPath';

// Barra de quien visita sin sesión: portada, blog, landings y perfiles públicos.
const LINKS = [
  { id: 'social', label: 'nav_social' },
  { id: 'blog-list', label: 'nav_blog' },
];

const i18n = useI18nStore();
const router = useRouter();
const route = useRoute();

// Un artículo está dentro del blog.
const isOn = (id) => route.name === id || (id === 'blog-list' && route.name === 'blog-post');

const switchLocale = () => {
  const lang = i18n.locale === 'es' ? 'en' : 'es';
  router.push({ path: localizedPath(route, lang) ?? `/${lang}`, query: route.query, hash: route.hash });
};
</script>

<style scoped>
.public-nav {
  position: sticky;
  top: 0;
  z-index: 50;
  background: var(--os-ink);
}
.public-nav__more { border-bottom: 1px solid var(--os-line); background: var(--os-ink); }
@media (min-width: 640px) { .public-nav { border-bottom: 1px solid var(--os-line); } }
.public-nav__link {
  align-items: center;
  min-height: 40px;
  padding: 0 12px;
  border-radius: var(--os-radius);
  color: var(--os-muted);
  font-size: 0.875rem;
  font-weight: 500;
}
.public-nav__link:not(.hidden) { display: inline-flex; }
.public-nav__link:hover { color: var(--os-text); background: var(--os-panel-raised); }
.public-nav__link--on { color: var(--os-text); }
</style>
