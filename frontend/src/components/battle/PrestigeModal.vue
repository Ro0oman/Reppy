<template>
  <OsSheet :open="open" size="lg" :title="i18n.t('prestige_progress_title', { roman })" :subtitle="i18n.t('prestige_desc')" :dismissible="!busy" @close="open = false">
    <div v-if="!status" class="h-64 animate-pulse rounded-xl bg-[var(--os-panel-raised)]" :aria-label="i18n.t('prestige_loading')"></div>
    <div v-else class="space-y-6">
      <section v-for="part in parts" :key="part.id">
        <h3 class="os-section mb-2">{{ i18n.t(part.title) }}</h3>
        <ul class="space-y-2 text-sm text-muted">
          <li v-for="line in part.lines" :key="line.text" class="flex items-start gap-2.5">
            <component :is="line.icon" class="mt-0.5 h-4 w-4 shrink-0" :class="part.tone" />{{ line.text }}
          </li>
        </ul>
      </section>

      <fieldset v-if="status.relic_candidates.length" class="min-w-0">
        <legend class="os-section">{{ i18n.t('prestige_relic_title') }}</legend>
        <p class="mb-2 mt-1 text-sm text-muted">{{ i18n.t('prestige_relic_desc') }}</p>
        <div class="os-card os-rows max-h-72 overflow-y-auto px-3">
          <label v-for="item in relics" :key="item?.id ?? 'none'" class="flex min-h-[52px] cursor-pointer items-center gap-3 py-1.5 text-foreground">
            <input v-model="relic" type="radio" name="relic" :value="item?.id ?? null" class="h-4 w-4 shrink-0 accent-[var(--os-blue)]" />
            <template v-if="item"><span class="os-tile"><ItemVisual :item="item" small class="rounded-lg" /></span><span class="min-w-0 flex-1"><span class="block truncate">{{ item.name }}</span><span class="flex items-center gap-1.5 text-sm text-muted"><i class="os-rarity" :style="{ background: rarityColor(item.rarity) }"></i>{{ kindLabel(item) }}</span></span></template>
            <template v-else>{{ i18n.t('prestige_relic_none') }}</template>
          </label>
        </div>
      </fieldset>

      <label class="block text-sm text-muted">{{ i18n.t('prestige_confirm_label', { word: confirmWord }) }}
        <input v-model="typed" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" class="os-field mt-2 w-full" />
      </label>
    </div>
    <template #footer>
      <button type="button" class="os-command os-command--secondary" :disabled="busy" @click="open = false">{{ i18n.t('prestige_later') }}</button>
      <button type="button" class="os-command os-command--destructive flex-1" :disabled="busy || !canConfirm" @click="confirm">{{ i18n.t('prestige_cta') }}</button>
    </template>
  </OsSheet>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Check, Coins, Flame, Gift, HeartPulse, Tag, X } from 'lucide-vue-next';
import ItemVisual from '@/components/items/ItemVisual.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import { useCampaignStore } from '@/stores/campaign';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { celebrate } from '@/utils/celebrate';
import { kindLabel } from '@/utils/items';
import { rarityColor, rarityRank } from '@/utils/rarity';
import { toRoman, prestigeTier } from '@/utils/roman';

// Empezar la campaña de cero a cambio de ventajas para siempre. No se puede deshacer: hay que
// escribir la palabra antes de poder confirmar.
const emit = defineEmits(['prestiged']);
const campaign = useCampaignStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();

// Lo que cambia en cada vuelta: `prestige_mult` de hp (1,5) y de rewards (1,25) en
// backend/data/campaigns/main-campaign.json. Si cambian allí, cambiar aquí.
const HP_PER_LAP = 1.5;
const REWARDS_PER_LAP = 1.25;

const open = ref(false);
const busy = ref(false);
const relic = ref(null);
const typed = ref('');
const status = computed(() => campaign.prestigeStatus);
const lap = computed(() => status.value?.next_lap ?? ((campaign.run?.prestige_level || 0) + 1));
const roman = computed(() => toRoman(lap.value));
const confirmWord = computed(() => i18n.t('prestige_confirm_word'));
const canConfirm = computed(() => !!status.value?.eligible && typed.value.trim().toUpperCase() === confirmWord.value.toUpperCase());

// Lo mejor primero.
const relics = computed(() => [null, ...[...status.value.relic_candidates].sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity))]);
const parts = computed(() => {
  const { gain, lose } = status.value;
  return [
    { id: 'gain', title: 'prestige_section_gains', tone: 'text-[var(--os-success)]', lines: [
      { icon: Coins, text: i18n.t('prestige_gain_coins', { n: i18n.pct(gain.coin_bonus_pct, 0) }) },
      { icon: Gift, text: i18n.t('prestige_gain_start', { gems: i18n.n(gain.gems, 0) }) },
      { icon: Flame, text: i18n.t('prestige_gain_cosmetic', { tier: i18n.t(`prestige_tier_${prestigeTier(lap.value)}`), roman: roman.value }) },
      // Los apodos «Prestigio I … V» llegan hasta la quinta vuelta.
      { icon: Tag, text: lap.value <= 5 ? i18n.t('prestige_gain_title', { roman: roman.value }) : i18n.t('prestige_gain_no_title') },
    ] },
    { id: 'lose', title: 'prestige_section_lose', tone: 'text-[var(--os-danger)]', lines: [
      // Solo lo que se tiene de verdad (nada de «0 cofres»).
      ...['coins', 'gems', 'chests', 'gear', 'consumables'].filter((what) => lose[what] > 0).map((what) => ({ icon: X, text: i18n.tn(`prestige_lose_${what}`, lose[what]) })),
      { icon: X, text: i18n.t('prestige_resets') },
    ] },
    { id: 'keep', title: 'prestige_section_keeps', tone: 'text-muted', lines: [{ icon: Check, text: i18n.t('prestige_keeps') }] },
    { id: 'changes', title: 'prestige_section_changes', tone: 'text-muted', lines: [
      { icon: HeartPulse, text: i18n.t('prestige_next_hp', { n: i18n.n(HP_PER_LAP ** lap.value, 2) }) },
      { icon: Coins, text: i18n.t('prestige_next_rewards', { n: i18n.n(REWARDS_PER_LAP ** lap.value, 2) }) },
    ] },
  ];
});

const openModal = () => {
  relic.value = null;
  typed.value = '';
  open.value = true;
  campaign.fetchPrestigeStatus();
};
defineExpose({ openModal });

const confirm = async () => {
  if (!canConfirm.value || busy.value) return;
  busy.value = true;
  const { ok, body } = await campaign.prestige(relic.value);
  busy.value = false;
  if (!ok) return notifications.notify(body.message, 'error');
  open.value = false;
  celebrate();
  notifications.notify(i18n.t('prestige_done', { roman: toRoman(body.prestige_level) }), 'success');
  emit('prestiged', body.prestige_level);
};
</script>
