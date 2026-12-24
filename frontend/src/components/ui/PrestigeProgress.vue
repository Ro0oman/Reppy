<template>
  <section v-if="status && !(hideWhenEligible && status.eligible)" class="os-card p-4">
    <div class="flex items-center justify-between gap-3">
      <h2 class="flex items-center gap-2 font-semibold text-foreground"><Flame class="h-4 w-4 text-[var(--os-orange)]" />{{ i18n.t('prestige_progress_title', { roman }) }}</h2>
      <button v-if="status.eligible" type="button" class="os-command os-command--sm os-command--secondary" @click="modal.openModal()">{{ i18n.t('prestige_see') }}</button>
      <span v-else class="shrink-0 text-sm text-muted">{{ i18n.t('prestige_progress_either') }}</span>
    </div>
    <p v-if="status.eligible" class="mt-1 text-sm text-muted">{{ i18n.t('prestige_banner_desc', { roman }) }}</p>
    <div v-else class="mt-3 grid gap-3 sm:gap-6" :class="{ 'sm:grid-cols-2': rows.length > 1 }">
      <div v-for="row in rows" :key="row.id">
        <p class="flex justify-between text-sm text-muted"><span>{{ row.label }}</span><span class="tabular-nums">{{ row.value }} / {{ row.target }}</span></p>
        <div class="os-minibar mt-1.5"><i :style="{ width: `${Math.min(100, (row.value / row.target) * 100)}%` }"></i></div>
      </div>
    </div>
    <PrestigeModal v-if="!hideWhenEligible" ref="modal" @prestiged="onPrestiged" />
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { Flame } from 'lucide-vue-next';
import PrestigeModal from '@/components/battle/PrestigeModal.vue';
import { useCampaignStore } from '@/stores/campaign';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { toRoman } from '@/utils/roman';

// Cuánto falta para el próximo prestigio: nivel o campaña, lo que llegue antes.
// `hideWhenEligible`: en el panel, cuando ya se puede, lo anuncia PrestigeReadyBanner.
defineProps({ hideWhenEligible: { type: Boolean, default: false } });

const campaign = useCampaignStore();
const auth = useAuthStore();
const i18n = useI18nStore();
const modal = ref(null);
const status = computed(() => campaign.prestigeStatus);
const roman = computed(() => toRoman(status.value?.next_lap || 1));
const rows = computed(() => [
  { id: 'level', label: i18n.t('prestige_progress_level'), value: status.value.level, target: status.value.required_level },
  { id: 'campaign', label: i18n.t('prestige_progress_campaign'), value: status.value.campaign?.cleared, target: status.value.campaign?.total },
].filter((row) => row.target > 0));

function onPrestiged() {
  campaign.fetchPrestigeStatus();
  auth.fetchProfile(true);
}
onMounted(() => { if (!campaign.prestigeStatus) campaign.fetchPrestigeStatus(); });
</script>
