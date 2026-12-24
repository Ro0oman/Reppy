<template>
  <div class="lifebar space-y-2">
    <div class="flex items-baseline justify-between gap-3 tabular-nums">
      <p><span class="text-xl font-semibold text-foreground">{{ i18n.n(life, 0) }}</span> <span class="text-sm text-muted">{{ i18n.t('life_of', { n: i18n.n(max, 0) }) }}</span></p>
      <p class="text-xl font-semibold text-foreground">{{ percentLabel }}</p>
    </div>

    <div class="life" role="progressbar" :aria-label="i18n.t('boss_hp_label')" :aria-valuenow="life" aria-valuemin="0" :aria-valuemax="max" :aria-valuetext="percentLabel">
      <i class="life__left" :style="{ width: `${percent}%` }"></i>
      <i v-if="own" class="life__own" :style="{ width: `${ownPercent}%` }"></i>
      <template v-if="shared"><b v-for="mark in [25, 50, 75]" :key="mark" class="life__mark" :style="{ left: `${mark}%` }"></b></template>
    </div>

    <template v-if="shared">
      <p class="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums text-muted">
        <span class="flex items-center gap-1.5"><i class="life__key bg-[var(--life-own)]"></i>{{ i18n.t('life_you') }} <b class="font-semibold text-foreground">{{ i18n.n(own, 0) }}</b><template v-if="own">· {{ i18n.pct(ownPercent) }}</template></span>
        <span class="flex items-center gap-1.5"><i class="life__key bg-[var(--life-rest)]"></i>{{ i18n.t('life_rest') }} {{ i18n.n(max - life - own, 0) }}</span>
      </p>
      <p class="text-sm text-muted">{{ phaseLabel }}</p>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useI18nStore } from '@/stores/i18n';

// La vida que le queda al enemigo. En el jefe de la comunidad, además, lo que has quitado tú.
const props = defineProps({
  hp: { type: Number, default: 0 },
  total: { type: Number, default: 1 },
  mine: { type: Number, default: null }, // null: el enemigo es solo tuyo
});
const i18n = useI18nStore();

const PHASES = 4;
const shared = computed(() => props.mine !== null);
const max = computed(() => Math.max(1, props.total));
const life = computed(() => Math.min(max.value, Math.max(0, props.hp)));
const own = computed(() => Math.min(max.value - life.value, Math.max(0, props.mine || 0)));
const percent = computed(() => (life.value / max.value) * 100);
const ownPercent = computed(() => (own.value / max.value) * 100);

// Un jefe ya tocado no dice 100 % ni uno vivo 0 %.
const percentLabel = computed(() => {
  const value = percent.value;
  if (value > 0 && value < 10) return i18n.pct(Math.max(0.1, value));
  if (value > 99 && value < 100) return i18n.pct(Math.min(99.9, value));
  return i18n.pct(value, 0);
});

// Cada cuarto de vida es una fase: empieza en la 1 y entra en la 4 por debajo del 25 %.
const phaseLabel = computed(() => {
  if (life.value <= 0) return i18n.t('boss_phase_done');
  const phase = Math.min(PHASES, Math.floor((100 - percent.value) / (100 / PHASES)) + 1);
  if (phase === PHASES) return i18n.t('boss_phase_last');
  const gap = Math.ceil(life.value - max.value * (1 - phase / PHASES));
  return `${i18n.t('boss_phase_n', { n: phase, total: PHASES })} · ${i18n.t('boss_phase_gap', { n: i18n.n(gap, 0), next: phase + 1 })}`;
});
</script>

<style scoped>
.lifebar { --life-own: #f6efe2; --life-rest: rgba(255, 255, 255, 0.16); }
.life { position: relative; display: flex; height: 16px; overflow: hidden; border-radius: 4px; background: var(--life-rest); }
.life__left, .life__own { height: 100%; flex: none; transition: width 0.7s var(--os-ease); }
.life__left { background: #e0392b; }
.life__own { min-width: 3px; border-left: 1px solid var(--os-panel); background: var(--life-own); }
/* Las fases: un corte en cada cuarto */
.life__mark { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--os-panel); }
.life__key { display: inline-block; height: 10px; width: 10px; border-radius: 3px; }
@media (prefers-reduced-motion: reduce) { .life__left, .life__own { transition: none; } }
</style>
