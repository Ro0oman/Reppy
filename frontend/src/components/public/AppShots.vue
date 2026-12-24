<template>
  <ul class="lp-strip -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-3 md:gap-8 md:overflow-visible md:px-0">
    <li v-for="shot in SHOTS" :key="shot.file" class="w-[230px] shrink-0 snap-start md:mx-auto md:w-full md:max-w-[270px]">
      <div class="lp-phone">
        <img :src="`/img/screenshots/${shot.file}.webp`" :alt="i18n.t(shot.alt)" width="390" height="844" class="lp-phone__img" loading="lazy" decoding="async" />
      </div>
      <p class="mt-4 text-base font-medium">{{ i18n.t(shot.title) }}</p>
    </li>
  </ul>
</template>

<script setup>
import { useI18nStore } from '@/stores/i18n';

// Tres pantallas de la app, tal como son.
const i18n = useI18nStore();
const SHOTS = [
  { file: 'reppy-registro-repeticiones', alt: 'lp_alt_log', title: 'lp_log_title' },
  { file: 'reppy-inventario-armas-armaduras', alt: 'lp_alt_gear', title: 'pub_shot_gear' },
  { file: 'reppy-rutinas-calistenia', alt: 'lp_alt_routines', title: 'lp_routines_title' },
];
</script>
