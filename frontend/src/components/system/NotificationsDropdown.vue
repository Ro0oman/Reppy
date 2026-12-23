<template>
  <div class="p-0 border border-border bg-surface backdrop-blur-3xl rounded-[2rem] w-[400px] max-w-[calc(100vw-40px)] shadow-2xl relative transition-all flex flex-col overflow-hidden">
    <div class="px-6 py-5 border-b border-border/40 flex items-center justify-between bg-foreground/[0.02]">
      <div class="flex items-center gap-3">
        <Bell class="w-4 h-4 text-primary-500" />
        <h3 class="text-sm font-semibold text-foreground">{{ i18n.t('notif_dropdown_title') }}</h3>
      </div>
      <button v-if="store.unreadCount > 0" @click="store.markAllAsRead"
        class="text-xs font-black text-primary-500 uppercase tracking-widest hover:text-primary-400 transition-colors">
        {{ i18n.t('notif_read_all') }}
      </button>
    </div>

    <div class="max-h-[450px] overflow-y-auto custom-scrollbar">
      <div v-if="store.loading && store.notifications.length === 0" class="p-12 flex justify-center" role="status">
        <div class="w-6 h-6 border-2 border-primary-500/20 border-t-primary-500 animate-spin rounded-full"></div>
      </div>

      <div v-else-if="store.notifications.length === 0" class="p-16 text-center space-y-4">
        <div class="w-12 h-12 rounded-2xl bg-surface/5 flex items-center justify-center mx-auto">
          <PartyPopper class="w-6 h-6 text-muted/20" />
        </div>
        <p class="text-xs font-black text-muted uppercase tracking-[0.4em]">{{ i18n.t('x_notif_empty') }}</p>
      </div>

      <TransitionGroup name="list">
        <button v-for="notif in store.notifications" :key="notif.id" type="button"
          class="w-full text-left px-6 py-5 border-b border-border/10 last:border-0 hover:bg-foreground/[0.03] transition-all relative flex gap-4 items-start"
          @click="openAndClose(notif)">
          <span v-if="!notif.is_read" class="absolute left-2 top-1/2 -translate-y-1/2 w-1 h-8 bg-primary-500 rounded-full"></span>

          <span class="relative shrink-0">
            <AvatarFrame v-if="notif.actor_avatar" :src="notif.actor_avatar" :size="36" />
            <span v-else class="w-9 h-9 rounded-xl bg-surface/5 flex items-center justify-center border border-border/50">
              <component :is="notificationKind(notif.type).icon" class="w-4 h-4" :class="notificationKind(notif.type).color" />
            </span>
          </span>

          <span class="block space-y-1 py-1 flex-1" :class="{ 'opacity-60': notif.is_read }">
            <span class="block text-[11px] font-semibold leading-relaxed text-foreground">
              <span v-if="notif.actor_name" class="font-black uppercase tracking-tight text-primary-500 mr-1">{{ notif.actor_name }}</span>
              {{ notif.content }}
            </span>
            <span class="block text-xs font-black text-muted uppercase tracking-widest">{{ timeAgo(notif.created_at) }}</span>
          </span>
        </button>
      </TransitionGroup>
    </div>

    <router-link :to="{ name: 'notifications', params: { lang: i18n.locale } }" @click="emit('close')"
      class="w-full py-5 text-center bg-surface/5 hover:bg-surface/10 border-t border-border transition-all group">
      <span class="text-sm font-semibold text-muted group-hover:text-primary-500 transition-colors">{{ i18n.t('notif_dropdown_all') }}</span>
    </router-link>
  </div>
</template>

<script setup>
import { Bell, PartyPopper } from 'lucide-vue-next';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import { useNotificationList } from '@/composables/useNotificationList';
import { useI18nStore } from '@/stores/i18n';
import { notificationKind } from '@/utils/notificationKinds';

const emit = defineEmits(['close']);
const i18n = useI18nStore();
const { store, timeAgo, open } = useNotificationList();

const openAndClose = (notif) => {
  open(notif);
  emit('close');
};
</script>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}

.custom-scrollbar::-webkit-scrollbar-thumb {
  background: hsl(var(--primary) / 0.2);
  border-radius: 10px;
}

.list-enter-active,
.list-leave-active {
  transition: all 0.3s ease;
}
.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateX(-10px);
}
</style>
