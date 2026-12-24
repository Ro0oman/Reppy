<template>
  <section v-if="visible" class="os-card os-card--accent relative flex items-start gap-3 p-4 pr-12">
    <Flame class="mt-0.5 h-5 w-5 shrink-0 text-[var(--os-orange)]" />
    <div class="min-w-0">
      <h2 class="font-semibold text-foreground">{{ i18n.t('prestige_ready') }}</h2>
      <p class="mt-0.5 text-sm text-muted">{{ i18n.t('prestige_banner_desc', { roman }) }}</p>
      <button type="button" class="os-command os-command--sm os-command--secondary mt-3" @click="modal.openModal()">{{ i18n.t('prestige_see') }}</button>
    </div>
    <span class="absolute right-1 top-1"><button type="button" class="os-iconbtn" :aria-label="i18n.t('prestige_banner_dismiss')" @click="dismiss"><X class="h-4 w-4" /></button></span>
  </section>
  <PrestigeModal ref="modal" @prestiged="onPrestiged" />
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { Flame, X } from 'lucide-vue-next';
import PrestigeModal from '@/components/battle/PrestigeModal.vue';
import { useCampaignStore } from '@/stores/campaign';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { getLocalDateString } from '@/utils/dateUtils.js';
import { toRoman } from '@/utils/roman';

// Aviso de «ya puedes prestigiar» en el panel, para quien nunca abre la campaña. Se puede
// ocultar hasta mañana; la ventana es la misma que la del mapa de campaña.
const campaign = useCampaignStore();
const auth = useAuthStore();
const i18n = useI18nStore();
const modal = ref(null);

const KEY = 'prestige_banner_dismissed';
const dismissed = ref(false);
const visible = computed(() => !!campaign.prestigeStatus?.eligible && !dismissed.value);
const roman = computed(() => toRoman(campaign.prestigeStatus?.next_lap || 1));

function dismiss() {
  dismissed.value = true;
  try { localStorage.setItem(KEY, getLocalDateString()); } catch { /* sin almacenamiento: solo esta sesión */ }
}
function onPrestiged() {
  campaign.fetchPrestigeStatus();
  auth.fetchProfile(true);
}

onMounted(() => {
  try { dismissed.value = localStorage.getItem(KEY) === getLocalDateString(); } catch { /* ignorar */ }
  campaign.fetchPrestigeStatus();
});
</script>
