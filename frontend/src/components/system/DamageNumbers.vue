<template>
  <div class="pointer-events-none fixed inset-0 z-[9999] overflow-hidden" aria-hidden="true">
    <TransitionGroup name="damage-float">
      <div v-for="dmg in damageStore.activeDamages" :key="dmg.id" class="damage" :class="{ 'damage--remote': dmg.userId && dmg.userId !== authStore.user?.id }"
        :style="{ left: `clamp(72px, ${dmg.x}%, calc(100% - 72px))`, top: `${dmg.y}%` }">
        <span v-if="dmg.isCrit" class="damage__crit">{{ i18n.t('battle_critical_hit') }}</span>
        <span class="damage__number" :class="{ 'damage__number--crit': dmg.isCrit }">−{{ i18n.n(dmg.amount, 0) }}</span>
        <span v-if="dmg.userName" class="damage__user">{{ dmg.userName }}</span>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup>
import { useAuthStore } from '@/stores/auth';
import { useDamageStore } from '@/stores/damage';
import { useI18nStore } from '@/stores/i18n';

// Los golpes al jefe, propios y de los demás. El sonido lo pone quien registra.
const damageStore = useDamageStore();
const authStore = useAuthStore();
const i18n = useI18nStore();
</script>

<style scoped>
.damage {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  translate: -50% 0;
  opacity: 0;
  font-family: var(--os-font-body);
  font-variant-numeric: tabular-nums;
  /* Contorno negro: se lee igual sobre el jefe que sobre fondo claro */
  text-shadow: 2px 2px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000;
}
.damage__number { color: #fff; font-size: clamp(2.75rem, 12vw, 4.5rem); font-weight: 700; line-height: 1; }
.damage__number--crit { color: #ffd60a; }
.damage__crit { color: #ffd60a; font-size: 1rem; font-weight: 600; }
.damage__user { color: #fff; font-size: 0.75rem; font-weight: 500; }
.damage--remote .damage__number { font-size: clamp(1.25rem, 5vw, 2rem); }

.damage-float-enter-active { animation: dmg-float 1.2s var(--os-ease) forwards; }
.damage-float-leave-active { opacity: 0; transition: opacity 0.3s; }

@keyframes dmg-float {
  0% { transform: scale(0.6); opacity: 0; }
  12% { transform: translateY(-24px) scale(1.15); opacity: 1; }
  28% { transform: translateY(-32px); }
  70% { opacity: 1; }
  100% { transform: translateY(-120px); opacity: 0; }
}
</style>
