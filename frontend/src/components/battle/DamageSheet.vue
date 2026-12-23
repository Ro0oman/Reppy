<template>
  <OsSheet :open="open" :title="i18n.t('dmg_title')" @close="emit('close')">
    <p class="text-4xl font-semibold tabular-nums text-foreground">{{ i18n.n(average, 0) }}</p>
    <p class="text-sm text-muted">{{ i18n.t('dmg_average') }}</p>

    <div class="mt-5 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
      <i v-for="part in parts" :key="part.id" class="h-full" :style="{ flexGrow: part.value, background: part.color }"></i>
    </div>
    <dl class="os-rows mt-2 text-sm">
      <div v-for="part in parts" :key="part.id" class="flex items-center gap-3 py-2.5">
        <i class="os-rarity" :style="{ background: part.color }"></i>
        <dt class="min-w-0 flex-1 text-foreground">{{ part.label }}<span v-if="part.hint" class="block text-muted">{{ part.hint }}</span></dt>
        <dd class="font-medium tabular-nums text-foreground">{{ i18n.n(part.value, 0) }}</dd>
      </div>
    </dl>

    <template v-if="factors.length">
      <h3 class="os-section mt-6">{{ i18n.t('dmg_factors') }}</h3>
      <dl class="os-rows mt-1 text-sm">
        <div v-for="factor in factors" :key="factor.stat" class="flex items-center gap-3 py-2.5">
          <dt class="min-w-0 flex-1 text-foreground">{{ factor.label }}<span class="block text-muted">{{ factor.hint }}</span></dt>
          <dd class="font-medium tabular-nums text-foreground">×{{ i18n.n(factor.multiplier, 2) }}</dd>
        </div>
      </dl>
    </template>
    <p class="mt-5 text-sm leading-relaxed text-muted">{{ i18n.t('dmg_exercises') }}</p>
  </OsSheet>
</template>

<script setup>
import { computed } from 'vue';
import OsSheet from '@/components/os/OsSheet.vue';
import { useI18nStore } from '@/stores/i18n';
import { statLabel } from '@/utils/items';

// De qué depende lo que pegas: las partes de un golpe y lo que multiplica cada atributo.
const props = defineProps({
  open: { type: Boolean, default: false },
  // `combatPower` de GET /api/reps/stats
  power: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['close']);
const i18n = useI18nStore();

const average = computed(() => props.power.average || 0);
const parts = computed(() => {
  const { base = 0, gear = 0, buff = 0, critChance = 0, critMultiplier = 1, multiplier = 1 } = props.power;
  return [
    { id: 'base', label: i18n.t('dmg_base'), hint: i18n.t('dmg_base_hint'), value: base, color: 'var(--os-muted)' },
    { id: 'gear', label: i18n.t('dmg_gear'), hint: i18n.t('dmg_gear_hint'), value: gear, color: 'var(--os-blue)' },
    { id: 'buff', label: i18n.t('dmg_potion'), hint: `×${i18n.n(multiplier, 2)}`, value: buff, color: 'var(--os-success)' },
    {
      id: 'crit', label: i18n.t('dmg_crit'), hint: i18n.t('dmg_crit_hint', { chance: i18n.pct(critChance, 0), times: i18n.n(critMultiplier) }),
      value: average.value - base - gear - buff, color: 'var(--os-danger)',
    },
  ].filter((part) => part.value > 0);
});
const factors = computed(() => (props.power.factors || [])
  .map((factor) => ({
    ...factor,
    label: `${factor.stat === 'level' ? i18n.t('dmg_level') : statLabel(factor.stat)} ${factor.level}`,
    hint: i18n.t(factor.stat === 'level' ? 'dmg_level_hint' : `lp_attr_${factor.stat}`),
  }))
  .sort((a, b) => b.multiplier - a.multiplier));
</script>
