<template>
  <footer class="app-footer">
    <p>Reppy © {{ YEAR }}</p>
    <nav class="flex flex-wrap items-center justify-center gap-x-5 gap-y-1" :aria-label="i18n.t('footer_links')">
      <router-link :to="{ name: 'blog-list', params: { lang: i18n.locale } }">{{ i18n.t('nav_blog') }}</router-link>
      <router-link v-if="authStore.isAuthenticated" :to="{ name: 'codex', params: { lang: i18n.locale } }">{{ i18n.t('nav_codex') }}</router-link>
      <a href="https://github.com/Ro0oman/Reppy" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5">
        <Star class="h-3.5 w-3.5" /> {{ i18n.t('economy_star_github') }}
      </a>
    </nav>
  </footer>
</template>

<script setup>
import { Star } from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';

const authStore = useAuthStore();
const i18n = useI18nStore();
const YEAR = new Date().getFullYear();
</script>

<style scoped>
.app-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: auto;
  padding: 24px 16px;
  color: var(--os-muted);
  font-size: 0.875rem;
}
.app-footer a { min-height: 32px; display: inline-flex; align-items: center; color: inherit; }
.app-footer a:hover { color: var(--os-text); }
@media (min-width: 768px) {
  .app-footer { width: 100%; max-width: 72rem; flex-direction: row; justify-content: space-between; margin-inline: auto; padding: 24px 32px; }
}
</style>
