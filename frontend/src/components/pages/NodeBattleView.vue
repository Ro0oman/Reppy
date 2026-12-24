<template>
  <div class="os-page os-page--wide">
    <button type="button" class="os-command os-command--sm os-command--quiet -mb-2 self-start !px-0" @click="toMap"><ChevronLeft class="h-5 w-5" />{{ i18n.t('campaign_back_to_map') }}</button>
    <div v-if="!engaged" class="h-96 animate-pulse rounded-xl bg-[var(--os-panel)]"></div>
    <div v-else class="battle">
      <div class="space-y-3">
        <BattleScene ref="scene" :art="art" :name="name" :theme="engaged.node.theme" :defeated="!!victory" heading="h1">
          <template #top>
            <span class="os-chip os-chip--scene">{{ i18n.t(`enemy_family_${engaged.enemy.family}`) }}</span>
            <span v-if="progress.pack_count > 1" class="os-chip os-chip--scene tabular-nums">{{ i18n.t('campaign_pack', { n: Math.min(progress.kills + 1, progress.pack_count), total: progress.pack_count }) }}</span>
          </template>
          <LifeBar :hp="progress.current_hp" :total="progress.total_hp" />
        </BattleScene>
        <EnemyTraits :enemy="engaged.enemy" :weakness-bonus="engaged.weakness_bonus" />
      </div>

      <div class="space-y-3">
        <section class="os-card space-y-4 p-4">
          <ExerciseSelector v-model="exercise" :max="4" @favorites="pickFavorite" />
          <RepsInput :exercise-type="exercise" :rates="engaged.rates" :enemy="engaged.enemy" :origin="() => scene?.getOrigin()" @updated="afterHit" />
        </section>
        <PlayerCard :power="power" />
        <QuickPotions class="pt-2" @activated="refresh" />
      </div>
    </div>
    <VictorySheet :victory="victory" @close="toMap" />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ChevronLeft } from 'lucide-vue-next';
import BattleScene from '@/components/battle/BattleScene.vue';
import EnemyTraits from '@/components/battle/EnemyTraits.vue';
import LifeBar from '@/components/battle/LifeBar.vue';
import PlayerCard from '@/components/battle/PlayerCard.vue';
import QuickPotions from '@/components/battle/QuickPotions.vue';
import VictorySheet from '@/components/battle/VictorySheet.vue';
import ExerciseSelector from '@/components/training/ExerciseSelector.vue';
import RepsInput from '@/components/training/RepsInput.vue';
import { useActiveBoosts } from '@/composables/useActiveBoosts';
import { chestName } from '@/composables/useChests';
import { useCombatPower } from '@/composables/useCombatPower';
import { useExerciseChoice } from '@/composables/useExerciseChoice';
import { useCampaignStore } from '@/stores/campaign';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useShopStore } from '@/stores/shop';
import { celebrate } from '@/utils/celebrate';
import { enemyArt } from '@/utils/enemyArt';

// La batalla contra un enemigo de la campaña, que solo es de la persona.
const router = useRouter();
const campaign = useCampaignStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const { power, fetchPower } = useCombatPower();
const { exercise, pickFavorite } = useExerciseChoice();
const { activeTypes } = useActiveBoosts();

const scene = ref(null);
const victory = ref(null);
const engaged = computed(() => campaign.engaged);
const progress = computed(() => engaged.value.progress);
const art = computed(() => enemyArt(engaged.value.enemy));
const name = computed(() => i18n.pick(engaged.value.enemy.name));

const toMap = () => router.push({ name: 'campaign-map', params: { lang: i18n.locale } });
const refresh = () => Promise.all([campaign.fetchStatus(true), fetchPower()]);

/** Lo que ha soltado el enemigo y, si el nodo está superado, su recompensa. */
const lootOf = ({ loot, nodeReward }) => {
  const coins = (loot?.coins || 0) + (nodeReward?.coins || 0);
  return [
    coins && { id: 'coins', label: i18n.t('replog_coins', { n: i18n.n(coins, 0) }) },
    loot?.item && { id: 'item', label: loot.item.name, item: loot.item },
    loot?.chest && { id: 'chest', label: chestName('normal') },
  ].filter(Boolean);
};

const afterHit = async ({ campaign: result }) => {
  if (!result) return refresh();
  campaign.applyLoggedResult(result);
  if (result.cleared) {
    celebrate();
    victory.value = { name: name.value, icon: art.value.icon, loot: lootOf(result) };
    return;
  }
  if (result.killed) {
    notifications.notify([i18n.t('campaign_enemy_down'), ...lootOf(result).map(({ label }) => label)].join(' · '), 'success');
  }
  await refresh(); // la serie sube los atributos, y con ellos el siguiente golpe
};
// Al acabarse una poción cambia lo que se pega.
watch(activeTypes, (types, before) => { if (types.length < before.length) refresh(); });

onMounted(async () => {
  useShopStore().fetchInventory();
  await refresh();
  if (!campaign.engaged) toMap(); // sin enemigo elegido, a elegir uno
});
// El derrotado ya no es el objetivo: al volver no debe seguir aquí.
onBeforeUnmount(() => { if (victory.value) campaign.engaged = null; });
</script>

<style scoped>
.battle { display: grid; gap: 12px; }
@media (min-width: 1024px) { .battle { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); align-items: start; gap: 20px; } }
</style>
