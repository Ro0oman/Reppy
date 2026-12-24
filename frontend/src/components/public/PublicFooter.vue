<template>
  <footer class="w-full border-t border-border">
    <div class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 px-5 py-14 text-sm sm:grid-cols-2 md:px-8 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
      <div class="space-y-3 sm:col-span-2 lg:col-span-1">
        <p class="text-base font-semibold">Reppy</p>
        <p class="max-w-sm leading-[1.6] text-muted">{{ i18n.t('landing_footer_desc') }}</p>
      </div>
      <nav v-for="(links, group) in groups" :key="group" class="space-y-3" :aria-labelledby="`footer-${group}`">
        <p :id="`footer-${group}`" class="font-medium">{{ i18n.t(`lp_footer_${group}`) }}</p>
        <ul class="space-y-1">
          <li v-for="link in links" :key="link.to">
            <router-link :to="link.to" class="inline-flex min-h-[32px] items-center text-muted transition-colors hover:text-foreground">{{ link.name }}</router-link>
          </li>
        </ul>
      </nav>
    </div>
  </footer>
</template>

<script setup>
import { computed } from 'vue';
import { labelFor, pathFor } from '@/data/seoMeta';
import { useI18nStore } from '@/stores/i18n';

// Pie de las páginas públicas: enlaza todas las que se abren desde un buscador.
const PAGES = {
  counters: ['pullups', 'pushups', 'dips', 'muscleups', 'chinups'],
  apps: ['app', 'challenge', 'blog'],
  comparisons: ['vsHabitica', 'vsRpg', 'vsApps'],
};

const i18n = useI18nStore();
const groups = computed(() => Object.fromEntries(Object.entries(PAGES).map(([group, keys]) => [
  group, keys.map((key) => ({ to: pathFor(key, i18n.locale), name: labelFor(key, i18n.locale) })),
])));
</script>
