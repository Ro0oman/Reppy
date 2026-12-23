<template>
  <section class="space-y-4">
    <h2 class="text-base font-semibold text-foreground">{{ i18n.t('profile_posts') }}</h2>
    <ActivityCard v-for="post in posts.filter(p => p.exercises.length)" :key="post.date" :activity="post"
      @toggle-like="like(post)" @view-profile="$emit('view-profile', $event)" @challenge="goToFeed(post)" />
    <p v-if="!loading && !posts.length" class="py-6 text-center text-sm text-muted">{{ i18n.t('profile_no_posts') }}</p>
    <button v-if="hasMore" type="button" class="os-command os-command--secondary w-full" :disabled="loading" @click="load">
      {{ i18n.t('profile_load_more') }}
    </button>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import axios from 'axios';
import ActivityCard from '@/components/social/ActivityCard.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

const props = defineProps({ userId: { type: String, default: '' } });
defineEmits(['view-profile']);

const i18n = useI18nStore();
const authStore = useAuthStore();
const notificationStore = useNotificationStore();
const router = useRouter();
const posts = ref([]);
const loading = ref(false);
const hasMore = ref(false);
let page = 1;

const load = async () => {
  if (!props.userId || loading.value) return;
  loading.value = true;
  try {
    const res = await axios.get('/api/social-feed/feed', { params: { user: props.userId, page } });
    // El filtro lo aplica el servidor; se repite aquí por si responde uno antiguo.
    posts.value.push(...res.data.filter(p => p.post_type === 'reps' && p.user_id === props.userId));
    hasMore.value = res.data.length === 10;
    page += 1;
  } catch (error) {
    console.error('Error loading profile posts:', error);
  } finally {
    loading.value = false;
  }
};

const like = async (post) => {
  try {
    const res = await axios.post('/api/social-feed/like', { userId: post.user_id, date: post.date });
    post.user_has_liked = res.data.liked;
    post.like_count = Number(post.like_count) + (res.data.liked ? 1 : -1);
    if (res.data.rewarded) {
      notificationStore.notify(i18n.t('feed_like_reward'), 'success');
      authStore.fetchProfile(true).catch(() => {});
    }
  } catch (error) {
    notificationStore.notify(error.response?.data?.message || i18n.t('feed_like_failed'), 'error');
  }
};

// Retar vive en el feed: se abre esa publicación allí.
const goToFeed = (post) => router.push({ name: 'social', params: { lang: i18n.locale }, query: { user: post.user_id, date: post.date } });

onMounted(load);
</script>
