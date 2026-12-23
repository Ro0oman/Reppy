<template>
  <div class="max-w-4xl mx-auto px-4 py-8 md:py-12">
    <div class="mb-8 md:mb-12 space-y-2">
      <h1 class="text-4xl font-bold text-foreground tracking-tighter uppercase">{{ i18n.t('notif_dropdown_title') }}</h1>
      <p class="text-[12px] font-black text-muted uppercase tracking-[0.4em]">{{ i18n.t('x_notif_kicker') }}</p>
    </div>

    <div class="card-stats p-0 border-border bg-surface/20 backdrop-blur-3xl overflow-hidden min-h-[600px]">
      <div class="px-5 sm:px-8 py-6 border-b border-border/40 flex items-center justify-between gap-4 bg-foreground/[0.02]">
        <div class="flex items-center gap-4">
          <Bell class="w-5 h-5 text-primary-500" />
          <span class="text-xs font-black uppercase tracking-widest text-foreground">{{ i18n.t('notif_unread', { n: store.unreadCount }) }}</span>
        </div>
        <button v-if="store.unreadCount > 0" @click="store.markAllAsRead"
          class="px-4 py-2 bg-primary-500/10 hover:bg-primary-500/20 text-primary-500 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">
          {{ i18n.t('notif_read_all') }}
        </button>
      </div>

      <div v-if="store.loading && store.notifications.length === 0" class="py-32 flex justify-center" role="status">
        <div class="w-10 h-10 border-4 border-primary-500/20 border-t-primary-500 animate-spin rounded-full"></div>
      </div>

      <div v-else-if="store.notifications.length === 0" class="py-32 text-center space-y-6">
        <div class="w-16 h-16 rounded-3xl bg-surface/5 flex items-center justify-center mx-auto border border-border/20">
          <PartyPopper class="w-8 h-8 text-muted/20" />
        </div>
        <p class="text-xs font-black text-muted uppercase tracking-[0.4em]">{{ i18n.t('x_notif_empty') }}</p>
      </div>

      <div class="divide-y divide-border/20">
        <button v-for="notif in store.notifications" :key="notif.id" type="button"
          class="w-full text-left px-5 sm:px-8 py-6 hover:bg-primary-500/[0.05] transition-all relative flex gap-4 sm:gap-6 items-center group"
          :class="!notif.is_read ? 'bg-primary-500/[0.02]' : 'opacity-70 grayscale-[0.5] hover:grayscale-0 hover:opacity-100'"
          @click="open(notif)">
          <span v-if="!notif.is_read" class="absolute left-0 top-0 bottom-0 w-1 bg-primary-500 z-10"></span>

          <span class="relative shrink-0">
            <template v-if="notif.actor_avatar">
              <AvatarFrame :src="notif.actor_avatar" :size="52" />
              <span class="absolute -bottom-1 -right-1 w-6 h-6 rounded-lg bg-surface border border-border shadow-xl flex items-center justify-center z-10 group-hover:scale-110 transition-transform">
                <component :is="notificationKind(notif.type).icon" class="w-3 h-3" :class="notificationKind(notif.type).color" />
              </span>
            </template>
            <span v-else class="w-14 h-14 rounded-2xl bg-surface/10 flex items-center justify-center border border-border/50 group-hover:border-primary-500/50 transition-colors shadow-inner">
              <component :is="notificationKind(notif.type).icon" class="w-6 h-6" :class="notificationKind(notif.type).color" />
            </span>
          </span>

          <span class="flex-1 min-w-0 space-y-1.5">
            <span class="block text-[15px] font-bold leading-relaxed text-foreground/90">
              <span v-if="notif.actor_name" class="font-black uppercase tracking-tight text-primary-400 group-hover:text-primary-500 transition-colors mr-1">{{ notif.actor_name }}</span>
              {{ notif.content }}
            </span>
            <span class="flex items-center gap-3">
              <span class="text-[10px] font-black text-muted uppercase tracking-[0.2em]">{{ timeAgo(notif.created_at) }}</span>
              <span v-if="!notif.is_read" class="w-1.5 h-1.5 rounded-full bg-primary-500 animate-pulse"></span>
            </span>
          </span>

          <span class="w-10 h-10 shrink-0 rounded-xl bg-foreground/[0.03] hidden sm:flex items-center justify-center group-hover:bg-primary-500/10 transition-all">
            <ChevronRight class="w-5 h-5 text-muted/30 group-hover:text-primary-500 transition-colors" />
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted } from 'vue';
import { Bell, ChevronRight, PartyPopper } from 'lucide-vue-next';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import { useNotificationList } from '@/composables/useNotificationList';
import { useI18nStore } from '@/stores/i18n';
import { notificationKind } from '@/utils/notificationKinds';

const i18n = useI18nStore();
const { store, timeAgo, open } = useNotificationList();

onMounted(() => store.fetchNotifications());
</script>
