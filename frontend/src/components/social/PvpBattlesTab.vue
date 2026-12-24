<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between gap-4">
      <p class="min-w-0 text-sm text-muted">{{ i18n.t('pvp_tab_text') }}</p>
      <button type="button" class="os-command os-command--sm shrink-0" @click="picking = true"><Plus class="h-4 w-4" />{{ i18n.t('pvp_new') }}</button>
    </div>

    <div v-if="loading" class="h-48 animate-pulse rounded-xl bg-[var(--os-panel)]" :aria-label="i18n.t('x_loading')"></div>
    <EmptyState v-else-if="failed && !fights.length" :icon="CloudOff" :title="i18n.t('pvp_load_failed')">
      <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
    </EmptyState>
    <EmptyState v-else-if="!fights.length" :icon="Swords" :title="i18n.t('pvp_no_fights')" :text="i18n.t('pvp_no_fights_desc')" />

    <template v-else>
      <MatchList v-slot="{ item }" :title="i18n.t('pvp_incoming_challenges')" :items="received">
        <MatchRow :person="item.rival" :text="termsOf(item)">
          <router-link :to="duelRoute(item)" class="os-command os-command--sm">{{ i18n.t('pvp_see_challenge') }}</router-link>
          <button type="button" class="os-command os-command--sm os-command--secondary" :disabled="acting === item.id" @click="close(item)">{{ i18n.t('pvp_decline') }}</button>
        </MatchRow>
      </MatchList>
      <MatchList v-slot="{ item }" :title="i18n.t('pvp_active_fights')" :items="active" cards>
        <li class="os-card p-4">
          <Versus :sides="duelSides(item, i18n, auth.user?.id)" />
          <router-link :to="duelRoute(item)" class="os-command mt-4 w-full">{{ i18n.t('pvp_card_enter') }}</router-link>
        </li>
      </MatchList>
      <MatchList v-slot="{ item }" :title="i18n.t('pvp_sent_challenges')" :items="sent">
        <MatchRow :person="item.rival" :text="termsOf(item)">
          <template #aside><button type="button" class="os-command os-command--sm os-command--quiet shrink-0" :disabled="acting === item.id" @click="close(item)">{{ i18n.t('pvp_cancel_short') }}</button></template>
        </MatchRow>
      </MatchList>
      <MatchList v-slot="{ item }" :title="i18n.t('pvp_history')" :items="finished">
        <li>
          <router-link :to="duelRoute(item)" class="flex min-h-[64px] items-center gap-3 px-4 py-2 transition-colors hover:bg-[var(--os-panel-raised)]">
            <UserAvatar :src="item.rival.avatar" :name="item.rival.name" class="h-10 w-10 shrink-0 rounded-full" />
            <span class="min-w-0 flex-1">
              <span class="block truncate font-medium text-foreground">{{ item.rival.name }}</span>
              <span class="block text-sm text-muted">{{ timeAgo(item.ended_at || item.created_at, i18n.locale) }}</span>
            </span>
            <span class="shrink-0 text-right">
              <span class="block font-medium" :class="item.outcome === 'won' ? 'text-[var(--os-success)]' : 'text-foreground'">{{ i18n.t(`match_${item.outcome}`) }}</span>
              <span class="os-num block text-sm text-muted">{{ i18n.n(item.mine, 0) }} – {{ i18n.n(item.theirs, 0) }}</span>
            </span>
            <ChevronRight class="h-4 w-4 shrink-0 text-muted" />
          </router-link>
        </li>
      </MatchList>
    </template>

    <OsSheet v-if="picking" :title="i18n.t('pvp_new')" @close="picking = false"><PeopleSearch @pick="choose" /></OsSheet>
    <PvpConfigModal v-if="rival" :target="rival" @close="rival = null" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import { ChevronRight, CloudOff, Plus, Swords } from 'lucide-vue-next';
import PvpConfigModal from '@/components/modals/PvpConfigModal.vue';
import EmptyState from '@/components/os/EmptyState.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import MatchList from '@/components/social/MatchList.vue';
import MatchRow from '@/components/social/MatchRow.vue';
import PeopleSearch from '@/components/social/PeopleSearch.vue';
import Versus from '@/components/social/Versus.vue';
import UserAvatar from '@/components/ui/UserAvatar.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { formatDuration } from '@/utils/duration';
import { arenaNameKey } from '@/utils/pvpArenas';
import { timeAgo } from '@/utils/timeAgo';
import { duelSides } from '@/utils/versus';

const auth = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();

const fights = ref([]);
const loading = ref(true);
const failed = ref(false);
const acting = ref(null); // id del reto que se está rechazando o cancelando
const picking = ref(false);
const rival = ref(null);

/** Cada duelo visto desde quien mira: su rival, lo que ha hecho cada uno y cómo ha acabado. */
const mine = computed(() => fights.value.map((fight) => {
  const isChallenger = fight.challenger_id === auth.user?.id;
  const [first, second] = [
    { id: fight.challenger_id, name: fight.challenger_name, avatar: fight.challenger_avatar, damage: fight.damage1 },
    { id: fight.challenged_id, name: fight.challenged_name, avatar: fight.challenged_avatar, damage: fight.damage2 },
  ];
  const [me, other] = isChallenger ? [first, second] : [second, first];
  return { ...fight, isChallenger, rival: other, mine: me.damage, theirs: other.damage, outcome: !fight.winner_id ? 'draw' : fight.winner_id === me.id ? 'won' : 'lost' };
}));
const received = computed(() => mine.value.filter((fight) => fight.status === 'pending' && !fight.isChallenger));
const sent = computed(() => mine.value.filter((fight) => fight.status === 'pending' && fight.isChallenger));
const active = computed(() => mine.value.filter((fight) => fight.status === 'active'));
const finished = computed(() => mine.value.filter((fight) => fight.status === 'completed'));

const termsOf = (fight) => [formatDuration(fight.time_limit), i18n.t('pvp_life_n', { n: i18n.n(fight.max_hp, 0) }), i18n.t(arenaNameKey(fight.battlefield))].join(' · ');
const duelRoute = (fight) => ({ name: 'pvp', params: { lang: i18n.locale, id: fight.id } });

const load = async () => {
  try {
    // Los rechazados y cancelados no se enseñan.
    fights.value = (await axios.get('/api/pvp/my-fights')).data.filter((fight) => ['pending', 'active', 'completed'].includes(fight.status));
    failed.value = false;
  } catch (error) {
    console.error('[duels] load failed', error);
    failed.value = true;
  } finally {
    loading.value = false;
  }
};

/** Rechaza un reto recibido o cancela uno enviado. */
const close = async (fight) => {
  acting.value = fight.id;
  try {
    await axios.post(`/api/pvp/${fight.id}/decline`);
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('pvp_action_failed'), 'error');
  } finally {
    await load();
    acting.value = null;
  }
};

const choose = (person) => {
  picking.value = false;
  rival.value = person;
};

onMounted(load);
</script>
