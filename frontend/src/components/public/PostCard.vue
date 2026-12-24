<template>
  <router-link :to="{ name: 'blog-post', params: { lang: i18n.locale, slug: postSlugFor(post, i18n.locale) } }" class="post" :class="`post--${layout}`">
    <!-- Algunas portadas apuntan a Unsplash y ya no existen: en su lugar, un dibujo de su tema. -->
    <span v-if="broken" class="post__photo post__drawing" aria-hidden="true">
      <ExerciseSigil v-if="cover.exercise" :exercise="cover.exercise" :size="72" />
      <component :is="cover.icon" v-else :size="36" :stroke-width="1.5" />
    </span>
    <img v-else ref="photo" class="post__photo" :src="post.image" alt="" :loading="eager ? 'eager' : 'lazy'" width="800" height="450" @error="broken = true" />
    <div class="post__body">
      <component :is="heading" class="post__title">{{ cleanTitle(text.title) }}</component>
      <p class="post__excerpt">{{ text.excerpt }}</p>
      <p class="post__meta">
        {{ blogCategoryLabel(i18n, post.category) }} · {{ i18n.t('blog_minutes', { n: text.minutes }) }}
        <span v-if="read" class="post__read"><Check :size="14" />{{ i18n.t('lp_read') }}</span>
      </p>
    </div>
  </router-link>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { Apple, BookOpen, CalendarCheck, Check, Megaphone, Sprout, Swords } from 'lucide-vue-next';
import { postSlugFor } from '@/blogSlugs';
import { cleanTitle } from '@/data/seoMeta';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { blogCategoryLabel, blogTopic } from '@/utils/blogCategory';

const props = defineProps({
  post: { type: Object, required: true }, // de @/blogIndex
  // `card`: imagen arriba; `row`: a la izquierda; `auto`: fila en el móvil y tarjeta en pantallas
  // grandes; `wide`: tarjeta en el móvil y a dos columnas en pantallas grandes.
  layout: { type: String, default: 'card' },
  heading: { type: String, default: 'h3' },
  eager: { type: Boolean, default: false },
});

const COVERS = {
  dominadas: { exercise: 'pullups' }, flexiones: { exercise: 'pushups' }, empuje: { exercise: 'dips' }, fuerza: { exercise: 'weighted_pullups' },
  avanzado: { exercise: 'muscleups' }, piernas: { exercise: 'legs' }, core: { exercise: 'plank' },
  principiantes: { icon: Sprout }, habitos: { icon: CalendarCheck }, nutricion: { icon: Apple }, noticias: { icon: Megaphone }, rpg: { icon: Swords },
};
const cover = computed(() => COVERS[blogTopic(props.post)] ?? { icon: BookOpen });

const i18n = useI18nStore();
const auth = useAuthStore();
const text = computed(() => props.post.locales[i18n.locale] ?? props.post.locales.en);

const photo = ref(null);
const broken = ref(false);
const mounted = ref(false); // el HTML estático no sabe qué ha leído cada persona
const read = computed(() => mounted.value && !!auth.user?.read_blogs?.includes(props.post.slug));
onMounted(() => {
  mounted.value = true;
  // Pudo fallar antes de que hubiera JavaScript para enterarse.
  if (photo.value?.complete && !photo.value.naturalWidth) broken.value = true;
});
</script>

<style scoped>
.post { display: grid; overflow: hidden; border: 1px solid hsl(var(--border)); border-radius: 16px; background: hsl(var(--surface)); transition: border-color 160ms cubic-bezier(0.22, 1, 0.36, 1); }
.post:hover { border-color: hsl(var(--primary) / 0.45); }
.post:focus-visible { outline: 2px solid hsl(var(--primary)); outline-offset: 2px; }
.post__photo { width: 100%; height: 100%; min-height: 0; object-fit: cover; }
.post__drawing { display: grid; place-items: center; background: hsl(var(--foreground) / 0.04); color: hsl(var(--muted)); }
.post__body { display: flex; min-width: 0; flex-direction: column; gap: 8px; padding: 20px; }
.post__title { font-size: 1.0625rem; font-weight: 600; line-height: 1.35; text-wrap: pretty; }
.post__excerpt { display: -webkit-box; overflow: hidden; color: hsl(var(--muted)); font-size: 0.9375rem; line-height: 1.6; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.post__meta { margin-top: auto; padding-top: 4px; color: hsl(var(--muted)); font-size: 0.8125rem; }
.post__read { display: inline-flex; align-items: center; gap: 4px; margin-left: 8px; color: hsl(var(--primary)); }

.post--card, .post--wide { align-content: start; grid-template-rows: auto 1fr; }
.post--card .post__photo, .post--wide .post__photo { aspect-ratio: 16 / 9; }

.post--row, .post--auto { grid-template-columns: 112px minmax(0, 1fr); }
.post--row .post__body, .post--auto .post__body { gap: 4px; padding: 14px 16px; }
.post--row .post__title, .post--auto .post__title { font-size: 1rem; }
.post--row .post__excerpt, .post--auto .post__excerpt { display: none; }

@media (min-width: 768px) {
  .post--row { grid-template-columns: 168px minmax(0, 1fr); }
  .post--auto { align-content: start; grid-template-columns: none; grid-template-rows: auto 1fr; }
  .post--auto .post__photo { aspect-ratio: 16 / 9; }
  .post--auto .post__body { gap: 8px; padding: 20px; }
  .post--auto .post__excerpt { display: -webkit-box; }
  .post--wide { grid-template-columns: 1.4fr 1fr; grid-template-rows: none; }
  .post--wide .post__body { justify-content: center; gap: 12px; padding: 32px; }
  .post--wide .post__title { font-size: 1.75rem; line-height: 1.2; letter-spacing: -0.015em; }
  .post--wide .post__excerpt { font-size: 1.0625rem; -webkit-line-clamp: 5; }
  .post--wide .post__meta { margin-top: 0; }
}
</style>
