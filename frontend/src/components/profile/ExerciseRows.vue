<template>
  <ul class="os-rows">
    <li v-for="total in totals" :key="total.type" class="flex items-center gap-3 py-3">
      <ExerciseSigil :exercise="total.type" :size="40" />
      <span class="min-w-0 flex-1 truncate font-medium text-foreground">{{ exerciseName(i18n.t, titles[total.type], total.type) }}</span>
      <span class="shrink-0 text-right">
        <span class="os-num block font-medium text-foreground">{{ total.unit === 'seconds' ? formatDuration(total.count) : i18n.tn('reps_count', total.count) }}</span>
        <span v-if="total.volume" class="os-num block text-sm text-muted">{{ i18n.n(total.volume / 1000) }} t</span>
      </span>
    </li>
  </ul>
</template>

<script setup>
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import { useI18nStore } from '@/stores/i18n';
import { formatDuration } from '@/utils/duration';
import { exerciseName } from '@/utils/exerciseName';

// Lo que lleva una persona en cada ejercicio.
defineProps({
  totals: { type: Array, required: true }, // [{ type, unit, count, volume }]
  // slug → clave del nombre, de los ejercicios de ese perfil (puede tener ejercicios suyos)
  titles: { type: Object, default: () => ({}) },
});
const i18n = useI18nStore();
</script>
