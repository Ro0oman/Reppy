<template>
  <OsSheet size="lg" :title="i18n.t('skilltree_title')" :subtitle="pointsLine" @close="store.closeModal()">
    <OsTabs v-model="branch" :tabs="tabs" :label="i18n.t('skilltree_title')" class="mb-5" />

    <!-- Cada habilidad abre la siguiente: la línea las une -->
    <ol v-if="perks.length" class="min-h-[34rem]">
      <li v-for="(perk, i) in perks" :key="perk.id" class="perk" :class="{ 'perk--last': i === perks.length - 1, 'perk--on': perk.rank > 0 }">
        <span class="os-tile perk__icon"><component :is="perk.unlocked ? ICONS[perk.id] : Lock" class="h-5 w-5" /></span>
        <div class="min-w-0 flex-1 pb-6">
          <div class="flex items-start gap-3">
            <div class="min-w-0 flex-1">
              <h3 class="font-semibold" :class="perk.unlocked ? 'text-foreground' : 'text-muted'">{{ i18n.t(`perk_${perk.id}_name`) }}</h3>
              <p class="mt-1 flex items-center gap-1" role="img" :aria-label="i18n.t('skilltree_level', { n: perk.rank, max: perk.maxRank })">
                <i v-for="n in perk.maxRank" :key="n" class="h-1.5 w-5 rounded-full" :class="n <= perk.rank ? 'bg-primary-500' : 'bg-[var(--os-line-strong)]'"></i>
              </p>
            </div>
            <span v-if="perk.rank >= perk.maxRank" class="os-chip os-chip--success shrink-0"><Check class="h-3.5 w-3.5" />{{ i18n.t('skilltree_maxed') }}</span>
            <button v-else-if="perk.unlocked && store.skillPoints > 0" type="button" class="os-command os-command--sm shrink-0" :disabled="!!store.upgrading" :aria-label="`${i18n.t('skilltree_upgrade')}: ${i18n.t(`perk_${perk.id}_name`)}`" @click="upgrade(perk)">{{ i18n.t('skilltree_upgrade') }}</button>
          </div>
          <p class="mt-1.5 text-sm text-muted">{{ i18n.t(`perk_${perk.id}_desc`) }}</p>
          <p class="mt-1 flex flex-wrap gap-x-1.5 text-sm tabular-nums">
            <span v-if="perk.rank > 0" class="text-foreground">{{ i18n.t('skilltree_now', { effect: effect(perk, perk.rank) }) }}</span>
            <span v-if="perk.rank < perk.maxRank" class="text-muted">{{ i18n.t('skilltree_next', { effect: effect(perk, perk.rank + 1) }) }}</span>
          </p>
          <p v-if="!perk.unlocked" class="mt-1 text-sm text-muted">{{ i18n.t('skilltree_requires', { perk: i18n.t(`perk_${perk.requires.perk}_name`), rank: perk.requires.rank }) }}</p>
        </div>
      </li>
    </ol>
    <div v-else class="h-64 animate-pulse rounded-lg bg-[var(--os-panel)]" aria-hidden="true"></div>
  </OsSheet>
</template>

<script setup>
// El árbol de habilidades: un punto por nivel, cuatro ramas.
import { computed, ref } from 'vue';
import {
  CalendarCheck, Check, Clover, Coins, Crosshair, FlaskConical, Gem, Gift, GraduationCap, HandCoins,
  Lock, Package, Skull, Sparkles, Sword, Target, TrendingUp, Zap,
} from 'lucide-vue-next';
import OsSheet from '@/components/os/OsSheet.vue';
import OsTabs from '@/components/os/OsTabs.vue';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useSkillTreeStore } from '@/stores/skilltree';

const store = useSkillTreeStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();

const BRANCHES = ['war', 'gold', 'vigor', 'wisdom'];
const ICONS = {
  power: Sword, crit_chance: Target, crit_damage: Zap, weakness_hunter: Crosshair, execution: Skull,
  coin_gain: Coins, coin_flat: HandCoins, chest_bounty: Gift, gem_vein: Gem,
  potion_master: FlaskConical, chest_luck: Clover, daily_blessing: CalendarCheck, ascension: TrendingUp,
  scholar: GraduationCap, treasure: Package, mentor: Sparkles,
};

const branch = ref('war');
const tabs = computed(() => BRANCHES.map((id) => ({ id, label: i18n.t(`branch_${id}`) })));
const perks = computed(() => store.perks.filter((perk) => perk.branch === branch.value).sort((a, b) => a.tier - b.tier));
const pointsLine = computed(() => (store.skillPoints > 0 ? i18n.tn('skilltree_points_available', store.skillPoints) : i18n.t('skilltree_no_points')));

/** «+8 %», «+0,3», «+1»: lo que da la habilidad con ese nivel. */
const PLAIN = ['crit_mult', 'coin_flat', 'levelup_points'];
const effect = (perk, rank) => {
  const value = perk.perRank * rank;
  if (PLAIN.includes(perk.kind)) return `+${i18n.n(value, 2)}`;
  return `+${i18n.pct(perk.kind === 'crit_chance' ? value : value * 100)}`;
};

const upgrade = async (perk) => {
  const { ok, code } = await store.upgrade(perk.id);
  if (ok) notifications.notify(i18n.t('skilltree_upgraded', { perk: i18n.t(`perk_${perk.id}_name`) }), 'success');
  else notifications.notify(i18n.t(code === 'NO_POINTS' ? 'skilltree_no_points' : 'dash_update_failed'), 'error');
};
</script>

<style scoped>
.perk { position: relative; display: flex; gap: 14px; }
.perk:not(.perk--last)::before { content: ''; position: absolute; left: 19px; top: 40px; bottom: 0; width: 2px; background: var(--os-line-strong); }
.perk--on:not(.perk--last)::before { background: var(--os-blue); }
.perk__icon { color: var(--os-muted); }
.perk--on .perk__icon { background: color-mix(in srgb, var(--os-blue) 18%, transparent); color: var(--os-blue); }
</style>
