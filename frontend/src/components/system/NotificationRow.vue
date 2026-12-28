<template>
  <button type="button" class="notif" :class="{ 'notif--unread': !notif.is_read }">
    <span class="relative shrink-0">
      <AvatarFrame v-if="notif.actor_avatar" :src="notif.actor_avatar" :size="44" />
      <span v-else class="os-tile !h-11 !w-11 !rounded-full"><component :is="kind.icon" class="h-5 w-5" :class="kind.color" /></span>
      <span v-if="notif.actor_avatar" class="notif__kind"><component :is="kind.icon" class="h-3 w-3" :class="kind.color" /></span>
    </span>
    <span class="min-w-0 flex-1">
      <span class="block text-[0.9375rem] leading-snug text-foreground">
        <b v-if="notif.actor_name" class="font-semibold">{{ notif.actor_name }}</b> {{ text }}
      </span>
      <span class="mt-0.5 block text-sm text-muted">{{ time }}</span>
    </span>
    <i v-if="!notif.is_read" class="notif__dot"><span class="sr-only">{{ i18n.t('notif_new') }}</span></i>
  </button>
</template>

<script setup>
import { computed } from 'vue';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import { useI18nStore } from '@/stores/i18n';
import { notificationKind } from '@/utils/notificationKinds';

const props = defineProps({
  notif: { type: Object, required: true },
  time: { type: String, required: true },
});
const i18n = useI18nStore();
const kind = computed(() => notificationKind(props.notif.type));
// Los avisos antiguos solo están en español.
const text = computed(() => i18n.pick({ es: props.notif.content, en: props.notif.content_en }));
</script>

<style scoped>
.notif {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 68px;
  padding: 12px 14px;
  text-align: left;
  transition: background-color var(--os-dur-fast) var(--os-ease);
}
.notif:hover { background: var(--os-panel-raised); }
.notif__kind {
  position: absolute;
  right: -3px;
  bottom: -3px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 9999px;
  background: var(--os-panel-raised);
  box-shadow: 0 0 0 2px var(--os-panel);
}
.notif__dot { flex-shrink: 0; width: 9px; height: 9px; border-radius: 9999px; background: var(--os-blue); }
</style>
