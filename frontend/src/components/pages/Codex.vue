<template>
  <div class="os-page os-page--wide">
    <PageHead :title="i18n.t('nav_codex')" :subtitle="i18n.t('codex_subtitle')" />
    <div class="grid items-start gap-6 lg:grid-cols-2">
      <section>
        <h2 class="os-section">{{ i18n.t('profile_attributes') }}</h2>
        <div class="os-card mt-3 px-4"><AttributeList :user="auth.user" @select="selected = $event" /></div>
      </section>

      <section>
        <div class="flex items-baseline justify-between gap-3">
          <h2 class="os-section">{{ i18n.t('codex_guides') }}</h2>
          <span class="os-num text-sm text-muted">{{ i18n.t('codex_read_count', { n: read, total: guides.length }) }}</span>
        </div>
        <p class="mt-1 text-sm text-muted">{{ i18n.t(read === guides.length ? 'codex_all_read' : 'codex_guides_hint') }}</p>
        <ul class="os-card os-rows mt-3 px-4">
          <li v-for="guide in shown" :key="guide.slug">
            <router-link :to="{ name: 'blog-post', params: { lang: i18n.locale, slug: postSlugFor(guide, i18n.locale) } }" class="flex items-center gap-3 py-3">
              <span class="min-w-0 flex-1">
                <span class="line-clamp-2 leading-snug" :class="guide.read ? 'text-muted' : 'font-medium text-foreground'">{{ guide.title }}</span>
                <span class="mt-0.5 block text-sm text-muted">{{ blogCategoryLabel(i18n, guide.category) }}</span>
              </span>
              <Check v-if="guide.read" class="h-5 w-5 shrink-0 text-[var(--os-success)]" :aria-label="i18n.t('codex_guide_read')" />
              <ChevronRight v-else class="h-4 w-4 shrink-0 text-muted" />
            </router-link>
          </li>
        </ul>
        <button v-if="guides.length > shown.length" type="button" class="os-command os-command--secondary mt-3 w-full" @click="all = true">{{ i18n.t('codex_see_all', { n: guides.length }) }}</button>
      </section>
    </div>
    <CodexModal :selected="selected" :user="auth.user" own @close="selected = ''" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { Check, ChevronRight } from 'lucide-vue-next';
import blogPosts from '@/blogIndex';
import { postSlugFor } from '@/blogSlugs';
import CodexModal from '@/components/modals/CodexModal.vue';
import PageHead from '@/components/os/PageHead.vue';
import AttributeList from '@/components/profile/AttributeList.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { blogCategoryLabel } from '@/utils/blogCategory';
import { getLocalDateString } from '@/utils/dateUtils';

// Códice: qué hace cada atributo y las guías del blog, que suben la Inteligencia.
const FIRST = 8;
const auth = useAuthStore();
const i18n = useI18nStore();
const selected = ref('');
const all = ref(false);

// Primero lo que falta por leer; dentro, las guías principales y luego las más nuevas.
const guides = computed(() => {
  const done = new Set(auth.user?.read_blogs || []);
  return blogPosts
    .filter((post) => post.date <= getLocalDateString())
    .map((post) => ({ ...post, read: done.has(post.slug), title: (post.locales[i18n.locale] || post.locales.es).title }))
    .sort((a, b) => a.read - b.read || Boolean(b.isPillar) - Boolean(a.isPillar) || b.date.localeCompare(a.date));
});
const read = computed(() => guides.value.filter((guide) => guide.read).length);
const shown = computed(() => (all.value ? guides.value : guides.value.slice(0, FIRST)));

onMounted(() => { auth.fetchProfile().catch(() => {}); });
</script>
