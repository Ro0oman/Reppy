<template>
  <article class="os-card p-4 sm:p-6">
    <div class="flex items-center gap-3">
      <img :src="arenaImage(fight.battlefield)" alt="" width="40" height="40" loading="lazy" decoding="async" class="h-10 w-10 shrink-0 rounded-lg object-cover" @error="showDefaultArena" />
      <div class="min-w-0 flex-1">
        <h3 class="truncate font-semibold text-foreground">{{ title }}</h3>
        <p class="truncate text-sm text-muted">{{ [i18n.t(arenaNameKey(fight.battlefield)), !isLive && timeAgo(activity.created_at, i18n.locale)].filter(Boolean).join(' · ') }}</p>
      </div>
      <span v-if="isLive" class="os-chip os-chip--success tabular-nums"><i class="h-2 w-2 rounded-full bg-current"></i>{{ formatClock(secondsLeft) }}</span>
    </div>
    <Versus class="mt-4" :sides="sides" />
    <router-link :to="{ name: 'pvp', params: { lang: i18n.locale, id: fight.id } }" class="os-command os-command--secondary mt-4 w-full">
      {{ i18n.t(!isLive ? 'pvp_card_result' : isParticipant ? 'pvp_card_enter' : 'pvp_card_watch') }}
    </router-link>
  </article>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import Versus from '@/components/social/Versus.vue';
import { useCountdown } from '@/composables/useCountdown';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { formatClock } from '@/utils/duration';
import { arenaImage, arenaNameKey, showDefaultArena } from '@/utils/pvpArenas';
import { timeAgo } from '@/utils/timeAgo';
import { duelSides } from '@/utils/versus';

// Un duelo en el feed: en directo o ya terminado.
const props = defineProps({ activity: { type: Object, required: true } });
const i18n = useI18nStore();
const auth = useAuthStore();
const { secondsLeft, start } = useCountdown();

const fight = computed(() => ({ ...props.activity.pvp_data, challenger_avatar: props.activity.avatar_url }));
const isLive = computed(() => fight.value.status === 'active' && secondsLeft.value > 0);
const isParticipant = computed(() => [fight.value.challenger_id, fight.value.challenged_id].includes(auth.user?.id));
const sides = computed(() => duelSides(fight.value, i18n, auth.user?.id));
const title = computed(() => {
  if (isLive.value) return i18n.t('pvp_card_live');
  if (fight.value.status === 'active') return i18n.t('pvp_closing');
  const winner = sides.value.find((side) => side.won);
  return winner ? i18n.t('pvp_won_by', { name: winner.name }) : i18n.t('pvp_drawn');
});

onMounted(() => { if (fight.value.status === 'active') start(fight.value.seconds_left || 0); });
</script>
