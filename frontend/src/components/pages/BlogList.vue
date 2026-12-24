<template>
  <div class="lp w-full bg-background text-foreground">
    <div class="mx-auto w-full max-w-6xl px-5 pb-16 pt-8 md:px-8 md:pb-24 md:pt-16">
      <header class="lp-rise max-w-3xl space-y-3">
        <h1 class="text-[34px] font-semibold leading-[1.1] tracking-[-0.02em] md:text-[56px] md:leading-[1.06]">{{ i18n.t('blog_title') }}</h1>
        <p class="max-w-xl text-lg leading-[1.6] text-muted">{{ i18n.t('blog_intro') }}</p>
      </header>

      <PostCard v-if="!topic" class="lp-rise lp-rise-2 mt-8 md:mt-12" :post="posts[0]" layout="wide" heading="h2" eager />

      <div class="lp-strip -mx-5 mt-8 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:px-0" role="group" :aria-label="i18n.t('blog_topics')">
        <button v-for="{ id, label } in topics" :key="id" type="button" :aria-pressed="topic === id"
          class="h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors" :class="topic === id ? 'border-primary-500 bg-primary-500/10 text-foreground' : 'border-border text-muted hover:text-foreground'"
          @click="choose(id)">{{ label }}</button>
      </div>

      <div class="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3">
        <!-- Están todos en el HTML, para que los buscadores encuentren cada artículo desde aquí. -->
        <PostCard v-for="(post, i) in list" v-show="i < limit" :key="post.slug" :post="post" layout="auto" heading="h2" />
      </div>
      <button v-if="list.length > limit" type="button" class="lp-btn mt-6 inline-flex h-12 w-full items-center justify-center rounded-xl border border-border px-6 text-base font-medium sm:w-auto" @click="limit = Infinity">
        {{ i18n.t('blog_show_more', { n: list.length - limit }) }}
      </button>
    </div>
    <PublicFooter />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { publishedPosts } from '@/blogIndex';
import PostCard from '@/components/public/PostCard.vue';
import PublicFooter from '@/components/public/PublicFooter.vue';
import '@/components/public/public.css';
import { useI18nStore } from '@/stores/i18n';
import { blogCategoryLabel, blogTopic } from '@/utils/blogCategory';
import { getLocalDateString } from '@/utils/dateUtils';

// El blog: la guía principal, los temas y todos los artículos.
const FIRST = 12;
const i18n = useI18nStore();
const route = useRoute();
const router = useRouter();

const posts = publishedPosts(getLocalDateString());
const topic = ref('');
const limit = ref(FIRST);

const list = computed(() => (topic.value ? posts.filter((post) => blogTopic(post) === topic.value) : posts.slice(1)));
// Un tema con un solo artículo no merece su filtro.
const topics = computed(() => {
  const counts = {};
  posts.forEach((post) => { counts[blogTopic(post)] = (counts[blogTopic(post)] ?? 0) + 1; });
  const ids = Object.keys(counts).filter((id) => counts[id] > 1).sort((a, b) => counts[b] - counts[a]);
  return [{ id: '', label: i18n.t('blog_all_topics') }, ...ids.map((id) => ({ id, label: blogCategoryLabel(i18n, id) }))];
});

function choose(id) {
  topic.value = id;
  limit.value = FIRST;
  router.replace({ query: id ? { tema: id } : {} });
}

// Después de montar: el HTML estático de la página no lleva filtro.
onMounted(() => { if (topics.value.some(({ id }) => id === route.query.tema)) topic.value = route.query.tema; });
</script>
