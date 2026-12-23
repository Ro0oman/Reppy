<template>
  <li class="os-card mission" :class="{ 'os-card--success': ready, 'mission--claimed': mission.is_claimed }">
    <span class="os-tile" :class="ready ? '!bg-[var(--os-success)] !text-[var(--os-on-success)]' : 'text-muted'">
      <component :is="mission.is_completed ? Check : missionIcon(mission)" class="h-5 w-5" />
    </span>

    <div class="min-w-0 flex-1">
      <p class="text-[0.9375rem] font-semibold leading-snug text-foreground">
        <router-link v-if="to" :to="to" class="mission__link">{{ i18n.t(mission.title_key) }}</router-link>
        <template v-else>{{ i18n.t(mission.title_key) }}</template>
      </p>
      <p v-if="!mission.is_completed" class="mt-0.5 text-sm text-muted">{{ missionHint(mission, i18n) }}</p>
      <div v-if="!mission.is_completed" class="mt-2.5 flex items-center gap-3">
        <div class="os-minibar flex-1" role="progressbar" :aria-valuenow="missionPercent(mission)" aria-valuemin="0" aria-valuemax="100"
          :aria-label="i18n.t(mission.title_key)"><i :style="{ width: missionPercent(mission) + '%' }"></i></div>
        <span class="os-num shrink-0 text-xs text-muted">{{ number(mission.current_value) }} / {{ number(mission.goal_value) }}</span>
      </div>
      <p class="os-num mt-2 text-sm" :class="ready ? 'font-medium text-[var(--os-success)]' : 'text-muted'">{{ rewardText(mission, i18n) }}</p>
    </div>

    <button v-if="ready" type="button" class="os-command os-command--sm os-command--success mission__claim" :disabled="busy" @click="emit('claim', mission)">
      {{ i18n.t('challenge_claim') }}
    </button>
    <span v-else-if="mission.is_claimed" class="shrink-0 self-center text-sm text-muted">{{ i18n.t('missions_claimed') }}</span>
  </li>
</template>

<script setup>
import { computed } from 'vue';
import { Check } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { isClaimable, missionHint, missionIcon, missionPercent, rewardText } from '@/utils/missions';

const props = defineProps({
  mission: { type: Object, required: true },
  busy: { type: Boolean, default: false },
  to: { type: Object, default: null }, // ruta que abre al tocarla (en el panel)
});
const emit = defineEmits(['claim']);

const i18n = useI18nStore();
const ready = computed(() => isClaimable(props.mission));
const number = (value) => Number(value || 0).toLocaleString(i18n.locale === 'es' ? 'es-ES' : 'en-GB');
</script>

<style scoped>
.mission { position: relative; display: flex; align-items: flex-start; gap: 12px; padding: 14px; scroll-margin-top: 80px; }
.mission--claimed { opacity: 0.6; }
/* Toda la tarjeta abre la misión, menos el botón de reclamar */
.mission__link::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
.mission__claim { position: relative; align-self: center; }
</style>
