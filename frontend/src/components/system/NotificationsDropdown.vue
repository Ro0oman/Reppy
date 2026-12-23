<template>
  <section class="notif-panel" role="dialog" :aria-label="i18n.t('notif_dropdown_title')">
    <header class="flex items-center justify-between gap-3 py-2 pl-4 pr-2">
      <h2 class="os-section">{{ i18n.t('notif_dropdown_title') }}</h2>
      <button v-if="store.unreadCount > 0" type="button" class="os-command os-command--sm os-command--quiet" @click="store.markAllAsRead">{{ i18n.t('notif_read_all') }}</button>
    </header>

    <ul v-if="store.notifications.length" class="os-rows max-h-[26rem] overflow-y-auto border-y border-[var(--os-line)]">
      <li v-for="notif in store.notifications" :key="notif.id">
        <NotificationRow :notif="notif" :time="timeAgo(notif.created_at)" @click="open(notif)" />
      </li>
    </ul>
    <EmptyState v-else-if="!store.loading" :icon="Bell" :title="i18n.t('notif_empty')" :text="i18n.t('notif_empty_desc')" />

    <router-link :to="{ name: 'notifications', params: { lang: i18n.locale } }" class="os-command os-command--quiet w-full" @click="emit('close')">
      {{ i18n.t('notif_dropdown_all') }}
    </router-link>
  </section>
</template>

<script setup>
import { Bell } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import NotificationRow from '@/components/system/NotificationRow.vue';
import { useNotificationList } from '@/composables/useNotificationList';
import { useI18nStore } from '@/stores/i18n';

const emit = defineEmits(['close']);
const i18n = useI18nStore();
const { store, timeAgo, open } = useNotificationList();
</script>

<style scoped>
.notif-panel {
  width: min(24rem, calc(100vw - 32px));
  overflow: hidden;
  border: 1px solid var(--os-line-strong);
  border-radius: var(--os-radius-card);
  background: var(--os-panel);
  color: var(--os-text);
  font-family: var(--os-font-body);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.4);
}
</style>
