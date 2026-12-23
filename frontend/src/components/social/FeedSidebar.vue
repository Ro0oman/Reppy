<template>
  <div v-if="data" class="space-y-4">
    <section class="panel overflow-hidden">
      <div class="flex flex-col items-center p-5 text-center">
        <AvatarFrame :src="authStore.user?.avatar_url" :border-css="authStore.user?.border_css" :size="112" :prestige="authStore.user?.prestige_level || 0" />
        <p class="mt-4 max-w-full truncate text-2xl font-bold leading-tight text-foreground">{{ authStore.user?.name }}</p>
        <p v-if="authStore.user?.username" class="text-sm text-muted">@{{ authStore.user.username }}</p>
        <PrestigeBadge v-if="authStore.user?.prestige_level > 0" :level="authStore.user.prestige_level" class="mt-1" />
        <button type="button" class="nickname" @click="customizing = true">
          <span class="truncate" :class="authStore.user?.title_name ? '' : 'text-muted'">{{ authStore.user?.title_name || i18n.t('side_no_nickname') }}</span>
          <span class="shrink-0 text-xs font-normal text-muted">{{ i18n.t('custom_change') }}</span>
        </button>
        <CustomizeModal v-if="customizing" @close="customizing = false" />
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
            <AvatarFrame :src="user.avatar_url" :border-css="user.border_css" :size="40" :prestige="user.prestige_level || 0" />
            <span class="flex min-w-0 flex-col">
              <span class="truncate text-sm font-semibold text-foreground">{{ user.username || user.name }}</span>
              <span class="truncate text-xs text-muted">{{ i18n.t('comp_level_short') }} {{ user.current_level }}</span>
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
import PrestigeBadge from '@/components/ui/PrestigeBadge.vue';
import CustomizeModal from '@/components/profile/CustomizeModal.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

defineEmits(['viewProfile']);

const authStore = useAuthStore();
const i18n = useI18nStore();
const notificationStore = useNotificationStore();
const data = ref(null);
const followed = ref(new Set());
const customizing = ref(false);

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
    notificationStore.notify(error.response?.data?.message || i18n.t('friend_add_failed'), 'error');
  }
};

onMounted(async () => {
  if (!authStore.isAuthenticated) return;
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.75rem;
  width: 100%;
  min-height: 44px;
  border-radius: var(--os-radius);
  border: 1px solid var(--os-line-strong);
  background: var(--os-panel-raised);
  padding: 0 0.6rem;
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
