<template>
  <div class="os-page">
    <PageHead :title="i18n.t('notif_dropdown_title')" :subtitle="store.unreadCount > 0 ? i18n.t('notif_unread', { n: store.unreadCount }) : ''">
      <button v-if="store.unreadCount > 0" type="button" class="os-command os-command--sm os-command--quiet" @click="store.markAllAsRead">
        <CheckCheck class="h-4 w-4" /> {{ i18n.t('notif_read_all') }}
      </button>
    </PageHead>

    <div v-if="store.loading && !store.notifications.length" class="os-card h-80 animate-pulse" role="status" :aria-label="i18n.t('profile_loading')"></div>

    <div v-else-if="!store.notifications.length" class="os-card">
      <EmptyState :icon="Bell" :title="i18n.t('notif_empty')" :text="i18n.t('notif_empty_desc')" />
    </div>

    <section v-for="group in groups" v-else :key="group.id" class="space-y-2">
      <h2 class="os-section">{{ group.label }}</h2>
      <ul class="os-card os-rows overflow-hidden">
        <li v-for="notif in group.items" :key="notif.id">
          <NotificationRow :notif="notif" :time="timeAgo(notif.created_at)" @click="open(notif)" />
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { Bell, CheckCheck } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import PageHead from '@/components/os/PageHead.vue';
import NotificationRow from '@/components/system/NotificationRow.vue';
import { useNotificationList } from '@/composables/useNotificationList';
import { useI18nStore } from '@/stores/i18n';

const i18n = useI18nStore();
const { store, timeAgo, open } = useNotificationList();

const DAY = 24 * 60 * 60 * 1000;
const groups = computed(() => {
  const midnight = new Date().setHours(0, 0, 0, 0);
  const list = [
    { id: 'today', label: i18n.t('notif_today'), from: midnight, items: [] },
    { id: 'week', label: i18n.t('notif_this_week'), from: midnight - 6 * DAY, items: [] },
    { id: 'older', label: i18n.t('notif_older'), from: -Infinity, items: [] },
  ];
  for (const notif of store.notifications) list.find((g) => new Date(notif.created_at) >= g.from)?.items.push(notif);
  return list.filter((g) => g.items.length);
});

onMounted(() => store.fetchNotifications());
</script>
