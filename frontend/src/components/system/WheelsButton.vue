<template>
  <button type="button" :class="[buttonClass, { 'wheels-rail': placement === 'rail' }]"
    :aria-label="ready ? `${i18n.t('wheels_title')}: ${i18n.t('wheels_ready')}` : i18n.t('wheels_title')" @click="roulette.openModal()">
    <Dices class="h-5 w-5" />
    <span v-if="placement === 'rail'">{{ i18n.t('wheels_title') }}</span>
    <i v-if="ready" class="wheels-dot" aria-hidden="true"></i>
  </button>
</template>

<script setup>
import { computed } from 'vue';
import { Dices } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { useRouletteStore } from '@/stores/roulette';

// Abre las ruletas; el punto avisa de que hay un giro esperando.
defineProps({
  placement: { type: String, default: 'top' }, // 'top' (cabecera móvil) | 'rail' (barra izquierda)
  buttonClass: { type: String, default: '' },
});
const i18n = useI18nStore();
const roulette = useRouletteStore();
const ready = computed(() => roulette.canSpin || roulette.dailyCanSpin);
</script>

<style scoped>
/* Los estilos de la barra lateral son scoped de App.vue y no llegan aquí: se repiten. */
.wheels-rail {
  display: grid;
  place-items: center;
  gap: 4px;
  width: 76px;
  min-height: 56px;
  padding: 8px 0;
  color: var(--os-muted);
  font: 500 0.6875rem / 1.2 var(--os-font-body);
}
.wheels-rail:hover { color: var(--os-text); }
.wheels-dot {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background: var(--os-blue);
}
</style>
