<template>
  <section v-if="code" class="os-card p-4">
    <div class="flex items-start gap-3">
      <span class="os-tile"><Gift class="h-5 w-5" /></span>
      <div class="min-w-0 flex-1">
        <h2 class="os-section">{{ i18n.t('x_ref_title') }}</h2>
        <p class="mt-0.5 text-sm text-muted">{{ i18n.t('x_ref_explain') }}</p>
      </div>
    </div>
    <button type="button" class="os-command os-command--secondary mt-4 w-full" @click="share"><component :is="copied ? Check : Share2" class="h-4 w-4" />{{ i18n.t(copied ? 'x_copied' : 'invite_share') }}</button>
    <p v-if="invited" class="mt-3 text-sm text-muted">{{ i18n.t('invite_summary', { invited: i18n.tn('invite_people', invited), active: i18n.n(active, 0), gems: i18n.n(active * GEMS, 0) }) }}</p>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import axios from 'axios';
import { Check, Gift, Share2 } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';

// Enlace para invitar: 50 gemas para cada parte.
const GEMS = 50;
const i18n = useI18nStore();
const code = ref('');
const invited = ref(0);
const active = ref(0);
const copied = ref(false);

onMounted(async () => {
  try {
    const { data } = await axios.get('/api/referral/stats');
    code.value = data.referral_code;
    invited.value = data.total_referred;
    active.value = data.total_activated;
  } catch (error) {
    console.error('[invite] load failed', error);
  }
});

const share = async () => {
  const url = `${window.location.origin}/join?ref=${code.value}`;
  try {
    // En el móvil, el menú de compartir del sistema.
    if (navigator.share) return await navigator.share({ text: i18n.t('invite_text'), url });
    await navigator.clipboard.writeText(url);
    copied.value = true;
    setTimeout(() => { copied.value = false; }, 2000);
  } catch { /* ha cerrado el menú sin compartir */ }
};
</script>
