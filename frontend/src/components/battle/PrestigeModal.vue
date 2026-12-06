<template>
  <transition name="fade">
    <div v-if="open" class="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      @click.self="close">
      <div class="max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-3xl border border-amber-500/30 bg-gradient-to-b from-[#1a120b] to-[#0b0705] text-center shadow-2xl">
        <div class="px-6 py-6">
          <div class="mb-2 text-5xl">👑</div>
          <h3 class="bg-gradient-to-b from-amber-200 to-orange-500 bg-clip-text text-xl font-black uppercase tracking-tight text-transparent">
            {{ i18n.t('prestige_title') }}
          </h3>
          <p class="mt-2 text-sm text-white/60">{{ i18n.t('prestige_desc') }}</p>

          <p class="mt-3 text-xs font-bold uppercase tracking-widest text-amber-300">{{ i18n.t('prestige_modal_lap', { n: roman }) }}</p>

          <p v-if="!status" class="mt-4 text-xs text-white/50">{{ i18n.t('prestige_loading') }}</p>
          <template v-else>
            <div class="mt-3 rounded-2xl border border-red-500/30 bg-red-500/5 px-4 py-3 text-left">
              <p class="mb-1 text-[11px] font-bold uppercase tracking-wider text-red-300/80">{{ i18n.t('prestige_section_lose') }}</p>
              <p v-for="line in loseLines" :key="line" class="text-[12px] text-white/80">✖ {{ line }}</p>
              <p class="mt-1 text-[12px] text-white/50">♻️ {{ i18n.t('prestige_resets') }}</p>
              <p class="mt-1 text-[12px] text-emerald-300/80">✔ {{ i18n.t('prestige_keeps') }}</p>
            </div>

            <div v-if="status.relic_candidates.length" class="mt-3 rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-left">
              <p class="text-[11px] font-bold uppercase tracking-wider text-white/40">{{ i18n.t('prestige_relic_title') }}</p>
              <p class="mb-2 text-[12px] text-white/60">{{ i18n.t('prestige_relic_desc') }}</p>
              <div class="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
                <button type="button" @click="relic = null"
                  :class="['rounded-lg border px-2 py-1 text-[11px] font-bold', relic === null ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-white/10 text-white/50']">
                  {{ i18n.t('prestige_relic_none') }}
                </button>
                <button v-for="g in status.relic_candidates" :key="g.id" type="button" @click="relic = g.id"
                  :class="['rounded-lg border px-2 py-1 text-[11px] font-bold', relic === g.id ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-white/10 text-white/60']">
                  {{ g.name }}
                </button>
              </div>
            </div>

            <div class="mt-3 rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-left">
              <p class="mb-1 text-[11px] font-bold uppercase tracking-wider text-white/40">{{ i18n.t('prestige_section_changes') }}</p>
              <p class="text-[12px] text-white/70">🔺 {{ i18n.t('prestige_next_hp', { n: hpMult }) }}</p>
              <p class="mt-1 text-[12px] text-white/70">💰 {{ i18n.t('prestige_next_rewards', { n: rewardMult }) }}</p>
            </div>

            <div class="mt-3 rounded-2xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-left">
              <p class="mb-1 text-[11px] font-bold uppercase tracking-wider text-amber-300/70">{{ i18n.t('prestige_section_gains') }}</p>
              <p class="text-[12px] text-white/80">🏷️ {{ titleLine }}</p>
              <p class="mt-1 text-[12px] text-white/80">🪙 {{ i18n.t('prestige_gain_coins', { n: status.gain.coin_bonus_pct }) }}</p>
              <p class="mt-1 text-[12px] text-white/80">🎁 {{ i18n.t('prestige_gain_start', { gems: status.gain.gems }) }}</p>
              <p class="mt-1 text-[12px] text-white/80">🔥 {{ i18n.t('prestige_gain_cosmetic', { tier: tierName, roman }) }}</p>
            </div>

            <label class="mt-3 block text-left text-[11px] font-bold text-white/60">
              {{ i18n.t('prestige_confirm_label', { word: confirmWord }) }}
              <input v-model="typed" type="text" autocomplete="off" autocapitalize="characters"
                class="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm font-black uppercase tracking-widest text-white outline-none focus:border-amber-400" />
            </label>
          </template>

          <button type="button" @click="onPrestige" :disabled="busy || !canConfirm"
            class="mt-5 w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 font-black uppercase tracking-wide text-white transition-all active:scale-95 disabled:opacity-50">
            {{ i18n.t('prestige_cta') }}
          </button>
          <button type="button" @click="close" class="mt-2 w-full py-1.5 text-xs font-bold text-white/40 hover:text-white/70">
            {{ i18n.t('prestige_later') }}
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useCampaignStore } from '@/stores/campaign';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { toRoman, prestigeTier } from '@/utils/roman';

const campaign = useCampaignStore();
const i18n = useI18nStore();
const notify = useNotificationStore();

// Multiplicadores por vuelta: reflejan `prestige_mult` de hp (1,5) y de rewards (1,25) en
// backend/data/campaigns/main-campaign.json. Si cambian allí, cambiar aquí.
const HP_PER_LAP = 1.5;
const REWARDS_PER_LAP = 1.25;
const status = computed(() => campaign.prestigeStatus);
const next = computed(() => status.value?.next_lap ?? ((campaign.run?.prestige_level || 0) + 1));
const relic = ref(null);
const typed = ref('');
const confirmWord = computed(() => i18n.t('prestige_confirm_word'));
const canConfirm = computed(() => !!status.value?.eligible
  && typed.value.trim().toUpperCase() === confirmWord.value.toUpperCase());
// Solo se listan las pérdidas que existen de verdad (no «0 cofres»).
const loseLines = computed(() => {
  const l = status.value?.lose;
  if (!l) return [];
  const out = [];
  if (l.coins) out.push(i18n.t('prestige_lose_coins', { n: Number(l.coins).toLocaleString(i18n.locale === 'en' ? 'en' : 'es') }));
  if (l.gems) out.push(i18n.t('prestige_lose_gems', { n: l.gems }));
  if (l.chests) out.push(i18n.t('prestige_lose_chests', { n: l.chests }));
  if (l.gear) out.push(i18n.t('prestige_lose_gear', { n: l.gear }));
  if (l.consumables) out.push(i18n.t('prestige_lose_consumables', { n: l.consumables }));
  return out;
});
const roman = computed(() => toRoman(next.value));
const fmt = (n) => Number(n.toFixed(2)).toLocaleString(i18n.locale === 'en' ? 'en' : 'es');
const hpMult = computed(() => fmt(Math.pow(HP_PER_LAP, next.value)));
const rewardMult = computed(() => fmt(Math.pow(REWARDS_PER_LAP, next.value)));
const tierName = computed(() => i18n.t(`prestige_tier_${prestigeTier(next.value)}`));
// Los títulos «Prestigio I … V» existen hasta la quinta vuelta; después solo crece el número.
const titleLine = computed(() => (next.value <= 5
  ? i18n.t('prestige_gain_title', { roman: roman.value })
  : i18n.t('prestige_gain_no_title')));

const open = ref(false);
const busy = ref(false);
const emit = defineEmits(['prestiged']);

async function openModal() {
  relic.value = null;
  typed.value = '';
  open.value = true;
  await campaign.fetchPrestigeStatus();
}
function close() { open.value = false; }

async function onPrestige() {
  if (!canConfirm.value || busy.value) return;
  busy.value = true;
  const { ok, body } = await campaign.prestige(relic.value);
  busy.value = false;
  if (ok) {
    notify.notify(`${i18n.t('prestige_done')} ${body.prestige_level}`, 'success');
    open.value = false;
    emit('prestiged', body.prestige_level);
  } else {
    notify.notify(body.message || 'Error', 'error');
  }
}

defineExpose({ openModal });
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
