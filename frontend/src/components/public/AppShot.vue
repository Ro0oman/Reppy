<template>
  <img :src="shot.src" :alt="i18n.t(shot.alt)" :width="shot.width" :height="shot.height" decoding="async" />
</template>

<script setup>
import { computed } from 'vue';
import { screenshot } from '@/data/screenshots';
import { useI18nStore } from '@/stores/i18n';

// Una captura de la app en el idioma de la página. `name`: su clave en data/screenshots.js.
const props = defineProps({ name: { type: String, required: true } });

const i18n = useI18nStore();
const shot = computed(() => screenshot(props.name, i18n.locale));
</script>
