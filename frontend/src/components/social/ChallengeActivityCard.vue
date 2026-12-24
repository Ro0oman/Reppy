<template>
  <article class="os-card p-4 sm:p-6">
    <div class="flex items-center gap-3">
      <span class="os-tile"><Target class="h-5 w-5" /></span>
      <div class="min-w-0 flex-1">
        <h3 class="truncate font-semibold text-foreground">{{ title }}</h3>
        <p class="text-sm text-muted">{{ isActive ? i18n.t('ch24_left', { time: formatHoursLeft(new Date(challenge.expires_at) - now) }) : timeAgo(activity.created_at, i18n.locale) }}</p>
      </div>
      <button v-if="!isActive" type="button" class="os-iconbtn" :disabled="generating" :aria-label="i18n.t('ch24_share')" @click="sharing = true"><Share2 class="h-5 w-5" /></button>
    </div>
    <Versus class="mt-4" :sides="sides" />
    <p class="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--os-line)] pt-3 text-sm text-muted">
      {{ i18n.t(isActive ? 'ch24_prize_for' : winner ? 'ch24_prize' : 'ch24_no_prize') }}
      <PriceTag v-if="isActive || winner" :item="{ price: challenge.reward_coins, price_gems: challenge.reward_gems }" class="font-semibold text-foreground" />
    </p>

    <OsSheet v-if="sharing" size="sm" :title="i18n.t('ch24_share')" @close="sharing = false">
      <ul class="os-rows">
        <li v-for="format in FORMATS" :key="format.id">
          <button type="button" class="flex min-h-[60px] w-full items-center gap-3 text-left" @click="send(format.id)">
            <component :is="format.icon" class="h-5 w-5 text-muted" />
            <span class="flex-1 font-medium text-foreground">{{ i18n.t(format.label) }}</span>
            <span class="text-sm tabular-nums text-muted">{{ format.ratio }}</span>
          </button>
        </li>
      </ul>
    </OsSheet>
  </article>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useNow } from '@vueuse/core';
import { Share2, Smartphone, Square, Target } from 'lucide-vue-next';
import PriceTag from '@/components/items/PriceTag.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import Versus from '@/components/social/Versus.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { formatHoursLeft } from '@/utils/duration';
import { ARENAS, arenaImage } from '@/utils/pvpArenas';
import { timeAgo } from '@/utils/timeAgo';
import { challengeSides } from '@/utils/versus';

// Un reto de 24 horas en el feed: en marcha o ya decidido.
const props = defineProps({ activity: { type: Object, required: true } });
const auth = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const FORMATS = [
  { id: 'story', label: 'share_story', ratio: '9:16', icon: Smartphone },
  { id: 'square', label: 'share_square', ratio: '1:1', icon: Square },
];

const challenge = computed(() => props.activity.pvp_data);
const isActive = computed(() => challenge.value.status === 'active');
const sides = computed(() => challengeSides(challenge.value, i18n, auth.user?.id));
const winner = computed(() => sides.value.find((side) => side.won));
const title = computed(() => {
  if (isActive.value) return i18n.t('ch24_title');
  return winner.value ? i18n.t('ch24_won_by', { name: winner.value.name }) : i18n.t('ch24_drawn');
});
const now = useNow({ interval: 30000 });

const sharing = ref(false); // eligiendo el formato
const generating = ref(false);
const send = async (format) => {
  sharing.value = false;
  generating.value = true;
  try {
    const { shareChallenge } = await import('@/share/challenge');
    // Siempre la misma arena de fondo para el mismo reto.
    await shareChallenge(challenge.value, format, arenaImage(ARENAS[challenge.value.id % ARENAS.length]));
  } catch (error) {
    console.error('[24 h] share failed', error);
    notifications.notify(i18n.t('share_image_failed'), 'error');
  } finally {
    generating.value = false;
  }
};
</script>
