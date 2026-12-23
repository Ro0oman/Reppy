<template>
  <header class="flex items-start justify-between gap-3">
    <div class="flex min-w-0 items-start gap-1">
      <button v-if="back" type="button" class="os-iconbtn -ml-2.5" :aria-label="i18n.t('page_back')" @click="goBack">
        <ChevronLeft class="h-6 w-6" />
      </button>
      <div class="min-w-0">
        <h1 class="text-balance text-3xl leading-tight text-foreground">{{ title }}</h1>
        <p v-if="subtitle || $slots.subtitle" class="mt-1 text-sm text-muted"><slot name="subtitle">{{ subtitle }}</slot></p>
      </div>
    </div>
    <div v-if="$slots.default" class="flex shrink-0 items-center gap-2"><slot /></div>
  </header>
</template>

<script setup>
import { ChevronLeft } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { useI18nStore } from '@/stores/i18n';

// Cabecera común de las pantallas. `back` es la ruta a la que se vuelve si no hay historial.
const props = defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  back: { type: Object, default: null },
});

const i18n = useI18nStore();
const router = useRouter();

const goBack = () => {
  // `history.state.back` lo pone vue-router solo si la página anterior era de la app.
  if (window.history.state?.back) router.back();
  else router.replace(props.back);
};
</script>
