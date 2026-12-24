<template>
  <div class="space-y-4">
    <template v-for="(activity, i) in activities" :key="keyOf(activity)">
      <BossKillCard v-if="activity.post_type === 'boss_kill'" :activity="activity" @view-profile="emit('viewProfile', $event)" />
      <ChallengeActivityCard v-else-if="activity.post_type === 'challenge'" :activity="activity" />
      <PvpActivityCard v-else-if="activity.post_type === 'pvp'" :activity="activity" />
      <ActivityCard v-else :activity="activity" :highlighted="isLinked(activity)" @toggle-like="like(activity)" @view-profile="emit('viewProfile', $event)" @challenge="challenged = activity" />
      <PersonalInsight v-if="i === 0 && auth.isAuthenticated" />
    </template>

    <template v-if="loading"><ActivitySkeleton v-for="i in 3" :key="i" /></template>
    <EmptyState v-else-if="failed" :icon="CloudOff" :title="i18n.t('feed_failed')">
      <button type="button" class="os-command os-command--secondary" @click="fetchFeed">{{ i18n.t('x_retry') }}</button>
    </EmptyState>
    <EmptyState v-else-if="!activities.length" :icon="Users" :title="i18n.t('x_feed_empty')" :text="i18n.t('x_feed_empty_hint')">
      <button type="button" class="os-command os-command--secondary" @click="emit('findPeople')">{{ i18n.t('people_find') }}</button>
    </EmptyState>
    <p v-else-if="finished" class="py-8 text-center text-sm text-muted">{{ i18n.t('x_feed_end') }}</p>

    <!-- Al acercarse a él se pide la página siguiente -->
    <div ref="sentinel" class="h-px"></div>

    <PvpConfigModal v-if="challenged" :target="challenged" @close="challenged = null" />
  </div>
</template>

<script setup>
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import axios from 'axios';
import { CloudOff, Users } from 'lucide-vue-next';
import PvpConfigModal from '@/components/modals/PvpConfigModal.vue';
import EmptyState from '@/components/os/EmptyState.vue';
import ActivityCard from '@/components/social/ActivityCard.vue';
import ActivitySkeleton from '@/components/social/ActivitySkeleton.vue';
import BossKillCard from '@/components/social/BossKillCard.vue';
import ChallengeActivityCard from '@/components/social/ChallengeActivityCard.vue';
import PersonalInsight from '@/components/social/PersonalInsight.vue';
import PvpActivityCard from '@/components/social/PvpActivityCard.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

const emit = defineEmits(['viewProfile', 'findPeople']);
const auth = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const route = useRoute();

const PAGE_SIZE = 10;
const activities = ref([]);
const loading = ref(true);
const finished = ref(false);
const failed = ref(false);
const challenged = ref(null);
const sentinel = ref(null);
let page = 1;
let busy = false;
let observer = null;

const keyOf = (activity) => (activity.post_type === 'reps' ? `reps-${activity.user_id}-${activity.date}` : `${activity.post_type}-${activity.pvp_data.id}`);

const fetchFeed = async () => {
  if (busy || finished.value) return;
  busy = true;
  loading.value = true;
  failed.value = false;
  try {
    const { data } = await axios.get('/api/social-feed/feed', { params: { page } });
    finished.value = data.length < PAGE_SIZE;
    // Si alguien publica entre página y página todo se desplaza y la siguiente repite entrenos.
    const shown = new Set(activities.value.map(keyOf));
    activities.value.push(...data.filter((activity) => !shown.has(keyOf(activity))));
    page += 1;
    showLinkedPost();
  } catch (error) {
    console.error('[feed] load failed', error);
    failed.value = true;
  } finally {
    busy = false;
    loading.value = false;
  }
  // Si lo cargado no llena la pantalla, el final sigue a la vista: al volver a observarlo avisa otra vez.
  await nextTick();
  if (sentinel.value) {
    observer?.unobserve(sentinel.value);
    observer?.observe(sentinel.value);
  }
};

const like = async (activity) => {
  try {
    const { data } = await axios.post('/api/social-feed/like', { userId: activity.user_id, date: activity.date });
    activity.user_has_liked = data.liked;
    activity.like_count = Number(activity.like_count) + (data.liked ? 1 : -1);
    if (data.rewarded) {
      notifications.notify(i18n.t('feed_like_reward'), 'success');
      auth.fetchProfile(true).catch(() => {});
    }
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('feed_like_failed'), 'error');
  }
};

// Un aviso o un perfil enlazan a un entreno (?user=…&date=…) que puede ser de hace meses: si no
// está entre los cargados se pide aparte y se enseña el primero.
const linkedDate = () => String(route.query.date || '').slice(0, 10);
const isLinked = (activity) => activity.post_type === 'reps' && activity.user_id === route.query.user && activity.date === linkedDate();
let lastLinked = null;
const showLinkedPost = async () => {
  const { user } = route.query;
  const date = linkedDate();
  const target = user && date ? `${user} ${date}` : null;
  if (!target || target === lastLinked) return;
  lastLinked = target;
  if (!activities.value.some(isLinked)) {
    try {
      const { data } = await axios.get('/api/social-feed/feed', { params: { user, date } });
      const post = data.find(isLinked);
      if (!post) return notifications.notify(i18n.t('feed_post_gone'), 'info');
      if (!activities.value.some(isLinked)) activities.value.unshift(post);
    } catch (error) {
      console.error('[feed] linked post failed', error);
      return;
    }
  }
  await nextTick();
  const post = activities.value.find(isLinked);
  if (post) document.getElementById(`activity-${post.user_id}-${post.date}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
};
watch(() => route.query, showLinkedPost);

onMounted(() => {
  observer = new IntersectionObserver((entries) => { if (entries.at(-1).isIntersecting && !failed.value) fetchFeed(); }, { rootMargin: '600px' });
  fetchFeed();
});
onUnmounted(() => observer?.disconnect());
</script>
