<template>
  <div v-if="status && !(hideWhenEligible && status.eligible)"
    class="rounded-2xl border border-orange-500/25 bg-orange-500/[0.04] p-3">
    <div class="flex items-center justify-between gap-2">
      <p class="flex items-center gap-1.5 text-xs font-bold text-orange-300">
        <Flame class="h-3.5 w-3.5" aria-hidden="true" />
        {{ i18n.t('prestige_progress_title', { roman }) }}
      </p>
      <button v-if="status.eligible" type="button" @click="modal?.openModal()"
        class="rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1 text-[11px] font-black uppercase tracking-wide text-white active:scale-95">
        {{ i18n.t('prestige_cta') }}
      </button>
      <span v-else class="text-[10px] text-muted/70">{{ i18n.t('prestige_progress_either') }}</span>
    </div>

    <div v-if="!status.eligible" class="mt-2 space-y-1.5">
      <div v-for="row in rows" :key="row.key">
        <div class="flex justify-between text-[11px] tabular-nums text-muted">
          <span>{{ row.label }}</span><span>{{ row.value }} / {{ row.target }}</span>
        </div>
        <div class="mt-0.5 h-1.5 overflow-hidden rounded-full bg-foreground/10">
          <div class="h-full rounded-full bg-orange-400 transition-all duration-700" :style="{ width: row.pct + '%' }"></div>
        </div>
      </div>
    </div>
    <p v-else class="mt-1 text-[11px] text-muted">{{ i18n.t('prestige_banner_desc', { roman }) }}</p>

    <PrestigeModal v-if="!hideWhenEligible" ref="modal" @prestiged="onPrestiged" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { Flame } from 'lucide-vue-next';
import PrestigeModal from '@/components/battle/PrestigeModal.vue';
import { useCampaignStore } from '@/stores/campaign';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { toRoman } from '@/utils/roman';

// Cuánto le falta al usuario para su próximo prestigio: nivel o campaña, lo que llegue antes.
// `hideWhenEligible`: en el dashboard, cuando ya puede, se encarga el aviso grande.
defineProps({ hideWhenEligible: { type: Boolean, default: false } });

const campaign = useCampaignStore();
const auth = useAuthStore();
const i18n = useI18nStore();
const modal = ref(null);
const status = computed(() => campaign.prestigeStatus);
const roman = computed(() => toRoman(status.value?.next_lap || 1));
const pct = (v, t) => (t > 0 ? Math.min(100, Math.round((v / t) * 100)) : 0);
const rows = computed(() => {
  const s = status.value;
  if (!s) return [];
  const out = [{ key: 'level', label: i18n.t('prestige_progress_level'), value: s.level, target: s.required_level, pct: pct(s.level, s.required_level) }];
  if (s.campaign?.total) out.push({ key: 'campaign', label: i18n.t('prestige_progress_campaign'), value: s.campaign.cleared, target: s.campaign.total, pct: pct(s.campaign.cleared, s.campaign.total) });
  return out;
});

function onPrestiged() {
  campaign.fetchPrestigeStatus();
  auth.fetchProfile(true);
}
onMounted(() => { if (!campaign.prestigeStatus) campaign.fetchPrestigeStatus(); });
</script>
