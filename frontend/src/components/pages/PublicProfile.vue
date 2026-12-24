<template>
  <div class="os-page">
    <div v-if="loading" class="space-y-4" role="status" :aria-label="i18n.t('x_loading')">
      <div class="flex items-center gap-4"><div class="skeleton h-24 w-24 !rounded-full"></div><div class="flex-1 space-y-2"><div class="skeleton h-8 w-40"></div><div class="skeleton h-4 w-24"></div></div></div>
      <div class="skeleton h-24"></div>
      <div class="skeleton h-72"></div>
    </div>

    <EmptyState v-else-if="!profile && missing" :icon="UserX" heading="h1" :title="i18n.t('profile_not_found')" :text="i18n.t('profile_not_found_desc')">
      <router-link :to="{ name: 'landing', params: { lang: i18n.locale } }" class="os-command">{{ i18n.t('not_found_btn') }}</router-link>
    </EmptyState>

    <EmptyState v-else-if="!profile" :icon="WifiOff" heading="h1" :title="i18n.t('ERR_NETWORK')">
      <button type="button" class="os-command" @click="load">{{ i18n.t('x_retry') }}</button>
    </EmptyState>

    <template v-else>
      <header class="flex flex-wrap items-center gap-4">
        <AvatarFrame :src="user.avatar_url" :border-css="user.border_css" :avatar-css="user.avatar_css" :size="96" :prestige="user.prestige_level || 0" />
        <div class="min-w-0 flex-1">
          <h1 class="break-words text-3xl leading-tight text-foreground">{{ user.name }}</h1>
          <p class="text-sm text-muted">@{{ username }}</p>
          <p class="mt-1 font-medium" style="color: var(--os-gold)">{{ user.title_name || i18n.t(`title_dynamic_${user.title_dynamic}`) }} · {{ i18n.t('comp_level_short') }} {{ user.current_level }}</p>
          <PrestigeBadge v-if="user.prestige_level > 0" :level="user.prestige_level" class="mt-1" />
        </div>
        <router-link v-if="authStore.isAuthenticated" :to="{ name: 'profile', params: { lang: i18n.locale, userId: user.id } }" class="os-command os-command--secondary">{{ i18n.t('athlete_open') }}</router-link>
      </header>
      <p v-if="user.bio" class="whitespace-pre-line break-words text-foreground">{{ user.bio }}</p>

      <dl class="grid gap-2" :class="position ? 'grid-cols-3' : 'grid-cols-2'">
        <div v-for="figure in figures" :key="figure.label" class="os-card flex flex-col-reverse justify-end p-3 text-center">
          <dt class="text-sm text-muted">{{ figure.label }}</dt>
          <dd class="os-num text-xl font-semibold text-foreground">{{ figure.value }}</dd>
        </div>
      </dl>

      <section v-if="!authStore.isAuthenticated" class="os-card os-card--accent p-5">
        <h2 class="text-lg font-semibold text-foreground">{{ i18n.t('athlete_join_title', { name: user.name }) }}</h2>
        <p class="mt-1 text-sm text-muted">{{ i18n.t('athlete_join_text') }}</p>
        <router-link :to="{ name: 'login', params: { lang: i18n.locale }, query: { mode: 'signup' } }" class="os-command mt-4">{{ i18n.t('signup_btn') }}</router-link>
      </section>

      <section class="space-y-3">
        <h2 class="os-section">{{ i18n.t('athlete_history') }}</h2>
        <div class="os-card p-4"><Heatmap :data="profile.heatmap" /></div>
      </section>

      <section v-if="top.length" class="space-y-3">
        <h2 class="os-section">{{ i18n.t('x_exercises') }}</h2>
        <div class="os-card px-4 py-1"><ExerciseRows :totals="top" :titles="profile.titles" /></div>
      </section>

      <section class="space-y-3">
        <h2 class="os-section">{{ i18n.t('profile_attributes') }}</h2>
        <dl class="os-card grid grid-cols-2 gap-x-6 px-4 py-2 sm:grid-cols-3">
          <div v-for="attribute in attributesOf(user)" :key="attribute.key" class="flex min-h-[40px] items-center gap-2.5">
            <component :is="attribute.icon" class="h-4 w-4 shrink-0 text-muted" />
            <dt class="min-w-0 flex-1 truncate text-sm text-foreground">{{ statLabel(attribute.key) }}</dt>
            <dd class="os-num font-medium text-foreground">{{ attribute.level }}</dd>
          </div>
        </dl>
      </section>

      <section v-if="gear.length" class="space-y-3">
        <h2 class="os-section">{{ i18n.t('athlete_gear') }}</h2>
        <ul class="os-card os-rows px-4 py-1">
          <li v-for="item in gear" :key="item.type" class="py-3">
            <p class="font-medium text-foreground">{{ item.name }}</p>
            <p class="flex items-center gap-2 text-sm text-muted"><i class="os-rarity" :style="{ background: rarityColor(item.rarity) }"></i>{{ kindLabel(item) }}</p>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import axios from 'axios';
import { UserX, WifiOff } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import ExerciseRows from '@/components/profile/ExerciseRows.vue';
import Heatmap from '@/components/training/Heatmap.vue';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import PrestigeBadge from '@/components/ui/PrestigeBadge.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { attributesOf } from '@/utils/attributes';
import { exerciseName } from '@/utils/exerciseName';
import { GEAR_TYPES, kindLabel, statLabel } from '@/utils/items';
import { rarityColor } from '@/utils/rarity';

// Perfil que se comparte fuera: /atleta/<nombre>. Se ve sin cuenta; los privados responden 404.
const props = defineProps({ username: { type: String, required: true } });

const SITE = 'https://reppy.romandev.app';
const route = useRoute();
const authStore = useAuthStore();
const i18n = useI18nStore();

const profile = ref(null);
const position = ref(null);
const loading = ref(true);
const missing = ref(false);

const user = computed(() => profile.value.user);
const top = computed(() => (profile.value.stats.breakdown || []).slice(0, 6));
const gear = computed(() => GEAR_TYPES
  .map((type) => ({ type, name: user.value[`${type}_name`], rarity: user.value[`${type}_rarity`] }))
  .filter((item) => item.name));
const figures = computed(() => [
  { label: i18n.t('athlete_reps'), value: i18n.n(profile.value.stats.totalReps, 0) },
  { label: i18n.t('athlete_streak'), value: i18n.n(profile.value.stats.streak, 0) },
  ...(position.value ? [{ label: i18n.t('athlete_position'), value: `#${position.value}` }] : []),
]);

const setMeta = (selector, attribute, value) => document.querySelector(selector)?.setAttribute(attribute, value);

function updateMeta() {
  if (!profile.value) return;
  const { stats, titles } = profile.value;
  const { name, current_level: level, avatar_url: avatar } = user.value;
  const facts = { name, level, reps: i18n.n(stats.totalReps, 0), streak: stats.streak, exercise: exerciseName(i18n.t, titles?.[stats.favExercise], stats.favExercise) };
  const title = i18n.t('athlete_meta_title', facts);
  const description = i18n.t('athlete_meta_desc', facts);
  const url = `${SITE}${route.path}`;
  const photo = avatar && new URL(avatar, url).href; // las redes piden la dirección entera

  document.title = title;
  setMeta('meta[name="description"]', 'content', description);
  setMeta('meta[property="og:title"]', 'content', title);
  setMeta('meta[property="og:description"]', 'content', description);
  setMeta('meta[property="og:url"]', 'content', url);
  if (photo) setMeta('meta[property="og:image"]', 'content', photo);
  setMeta('meta[name="twitter:title"]', 'content', title);
  setMeta('meta[name="twitter:description"]', 'content', description);
  setMeta('link[rel="canonical"]', 'href', url);

  let script = document.getElementById('athlete-jsonld');
  if (!script) {
    script = Object.assign(document.createElement('script'), { id: 'athlete-jsonld', type: 'application/ld+json' });
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Person',
    name,
    url,
    image: photo || undefined,
    description,
    memberOf: { '@type': 'Organization', name: 'Reppy', url: SITE },
  });
}

async function load() {
  const { username } = props;
  loading.value = true;
  missing.value = false;
  profile.value = null;
  position.value = null;
  try {
    const { data: { id } } = await axios.get(`/api/profile/u/${encodeURIComponent(username)}`);
    const [{ data }, board] = await Promise.all([
      axios.get(`/api/profile/${id}`, { params: { type: 'all' } }),
      axios.get('/api/leaderboard/global', { params: { type: 'all' } }).catch(() => ({ data: [] })),
    ]);
    if (username !== props.username) return; // ya se está viendo otro perfil
    profile.value = data;
    position.value = board.data.find((person) => person.id === id)?.position ?? null;
    updateMeta();
  } catch (error) {
    missing.value = error.response?.status === 404;
  } finally {
    if (username === props.username) loading.value = false;
  }
}

if (!import.meta.env.SSR) watch(() => props.username, load, { immediate: true });
// Al cambiar de idioma, router.js pone antes los textos genéricos de la página.
watch(() => route.path, updateMeta);
onUnmounted(() => document.getElementById('athlete-jsonld')?.remove());
</script>

<style scoped>
.skeleton { border-radius: var(--os-radius-card); background: var(--os-panel); animation: os-breathe 1.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .skeleton { animation: none; } }
</style>
