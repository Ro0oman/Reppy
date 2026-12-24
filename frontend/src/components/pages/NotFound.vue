<template>
  <div class="os-page flex min-h-[60vh] items-center justify-center">
    <EmptyState :icon="Compass" heading="h1" :title="i18n.t('not_found_title')" :text="i18n.t('not_found_desc')">
      <router-link :to="{ name: 'landing', params: { lang: i18n.locale } }" class="os-command">{{ i18n.t('not_found_btn') }}</router-link>
      <router-link :to="{ name: 'blog-list', params: { lang: i18n.locale } }" class="os-command os-command--quiet">{{ i18n.t('nav_blog') }}</router-link>
    </EmptyState>
  </div>
</template>

<script setup>
import { Compass } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import { useI18nStore } from '@/stores/i18n';

const i18n = useI18nStore();
</script>
