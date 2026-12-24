<template>
  <ul :class="names.length > 3 ? 'md:grid-cols-5' : 'md:grid-cols-3'" class="lp-strip -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:gap-8 md:overflow-visible md:px-0">
    <li v-for="name in names" :key="name" class="w-[230px] shrink-0 snap-start md:mx-auto md:w-full md:max-w-[270px]">
      <div class="lp-phone">
        <AppShot :name="name" class="lp-phone__img" loading="lazy" />
      </div>
      <p class="mt-4 text-base font-medium">{{ screenshot(name, i18n.locale).caption }}</p>
    </li>
  </ul>
</template>

<script setup>
import AppShot from '@/components/public/AppShot.vue';
import { screenshot } from '@/data/screenshots';
import { useI18nStore } from '@/stores/i18n';

// Unas cuantas pantallas de la app, tal como son. `names`: sus claves en data/screenshots.js.
defineProps({ names: { type: Array, required: true } });

const i18n = useI18nStore();
</script>
