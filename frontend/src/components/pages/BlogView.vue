<template>
  <div v-if="post && article" class="lp w-full bg-background text-foreground">
    <div class="reading" aria-hidden="true"></div>
    <div class="mx-auto w-full max-w-6xl px-5 pb-16 pt-5 md:px-8 md:pb-24 md:pt-10">
      <header class="lp-rise max-w-3xl">
        <p class="flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
          <router-link :to="blog()" class="inline-flex min-h-[32px] items-center gap-1 transition-colors hover:text-foreground"><ChevronLeft :size="16" />{{ i18n.t('nav_blog') }}</router-link>
          <span aria-hidden="true">/</span>
          <router-link :to="blog(blogTopic(post))" class="inline-flex min-h-[32px] items-center transition-colors hover:text-foreground">{{ blogCategoryLabel(i18n, post.category) }}</router-link>
        </p>
        <h1 class="mt-3 text-[32px] font-semibold leading-[1.12] tracking-[-0.02em] [text-wrap:balance] md:text-[48px] md:leading-[1.08]">{{ text.title }}</h1>
        <p class="mt-4 text-lg leading-[1.6] text-muted">{{ text.excerpt }}</p>
        <p class="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
          <span>{{ post.author }}</span><span aria-hidden="true">·</span>
          <time :datetime="post.date">{{ date }}</time><span aria-hidden="true">·</span>
          <span>{{ i18n.t('blog_minutes_read', { n: text.minutes }) }}</span>
          <span v-if="read" class="inline-flex items-center gap-1 text-primary-500"><Check :size="16" />{{ i18n.t('lp_read') }}</span>
        </p>
      </header>

      <img v-if="!broken" ref="photo" :src="post.image" :alt="text.title" class="lp-rise lp-rise-2 mt-7 aspect-video w-full rounded-2xl border border-border object-cover md:mt-10 md:aspect-[21/9]" fetchpriority="high" width="1200" height="675" @error="broken = true" />

      <div class="mt-8 grid grid-cols-1 gap-8 md:mt-12 lg:grid-cols-[minmax(0,42rem)_15rem] lg:justify-between lg:gap-12">
        <aside v-if="article.toc.length > 2" class="lg:order-2">
          <details class="group rounded-xl border border-border bg-surface lg:hidden">
            <summary class="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 px-4 font-medium [&::-webkit-details-marker]:hidden">
              {{ i18n.t('blog_toc') }}<ChevronDown class="shrink-0 text-muted transition-transform group-open:rotate-180" :size="18" />
            </summary>
            <ol class="border-t border-border px-4 py-2"><li v-for="{ id, text: heading } in article.toc" :key="id"><a :href="`#${id}`" class="block py-2 text-[15px] leading-snug text-muted">{{ heading }}</a></li></ol>
          </details>
          <nav class="sticky top-24 hidden max-h-[calc(100vh-8rem)] overflow-y-auto lg:block" :aria-label="i18n.t('blog_toc')">
            <p class="text-sm font-medium">{{ i18n.t('blog_toc') }}</p>
            <ol class="mt-2"><li v-for="{ id, text: heading } in article.toc" :key="id"><a :href="`#${id}`" class="block py-1.5 text-sm leading-snug text-muted transition-colors hover:text-foreground">{{ heading }}</a></li></ol>
          </nav>
        </aside>

        <div class="min-w-0">
          <article class="article" v-html="article.html" @click="follow"></article>

          <div class="mt-10 flex flex-wrap items-center gap-2 border-t border-border pt-6">
            <button type="button" class="share" @click="share"><Share2 :size="16" />{{ i18n.t('ui_share') }}</button>
            <a class="share" :href="`https://wa.me/?text=${shareText}`" target="_blank" rel="noopener">WhatsApp</a>
            <a class="share" :href="`https://x.com/intent/post?text=${shareText}`" target="_blank" rel="noopener">X</a>
          </div>

          <section class="mt-10 rounded-2xl border border-border bg-surface p-6 md:p-8">
            <h2 class="text-2xl font-semibold leading-tight tracking-[-0.015em]">{{ counter ? counter[i18n.locale].title : i18n.t('blog_cta_title') }}</h2>
            <p class="mt-2 max-w-md leading-[1.6] text-muted">{{ i18n.t(counter ? 'blog_cta_counter' : 'blog_cta_text') }}</p>
            <router-link v-if="counter" :to="pagePath(counter, i18n.locale)" class="lp-btn mt-5 inline-flex h-12 items-center justify-center rounded-xl bg-primary-500 px-6 text-base font-semibold text-white">{{ i18n.t('blog_cta_open') }}</router-link>
            <StartButton v-else class="mt-5" />
          </section>
        </div>
      </div>
    </div>

    <section class="border-t border-border bg-surface/40">
      <div class="mx-auto w-full max-w-6xl px-5 py-12 md:px-8 md:py-16">
        <h2 class="text-2xl font-semibold tracking-[-0.015em] md:text-3xl">{{ i18n.t('blog_related') }}</h2>
        <div class="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4"><PostCard v-for="other in related" :key="other.slug" :post="other" layout="auto" /></div>
      </div>
    </section>
    <PublicFooter />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import { Check, ChevronDown, ChevronLeft, Share2 } from 'lucide-vue-next';
import { publishedPosts } from '@/blogIndex';
import { articleOf, findPostBySlug } from '@/blogPosts';
import PostCard from '@/components/public/PostCard.vue';
import PublicFooter from '@/components/public/PublicFooter.vue';
import StartButton from '@/components/public/StartButton.vue';
import '@/components/public/article.css';
import '@/components/public/public.css';
import { LANDINGS, pagePath } from '@/data/landings';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { blogCategoryLabel, blogTopic } from '@/utils/blogCategory';
import { getLocalDateString } from '@/utils/dateUtils';

// Un artículo del blog. router.js lo descarga antes de llegar aquí (src/blogPosts.js) y pone el
// título y los metadatos.
const SITE = 'https://reppy.romandev.app';
const COUNTERS = { dominadas: 'pull-up-counter', flexiones: 'push-up-counter' };

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const i18n = useI18nStore();

// Al ir a otra página, la ruta cambia antes de que esta desaparezca: se queda con su artículo.
const slug = ref(route.params.slug);
watch(() => route.params.slug, (next) => { if (next) slug.value = next; });

const post = computed(() => findPostBySlug(slug.value));
const text = computed(() => post.value.locales[i18n.locale] ?? post.value.locales.en);
const article = computed(() => articleOf(post.value, i18n.locale));
const date = computed(() => new Date(post.value.date).toLocaleDateString(i18n.locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }));
const blog = (tema) => ({ name: 'blog-list', params: { lang: i18n.locale }, query: tema ? { tema } : {} });

const mounted = ref(false);
const read = computed(() => mounted.value && !!auth.user?.read_blogs?.includes(post.value.slug));
// Quien no tiene cuenta puede contar aquí mismo una serie de lo que acaba de leer.
const counter = computed(() => (mounted.value && auth.isAuthenticated ? null : LANDINGS[COUNTERS[post.value.category]]));

/** Primero lo del mismo tema y, si no llega, las guías principales. */
const related = computed(() => {
  const others = publishedPosts(getLocalDateString()).filter((other) => other !== post.value);
  const same = others.filter((other) => blogTopic(other) === blogTopic(post.value));
  return [...new Set([...same, ...others])].slice(0, 3);
});

const url = computed(() => `${SITE}${route.path}`);
const shareText = computed(() => encodeURIComponent(`${text.value.title} ${url.value}`));
async function share() {
  if (navigator.share) return navigator.share({ title: text.value.title, url: url.value }).catch(() => {});
  await navigator.clipboard.writeText(url.value);
  useNotificationStore().notify(i18n.t('ui_link_copied'), 'success');
}

/** Los enlaces del texto a otras páginas de Reppy, sin volver a cargar la web. */
function follow(event) {
  const link = event.target.closest('a');
  if (!link || link.target || link.origin !== location.origin || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  router.push(link.pathname + link.search + link.hash);
}

/** La primera vez que se lee un artículo da 100 XP de Inteligencia. */
async function record() {
  if (!auth.isAuthenticated) return;
  const { data } = await axios.post('/api/blog-tracking/read', { slug: post.value.slug }).catch(() => ({ data: {} }));
  if (!data.isFirstRead) return;
  useNotificationStore().notify(i18n.t('blog_xp_gained'), 'success');
  auth.fetchProfile(true).catch(() => {});
}

const photo = ref(null);
const broken = ref(false);
onMounted(() => {
  mounted.value = true;
  // Algunas portadas apuntan a Unsplash y ya no existen; pudo fallar antes de haber JavaScript.
  if (photo.value?.complete && !photo.value.naturalWidth) broken.value = true;
  record();
});
watch(slug, () => { broken.value = false; record(); });
</script>

<style scoped>
/* Cuánto llevas leído: lo mueve el propio desplazamiento de la página. */
.reading { display: none; }
@supports (animation-timeline: scroll()) {
  .reading { position: fixed; inset: 0 0 auto; z-index: 60; display: block; height: 2px; background: hsl(var(--primary)); transform-origin: left; animation: reading linear both; animation-timeline: scroll(root); }
}
@keyframes reading { from { transform: scaleX(0); } }

.share { display: inline-flex; min-height: 40px; align-items: center; gap: 8px; border: 1px solid hsl(var(--border)); border-radius: 8px; padding: 0 14px; font-size: 0.9375rem; font-weight: 500; transition: background-color 160ms cubic-bezier(0.22, 1, 0.36, 1); }
.share:hover { background: hsl(var(--foreground) / 0.06); }
</style>
