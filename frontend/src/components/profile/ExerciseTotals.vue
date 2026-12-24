<template>
  <OsSheet :title="i18n.t('x_exercises')" @close="emit('close')">
    <ExerciseFilter v-model="exercise" />
    <Heatmap class="mt-4" :data="shown" />
    <ul v-if="totals.length" class="os-rows mt-5 border-t border-[var(--os-line)]">
      <li v-for="total in totals" :key="total.type" class="flex items-center gap-3 py-3">
        <ExerciseSigil :exercise="total.type" :size="40" />
        <span class="min-w-0 flex-1 truncate font-medium text-foreground">{{ nameOf(total.type) }}</span>
        <span class="shrink-0 text-right">
          <span class="os-num block font-medium text-foreground">{{ total.unit === 'seconds' ? formatDuration(total.count) : i18n.tn('reps_count', total.count) }}</span>
          <span v-if="total.volume" class="os-num block text-sm text-muted">{{ i18n.n(total.volume / 1000) }} t</span>
        </span>
      </li>
    </ul>
  </OsSheet>
</template>

<script setup>
import { computed, ref } from 'vue';
import OsSheet from '@/components/os/OsSheet.vue';
import ExerciseFilter from '@/components/training/ExerciseFilter.vue';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import Heatmap from '@/components/training/Heatmap.vue';
import { useI18nStore } from '@/stores/i18n';
import { formatDuration } from '@/utils/duration';
import { exerciseName } from '@/utils/exerciseName';

// Lo que lleva una persona en cada ejercicio, y qué días lo hizo.
const props = defineProps({
  heatmap: { type: Array, default: () => [] },
  breakdown: { type: Array, default: () => [] },
  // slug → clave del nombre, de los ejercicios de ese perfil (puede tener ejercicios suyos)
  titles: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['close']);
const i18n = useI18nStore();
const exercise = ref('all');
const nameOf = (slug) => exerciseName(i18n.t, props.titles[slug], slug);
const shown = computed(() => (exercise.value === 'all' ? props.heatmap : props.heatmap.filter((row) => row.exercise_type === exercise.value)));
const totals = computed(() => (exercise.value === 'all' ? props.breakdown : props.breakdown.filter((total) => total.type === exercise.value)));
</script>
