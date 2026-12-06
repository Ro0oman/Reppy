<template>
  <div v-if="visible" class="relative">
    <button type="button" @click="modal?.openModal()"
      class="flex w-full items-center gap-3 rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-900/40 to-orange-900/30 px-4 py-3 pr-10 text-left transition-all active:scale-[0.99] hover:border-amber-400/60">
      <Flame class="h-6 w-6 shrink-0 text-orange-400" aria-hidden="true" />
      <span class="min-w-0">
        <span class="block text-sm font-black uppercase tracking-wide text-amber-100">{{ i18n.t('prestige_ready') }}</span>
        <span class="block text-[11px] text-amber-200/70">{{ i18n.t('prestige_banner_desc', { roman }) }}</span>
      </span>
    </button>
    <button type="button" @click="dismiss" :aria-label="i18n.t('prestige_banner_dismiss')" :title="i18n.t('prestige_banner_dismiss')"
      class="absolute right-2 top-2 rounded-full p-1 text-amber-200/50 hover:text-amber-100">
      <X class="h-4 w-4" />
    </button>
  </div>
  <PrestigeModal ref="modal" @prestiged="onPrestiged" />
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { Flame, X } from 'lucide-vue-next';
import PrestigeModal from '@/components/battle/PrestigeModal.vue';
import { useCampaignStore } from '@/stores/campaign';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { toRoman } from '@/utils/roman';

// Aviso de «ya puedes prestigiar» en el dashboard, para quien nunca abre la campaña.
// Se puede ocultar hasta mañana; el modal es el mismo que el del mapa de campaña.
const campaign = useCampaignStore();
const auth = useAuthStore();
const i18n = useI18nStore();
const modal = ref(null);

const KEY = 'prestige_banner_dismissed';
const today = () => new Date().toISOString().slice(0, 10);
const dismissed = ref(false);
const eligible = computed(() => !!campaign.prestigeStatus?.eligible);
const visible = computed(() => eligible.value && !dismissed.value);
const roman = computed(() => toRoman(campaign.prestigeStatus?.next_lap || 1));

function dismiss() {
  dismissed.value = true;
  try { localStorage.setItem(KEY, today()); } catch { /* sin almacenamiento: solo esta sesión */ }
}
function onPrestiged() {
  campaign.fetchPrestigeStatus();
  auth.fetchProfile(true);
}

onMounted(() => {
  try { dismissed.value = localStorage.getItem(KEY) === today(); } catch { /* ignorar */ }
  campaign.fetchPrestigeStatus();
});
</script>
