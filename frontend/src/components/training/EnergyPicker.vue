<template>
  <!-- «¿Cómo vienes hoy?»: solo cambia las cantidades sugeridas del registro. -->
  <div class="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
    <span :id="labelId" class="shrink-0 text-xs text-muted">{{ i18n.t('energy_question') }}</span>
    <div class="grid grid-cols-3 gap-1.5 sm:flex sm:flex-1 sm:justify-end" role="radiogroup" :aria-labelledby="labelId">
      <button v-for="(option, i) in options" :key="option.id" type="button" role="radio" :aria-checked="energy.energy === option.id"
        class="pill" :class="{ 'is-on': energy.energy === option.id }" :style="{ '--tone': option.tone }" @click="energy.setEnergy(option.id)">
        <span class="flex" aria-hidden="true">
          <Zap v-for="n in i + 1" :key="n" class="-mx-0.5 h-3.5 w-3.5 fill-current" />
        </span>
        <span>{{ i18n.t(option.label) }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { Zap } from 'lucide-vue-next';
import { useEnergyStore } from '@/stores/energy';
import { useI18nStore } from '@/stores/i18n';

const i18n = useI18nStore();
const energy = useEnergyStore();
const labelId = 'energy-question';
const options = [
  { id: 'low', label: 'energy_low', tone: '#38bdf8' },
  { id: 'mid', label: 'energy_mid', tone: '#facc15' },
  { id: 'high', label: 'energy_high', tone: '#fb5a3c' },
];
</script>

<style scoped>
.pill { display: flex; justify-content: center; min-height: 36px; align-items: center; gap: 0.35rem; border-radius: 9999px; border: 1px solid var(--os-line-strong); padding: 0 0.7rem; font-size: 0.75rem; font-weight: 600; color: hsl(var(--muted)); }
.pill.is-on { border-color: var(--tone); background: color-mix(in srgb, var(--tone) 18%, transparent); color: hsl(var(--foreground)); }
.pill.is-on svg { color: var(--tone); }
</style>
