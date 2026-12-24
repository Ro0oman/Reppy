<template>
  <BattleScene v-if="boss" ref="scene" :art="art" :name="boss.name" :defeated="defeated" :animated="false">
    <template #top><span class="os-chip os-chip--scene">{{ i18n.t(defeated ? 'boss_card_defeated' : 'boss_card_current') }}</span></template>
    <template #info>
      <p v-if="!defeated" class="mt-0.5 text-sm text-white/80">{{ today ? i18n.t('boss_today', { n: i18n.n(today, 0) }) : i18n.t('boss_today_none') }}</p>
    </template>

    <LifeBar :hp="boss.current_hp" :total="boss.total_hp" :mine="mine" />
    <div v-if="power" class="mt-1 flex flex-wrap items-center justify-between gap-x-3">
      <HitButton :power="power" />
      <BattleActiveBuffs />
    </div>
    <div class="mt-3 grid gap-2 sm:grid-cols-2">
      <button v-if="canClaim" type="button" class="os-command os-command--success sm:col-span-2" :disabled="claiming" @click="claim"><Gift class="h-5 w-5" />{{ i18n.t('boss_claim_loot') }}</button>
      <router-link :to="{ name: 'battle', params: { lang: i18n.locale } }" class="os-command" :class="{ 'os-command--secondary': canClaim }">{{ i18n.t('boss_go_battle') }}</router-link>
      <button type="button" class="os-command os-command--secondary" @click="sheet = true">{{ i18n.t('boss_card_details') }}</button>
    </div>
    <BossSheet :open="sheet" :boss="boss" :next="bossStore.activeBoss?.next_boss" @close="sheet = false" />
  </BattleScene>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import axios from 'axios';
import { Gift } from 'lucide-vue-next';
import BattleActiveBuffs from '@/components/battle/BattleActiveBuffs.vue';
import BattleScene from '@/components/battle/BattleScene.vue';
import HitButton from '@/components/battle/HitButton.vue';
import LifeBar from '@/components/battle/LifeBar.vue';
import BossSheet from '@/components/boss/BossSheet.vue';
import { useBossStore } from '@/stores/boss';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { bossArt } from '@/utils/enemyArt';

// El jefe de la comunidad en el panel: cómo va, lo que has puesto tú y la entrada a la batalla.
defineProps({ power: { type: Object, default: null } }); // `combatPower` de GET /api/reps/stats

const i18n = useI18nStore();
const bossStore = useBossStore();
const notifications = useNotificationStore();

const boss = computed(() => bossStore.activeBoss?.boss || null);
const art = computed(() => bossArt(boss.value));
const today = computed(() => bossStore.activeBoss?.daily_damage || 0);
const mine = computed(() => bossStore.activeBoss?.personal_damage || 0);
const defeated = computed(() => !!boss.value && (boss.value.current_hp <= 0 || boss.value.status === 'defeated'));
const canClaim = computed(() => defeated.value && mine.value > 0 && (bossStore.activeBoss?.chests_claimed || 0) < 1);

const sheet = ref(false);
const claiming = ref(false);
const refresh = () => bossStore.fetchActiveBoss(true).catch(() => {});
const claim = async () => {
  claiming.value = true;
  try {
    const { data } = await axios.post(`/api/boss/claim-chest/${boss.value.id}`);
    notifications.notify(data.message, 'success');
    await refresh();
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('dash_update_failed'), 'error');
  } finally {
    claiming.value = false;
  }
};

// La vida baja también con los golpes de otros: se refresca mientras se mira.
let timer = null;
onMounted(() => {
  refresh();
  timer = setInterval(() => { if (!document.hidden) refresh(); }, 30000);
});
onUnmounted(() => clearInterval(timer));

const scene = ref(null);
defineExpose({ refresh, getOrigin: () => scene.value?.getOrigin() });
</script>
