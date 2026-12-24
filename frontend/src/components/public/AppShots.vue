<template>
  <ul class="lp-strip -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-3 md:gap-8 md:overflow-visible md:px-0">
    <li v-for="shot in SHOTS" :key="shot.name" class="w-[230px] shrink-0 snap-start md:mx-auto md:w-full md:max-w-[270px]">
      <div class="lp-phone">
        <AppShot :name="shot.name" class="lp-phone__img" loading="lazy" />
      </div>
      <p class="mt-4 text-base font-medium">{{ i18n.t(shot.title) }}</p>
    </li>
  </ul>
</template>

<script setup>
import AppShot from '@/components/public/AppShot.vue';
import { useI18nStore } from '@/stores/i18n';

// Tres pantallas de la app, tal como son.
const i18n = useI18nStore();
const SHOTS = [
  { name: 'log', title: 'lp_log_title' },
  { name: 'gear', title: 'pub_shot_gear' },
  { name: 'routines', title: 'lp_routines_title' },
];
</script>
