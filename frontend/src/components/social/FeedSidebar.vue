<template>
  <div v-if="data" class="space-y-4">
    <section class="panel overflow-hidden">
      <div class="flex flex-col items-center p-5 text-center">
        <AvatarFrame :src="authStore.user?.avatar_url" :border-css="authStore.user?.border_css" :size="112" />
        <p class="mt-4 max-w-full truncate text-2xl font-bold leading-tight text-foreground">{{ authStore.user?.name }}</p>
        <p v-if="authStore.user?.username" class="text-sm text-muted">@{{ authStore.user.username }}</p>
        <label v-if="titles.length" class="mt-3 w-full">
          <span class="sr-only">{{ i18n.t('side_nickname') }}</span>
          <select class="nickname" :value="authStore.user?.equipped_title_id || 0" :disabled="savingTitle" @change="equipTitle(Number($event.target.value))">
            <option :value="0">{{ i18n.t('side_no_nickname') }}</option>
            <option v-for="title in titles" :key="title.id" :value="title.id">{{ title.name }}</option>
          </select>
        </label>
        <router-link v-else :to="{ name: 'shop', params: { lang: i18n.locale } }" class="mt-3 text-sm font-semibold text-primary-500">
          {{ i18n.t('side_get_nickname') }}
        </router-link>
        <dl class="mt-4 grid w-full grid-cols-3 gap-2">
          <div v-for="stat in stats" :key="stat.label">
            <dt class="text-xs text-muted">{{ stat.label }}</dt>
            <dd class="text-base font-semibold tabular-nums text-foreground">{{ stat.value }}</dd>
          </div>
        </dl>
        <router-link :to="{ name: 'profile', params: { lang: i18n.locale } }" class="os-command os-command--secondary mt-4 w-full">
          {{ i18n.t('side_view_profile') }}
        </router-link>
      </div>
      <div v-if="data.recent" class="border-t border-border p-5">
        <p class="text-sm font-semibold text-foreground">{{ i18n.t('side_recent') }}</p>
        <p class="mt-2 truncate text-sm text-foreground/90">{{ data.recent.title || i18n.t('side_recent_untitled') }}</p>
        <p class="text-xs text-muted">{{ recentDate }}</p>
      </div>
    </section>

    <section v-if="data.suggested.length" class="panel p-5">
      <p class="text-sm font-semibold text-foreground">{{ i18n.t('side_suggested') }}</p>
      <ul class="mt-3 space-y-3">
        <li v-for="user in data.suggested" :key="user.id" class="flex items-center gap-3">
          <button type="button" class="flex min-w-0 flex-1 items-center gap-3 text-left" @click="$emit('viewProfile', user.id)">
            <AvatarFrame :src="user.avatar_url" :border-css="user.border_css" :size="40" />
            <span class="flex min-w-0 flex-col">
              <span class="truncate text-sm font-semibold text-foreground">{{ user.username || user.name }}</span>
              <span class="truncate text-xs text-muted">Nv. {{ user.current_level }}</span>
            </span>
          </button>
          <button type="button" class="shrink-0 text-sm font-semibold text-primary-500 disabled:text-muted" :disabled="followed.has(user.id)" @click="follow(user)">
            {{ followed.has(user.id) ? i18n.t('side_followed') : i18n.t('side_follow') }}
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';

defineEmits(['viewProfile']);

const authStore = useAuthStore();
const i18n = useI18nStore();
const data = ref(null);
const followed = ref(new Set());
const titles = ref([]);
const savingTitle = ref(false);

// El apodo es el título equipado: se elige entre los que ya tienes.
const loadTitles = async () => {
  try {
    const res = await axios.get('/api/shop/cosmetics');
    titles.value = res.data.filter(item => item.type === 'title' && item.owned);
  } catch (error) {
    console.error('Error loading titles:', error);
  }
};

const equipTitle = async (id) => {
  savingTitle.value = true;
  try {
    await axios.post(`/api/shop/equip/${id}?type=title`);
    await authStore.fetchProfile(true);
  } catch (error) {
    console.error('Error equipping title:', error);
  } finally {
    savingTitle.value = false;
  }
};

const stats = computed(() => [
  { label: i18n.t('side_workouts'), value: data.value.workouts },
  { label: i18n.t('side_followers'), value: data.value.followers },
  { label: i18n.t('side_following'), value: data.value.following + followed.value.size },
]);

const recentDate = computed(() => new Date(data.value.recent.created_at || data.value.recent.date)
  .toLocaleDateString(i18n.locale === 'es' ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }));

const follow = async (user) => {
  try {
    await axios.post('/api/social/add', { friendId: user.id });
    followed.value = new Set(followed.value).add(user.id);
  } catch (error) {
    console.error('Error following user:', error);
  }
};

onMounted(async () => {
  if (!authStore.isAuthenticated) return;
  loadTitles();
  try {
    const res = await axios.get('/api/social/sidebar');
    data.value = res.data;
  } catch (error) {
    console.error('Error loading sidebar:', error);
  }
});
</script>

<style scoped>
.nickname {
  width: 100%;
  min-height: 40px;
  border-radius: var(--os-radius);
  border: 1px solid var(--os-line-strong);
  background: var(--os-panel-raised);
  padding: 0 0.6rem;
  text-align: center;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--os-gold);
}
.panel {
  border-radius: var(--os-radius-card);
  border: 1px solid hsl(var(--border));
  background: hsl(var(--surface));
}
</style>
