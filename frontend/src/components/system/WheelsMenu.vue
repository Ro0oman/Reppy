<template>
  <div ref="root" class="relative">
    <button type="button" :class="[buttonClass, { 'wheels-rail': placement === 'rail' }]"
      :aria-label="i18n.t('wheels_title')" aria-haspopup="menu" :aria-expanded="open" @click="open = !open">
      <Dices class="h-5 w-5" />
      <span v-if="placement === 'rail'">{{ i18n.t('wheels_title') }}</span>
      <i v-if="anyReady" class="wheels-dot" aria-hidden="true"></i>
    </button>

    <div v-if="open" role="menu" class="wheels-menu" :class="placement === 'rail' ? 'bottom-0 left-full ml-2' : 'right-0 top-full mt-2'">
      <button v-for="w in wheels" :key="w.id" role="menuitem" type="button" :disabled="!w.ready" class="wheels-menu__item" @click="choose(w)">
        <component :is="w.icon" class="h-5 w-5 shrink-0" :class="w.ready ? 'text-primary-500' : ''" />
        <span class="flex-1">
          <span class="block text-sm font-medium">{{ w.label }}</span>
          <span class="block text-sm text-muted">{{ w.ready ? i18n.t('wheels_ready') : i18n.t('wheel_cooldown', { time: w.cooldown }) }}</span>
        </span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { onClickOutside, onKeyStroke } from '@vueuse/core';
import { Dices, Gift } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { useRouletteStore } from '@/stores/roulette';

const props = defineProps({
  quickCooldown: { type: String, default: '' },
  dailyCooldown: { type: String, default: '' },
  placement: { type: String, default: 'top' }, // 'top' (cabecera móvil) | 'rail' (barra izquierda)
  buttonClass: { type: String, default: '' },
});

const i18n = useI18nStore();
const roulette = useRouletteStore();
const root = ref(null);
const open = ref(false);
onClickOutside(root, () => { open.value = false; });
onKeyStroke('Escape', () => { open.value = false; });

const wheels = computed(() => [
  { id: 'daily', icon: Gift, label: i18n.t('wheel_daily_cta'), ready: roulette.dailyCanSpin, cooldown: props.dailyCooldown || '…' },
  { id: 'quick', icon: Dices, label: i18n.t('wheels_quick'), ready: roulette.canSpin, cooldown: props.quickCooldown || '…' },
]);
const anyReady = computed(() => wheels.value.some(w => w.ready));

const choose = (w) => {
  open.value = false;
  roulette.openModal(w.id === 'daily' ? 'daily' : undefined);
};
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
.wheels-menu {
  position: absolute;
  z-index: 90;
  width: 17rem;
  padding: 6px;
  border: 1px solid var(--os-line-strong);
  border-radius: var(--os-radius-card);
  background: var(--os-panel);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
}
.wheels-menu__item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 56px;
  padding: 8px 10px;
  border-radius: var(--os-radius);
  color: var(--os-text);
  text-align: left;
}
.wheels-menu__item:hover:not(:disabled) { background: var(--os-panel-raised); }
.wheels-menu__item:disabled { cursor: not-allowed; }
.wheels-menu__item:disabled > * { opacity: 0.6; }
</style>
