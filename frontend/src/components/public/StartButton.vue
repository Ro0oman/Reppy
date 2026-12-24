<template>
  <router-link :to="to" class="lp-btn inline-flex h-12 items-center justify-center whitespace-nowrap rounded-xl bg-primary-500 px-6 text-base font-semibold text-white">
    {{ i18n.t(auth.isAuthenticated ? 'lp_cta_continue' : 'lp_cta_start') }}
  </router-link>
</template>

<script setup>
import { computed } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';

// El botón principal de las páginas públicas: crear la cuenta o, con sesión, ir a entrenar.
const auth = useAuthStore();
const i18n = useI18nStore();
const to = computed(() => ({
  name: auth.isAuthenticated ? 'dashboard' : 'login',
  params: { lang: i18n.locale },
  query: auth.isAuthenticated ? {} : { mode: 'signup' },
}));
</script>
