<template>
  <transition name="fade">
    <div v-if="open" class="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      @click.self="close">
      <div class="w-full max-w-sm overflow-hidden rounded-3xl border border-amber-500/30 bg-gradient-to-b from-[#1a120b] to-[#0b0705] text-center shadow-2xl">
        <div class="px-6 py-6">
          <div class="mb-2 text-5xl">👑</div>
          <h3 class="bg-gradient-to-b from-amber-200 to-orange-500 bg-clip-text text-xl font-black uppercase tracking-tight text-transparent">
            {{ i18n.t('prestige_title') }}
          </h3>
          <p class="mt-2 text-sm text-white/60">{{ i18n.t('prestige_desc') }}</p>

          <p class="mt-3 text-xs font-bold uppercase tracking-widest text-amber-300">{{ i18n.t('prestige_modal_lap', { n: roman }) }}</p>

          <div class="mt-3 rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-left">
            <p class="mb-1 text-[11px] font-bold uppercase tracking-wider text-white/40">{{ i18n.t('prestige_section_changes') }}</p>
            <p class="text-[12px] text-white/70">🔺 {{ i18n.t('prestige_next_hp', { n: hpMult }) }}</p>
            <p class="mt-1 text-[12px] text-white/70">💰 {{ i18n.t('prestige_next_rewards', { n: rewardMult }) }}</p>
            <p class="mt-1 text-[12px] text-white/70">♻️ {{ i18n.t('prestige_resets') }}</p>
            <p class="mt-1 text-[12px] text-white/70">📖 {{ i18n.t('prestige_keeps') }}</p>
          </div>

          <div class="mt-3 rounded-2xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-left">
            <p class="mb-1 text-[11px] font-bold uppercase tracking-wider text-amber-300/70">{{ i18n.t('prestige_section_gains') }}</p>
            <p class="text-[12px] text-white/80">🏷️ {{ titleLine }}</p>
            <p class="mt-1 text-[12px] text-white/80">🔥 {{ i18n.t('prestige_gain_cosmetic', { tier: tierName, roman }) }}</p>
          </div>

          <button type="button" @click="onPrestige" :disabled="busy"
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
const next = computed(() => (campaign.run?.prestige_level || 0) + 1);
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

function openModal() { open.value = true; }
function close() { open.value = false; }

async function onPrestige() {
  busy.value = true;
  const { ok, body } = await campaign.prestige();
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
