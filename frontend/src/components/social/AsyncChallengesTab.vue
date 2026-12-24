<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between gap-4">
      <p class="min-w-0 text-sm text-muted">{{ i18n.t('ch24_rules') }}</p>
      <button type="button" class="os-command os-command--sm shrink-0" @click="creating = true"><Plus class="h-4 w-4" />{{ i18n.t('ch24_new') }}</button>
    </div>

    <div v-if="loading" class="h-48 animate-pulse rounded-xl bg-[var(--os-panel)]" :aria-label="i18n.t('x_loading')"></div>
    <EmptyState v-else-if="failed" :icon="CloudOff" :title="i18n.t('pvp_load_failed')">
      <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
    </EmptyState>
    <EmptyState v-else-if="!shown.length" :icon="Target" :title="i18n.t('ch24_empty')" :text="i18n.t('ch24_empty_desc')" />

    <template v-else>
      <MatchList v-slot="{ item }" :title="i18n.t('pvp_incoming_challenges')" :items="received">
        <MatchRow :person="item.rival" :text="termsOf(item)">
          <button type="button" class="os-command os-command--sm" :disabled="acting === item.id" @click="answer(item, 'accept')">{{ i18n.t('ch24_accept') }}</button>
          <button type="button" class="os-command os-command--sm os-command--secondary" :disabled="acting === item.id" @click="answer(item, 'decline')">{{ i18n.t('pvp_decline') }}</button>
        </MatchRow>
      </MatchList>
      <MatchList v-slot="{ item }" :title="i18n.t('ch24_active')" :items="active" cards>
        <li class="os-card p-4">
          <Versus :sides="challengeSides(item, i18n, auth.user?.id)" />
          <p class="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[var(--os-line)] pt-3 text-sm text-muted">
            <span>{{ i18n.t('ch24_left', { time: formatHoursLeft(msLeft(item)) }) }}</span>
            <span class="flex items-center gap-2">{{ i18n.t('ch24_prize') }} <PriceTag :item="prizeOf(item)" class="font-semibold text-foreground" /></span>
          </p>
        </li>
      </MatchList>
      <MatchList v-slot="{ item }" :title="i18n.t('pvp_sent_challenges')" :items="sent">
        <MatchRow :person="item.rival" :text="termsOf(item)">
          <template #aside><button type="button" class="os-command os-command--sm os-command--quiet shrink-0" :disabled="acting === item.id" @click="answer(item, 'decline')">{{ i18n.t('pvp_cancel_short') }}</button></template>
        </MatchRow>
      </MatchList>
      <MatchList v-slot="{ item }" :title="i18n.t('pvp_history')" :items="finished">
        <MatchRow :person="item.rival" :text="[goalOf(item), timeAgo(item.resolved_at || item.expires_at, i18n.locale)].join(' · ')">
          <template #aside>
            <p class="shrink-0 text-right">
              <span class="block font-medium" :class="item.outcome === 'won' ? 'text-[var(--os-success)]' : 'text-foreground'">{{ i18n.t(`match_${item.outcome}`) }}</span>
              <span class="os-num block text-sm text-muted">{{ i18n.n(item.mine, 0) }} – {{ i18n.n(item.theirs, 0) }}</span>
            </p>
          </template>
        </MatchRow>
      </MatchList>
    </template>

    <NewChallengeSheet v-if="creating" @close="creating = false" @created="load" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useNow } from '@vueuse/core';
import axios from 'axios';
import { CloudOff, Plus, Target } from 'lucide-vue-next';
import PriceTag from '@/components/items/PriceTag.vue';
import EmptyState from '@/components/os/EmptyState.vue';
import MatchList from '@/components/social/MatchList.vue';
import MatchRow from '@/components/social/MatchRow.vue';
import NewChallengeSheet from '@/components/social/NewChallengeSheet.vue';
import Versus from '@/components/social/Versus.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { formatHoursLeft } from '@/utils/duration';
import { timeAgo } from '@/utils/timeAgo';
import { challengeSides } from '@/utils/versus';

const auth = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();

const challenges = ref([]);
const loading = ref(true);
const failed = ref(false);
const acting = ref(null);
const creating = ref(false);

/** Cada reto visto desde quien mira: su rival, lo que lleva cada uno y cómo ha acabado. */
const mine = computed(() => challenges.value.map((challenge) => {
  const isChallenger = challenge.challenger_id === auth.user?.id;
  const [first, second] = [
    { id: challenge.challenger_id, name: challenge.challenger_name, avatar: challenge.challenger_avatar, score: challenge.challenger_score },
    { id: challenge.challenged_id, name: challenge.challenged_name, avatar: challenge.challenged_avatar, score: challenge.challenged_score },
  ];
  const [me, other] = isChallenger ? [first, second] : [second, first];
  return { ...challenge, isChallenger, rival: other, mine: me.score, theirs: other.score, outcome: !challenge.winner_id ? 'draw' : challenge.winner_id === me.id ? 'won' : 'lost' };
}));
const received = computed(() => mine.value.filter((challenge) => challenge.status === 'pending' && !challenge.isChallenger));
const sent = computed(() => mine.value.filter((challenge) => challenge.status === 'pending' && challenge.isChallenger));
const active = computed(() => mine.value.filter((challenge) => challenge.status === 'active'));
const finished = computed(() => mine.value.filter((challenge) => challenge.status === 'finished'));
const shown = computed(() => [...received.value, ...sent.value, ...active.value, ...finished.value]);

const goalOf = (challenge) => i18n.t(challenge.goal_type === 'damage' ? 'ch24_goal_damage_n' : 'people_reps', { n: i18n.n(challenge.goal_value, 0) });
const prizeOf = (challenge) => ({ price: challenge.reward_coins, price_gems: challenge.reward_gems });
const termsOf = (challenge) => [goalOf(challenge), i18n.tn('reward_coins', challenge.reward_coins), i18n.tn('reward_gems', challenge.reward_gems)].join(' · ');

const now = useNow({ interval: 1000 });
const msLeft = (challenge) => Math.max(0, new Date(challenge.expires_at) - now.value);

const load = async () => {
  try {
    challenges.value = (await axios.get('/api/challenges')).data;
    failed.value = false;
  } catch (error) {
    console.error('[challenges] load failed', error);
    failed.value = challenges.value.length === 0;
  } finally {
    loading.value = false;
  }
};
// Al acabarse el tiempo de uno, el servidor decide quién gana: se vuelve a pedir la lista.
watch(() => active.value.filter((challenge) => msLeft(challenge) === 0).length, (over, before) => { if (over > before) load(); });

/** Acepta un reto recibido ('accept'), o lo rechaza o cancela uno enviado ('decline'). */
const answer = async (challenge, action) => {
  acting.value = challenge.id;
  try {
    await axios.post(`/api/challenges/${challenge.id}/${action}`);
    if (action === 'accept') notifications.notify(i18n.t('ch24_accepted'), 'success');
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('pvp_action_failed'), 'error');
  } finally {
    await load();
    acting.value = null;
  }
};

onMounted(load);
</script>
