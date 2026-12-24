<template>
  <div class="os-page os-page--wide">
    <EmptyState v-if="!boss && failed" :icon="CloudOff" :title="i18n.t('battle_load_failed')">
      <button type="button" class="os-command os-command--secondary" @click="refresh">{{ i18n.t('x_retry') }}</button>
    </EmptyState>
    <EmptyState v-else-if="!boss && bossStore.activeBoss" :icon="Swords" :title="i18n.t('battle_no_boss')" />
    <div v-else-if="!boss" class="h-96 animate-pulse rounded-xl bg-[var(--os-panel)]"></div>
    <div v-else class="battle">
      <BattleScene ref="scene" :art="art" :name="boss.name" heading="h1" :defeated="defeated">
        <template #top>
          <span class="os-chip os-chip--scene tabular-nums"><Trophy class="h-3.5 w-3.5" />{{ rank ? i18n.t('battle_your_rank', { n: i18n.n(rank) }) : i18n.t('battle_rank_none') }}</span>
          <button v-if="online" type="button" class="os-chip os-chip--scene tabular-nums" @click="live.open()"><i class="os-rarity bg-[var(--os-success)]"></i>{{ i18n.tn('battle_online', online) }}</button>
        </template>
        <template #info><p v-if="taunt" class="mt-1 text-sm text-white/80">«{{ taunt }}»</p></template>
        <LifeBar :hp="boss.current_hp" :total="boss.total_hp" :mine="bossStore.activeBoss.personal_damage || 0" />
      </BattleScene>

      <div class="battle__side space-y-3">
        <section class="os-card space-y-4 p-4">
          <ExerciseSelector v-model="exercise" :max="4" @favorites="pickFavorite" />
          <RepsInput :exercise-type="exercise" :rates="power?.rates" :origin="() => scene?.getOrigin()" @updated="afterHit" />
        </section>
        <PlayerCard :power="power" />
        <QuickPotions class="pt-2" @activated="fetchPower" />
      </div>
      <nav class="os-card os-rows">
        <router-link :to="{ name: 'campaign-map', params: { lang: i18n.locale } }" class="link"><Map class="h-5 w-5 text-muted" /><span class="min-w-0 flex-1"><span class="flex items-center gap-2 font-medium text-foreground">{{ i18n.t('campaign_title') }}<NewBadge feature-key="campaign_v1" /></span><span class="block text-sm text-muted">{{ i18n.t('battle_campaign_hint') }}</span></span><ChevronRight class="h-5 w-5 text-muted" /></router-link>
        <button type="button" class="link" @click="sheet = true"><Gift class="h-5 w-5 text-muted" /><span class="min-w-0 flex-1 font-medium text-foreground">{{ i18n.t('boss_card_details') }}</span><ChevronRight class="h-5 w-5 text-muted" /></button>
      </nav>
      <BossSheet :open="sheet" :boss="boss" :next="bossStore.activeBoss.next_boss" @close="sheet = false" />
    </div>
    <LivePresence ref="live" modal-only />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { ChevronRight, CloudOff, Gift, Map, Swords, Trophy } from 'lucide-vue-next';
import BattleScene from '@/components/battle/BattleScene.vue';
import LifeBar from '@/components/battle/LifeBar.vue';
import NewBadge from '@/components/battle/NewBadge.vue';
import PlayerCard from '@/components/battle/PlayerCard.vue';
import QuickPotions from '@/components/battle/QuickPotions.vue';
import BossSheet from '@/components/boss/BossSheet.vue';
import EmptyState from '@/components/os/EmptyState.vue';
import ExerciseSelector from '@/components/training/ExerciseSelector.vue';
import RepsInput from '@/components/training/RepsInput.vue';
import LivePresence from '@/components/ui/LivePresence.vue';
import { useActiveBoosts } from '@/composables/useActiveBoosts';
import { useCombatPower } from '@/composables/useCombatPower';
import { useExerciseChoice } from '@/composables/useExerciseChoice';
import { useBadgesStore } from '@/stores/badges';
import { useBossStore } from '@/stores/boss';
import { useFeatureSeenStore } from '@/stores/featureSeen';
import { useI18nStore } from '@/stores/i18n';
import { useShopStore } from '@/stores/shop';
import { useSocketStore } from '@/stores/socket';
import { bossArt } from '@/utils/enemyArt';

// La batalla contra el jefe de la comunidad: cada serie que se registra es un golpe.
const i18n = useI18nStore();
const bossStore = useBossStore();
const socket = useSocketStore();
const badges = useBadgesStore();
const { power, fetchPower } = useCombatPower();
const { exercise, pickFavorite } = useExerciseChoice();
const { activeTypes } = useActiveBoosts();

const scene = ref(null);
const live = ref(null);
const sheet = ref(false);
const boss = computed(() => bossStore.activeBoss?.boss || null);
const art = computed(() => bossArt(boss.value));
const defeated = computed(() => !!boss.value && (boss.value.current_hp <= 0 || boss.value.status === 'defeated'));
const rank = computed(() => bossStore.activeBoss?.personal_rank);
const online = computed(() => socket.online.length);
// Lo que dice el jefe: solo está escrito en español. Cambia con cada petición: se queda la primera.
const taunt = ref('');
watch(() => boss.value?.name, () => { taunt.value = i18n.locale === 'es' && !defeated.value ? boss.value?.active_phrase || '' : ''; }, { immediate: true });

const failed = ref(false);
const load = (force) => bossStore.fetchActiveBoss(force).then(() => { failed.value = false; }, () => { failed.value = true; });
const refresh = () => load(true);
const afterHit = () => Promise.all([refresh(), fetchPower(), badges.fetchBadges(true)]);
// Al acabarse una poción cambia lo que se pega.
watch(activeTypes, (types, before) => { if (types.length < before.length) fetchPower(); });

let timer = null;
onMounted(() => {
  load();
  fetchPower();
  useShopStore().fetchInventory();
  useFeatureSeenStore().markSeen('battle_view');
  // La vida baja también con los golpes de otros.
  timer = setInterval(() => { if (!document.hidden) refresh(); }, 30000);
});
onUnmounted(() => clearInterval(timer));
</script>

<style scoped>
.battle { display: grid; gap: 12px; }
@media (min-width: 1024px) {
  .battle { grid-template: auto 1fr / minmax(0, 1.15fr) minmax(0, 1fr); align-items: start; gap: 20px; }
  .battle__side { grid-area: 1 / 2 / span 2; }
}
.link { display: flex; min-height: 60px; width: 100%; align-items: center; gap: 12px; padding: 10px 16px; text-align: left; }
</style>
