<template>
  <OsSheet :title="i18n.t('x_exercises')" @close="emit('close')">
    <ExerciseFilter v-model="exercise" />
    <Heatmap class="mt-4" :data="shown" />
    <ExerciseRows v-if="totals.length" class="mt-5 border-t border-[var(--os-line)]" :totals="totals" :titles="titles" />
  </OsSheet>
</template>

<script setup>
import { computed, ref } from 'vue';
import OsSheet from '@/components/os/OsSheet.vue';
import ExerciseRows from '@/components/profile/ExerciseRows.vue';
import ExerciseFilter from '@/components/training/ExerciseFilter.vue';
import Heatmap from '@/components/training/Heatmap.vue';
import { useI18nStore } from '@/stores/i18n';

// Lo que lleva una persona en cada ejercicio, y qué días lo hizo.
const props = defineProps({
  heatmap: { type: Array, default: () => [] },
  breakdown: { type: Array, default: () => [] },
  titles: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['close']);
const i18n = useI18nStore();
const exercise = ref('all');
const shown = computed(() => (exercise.value === 'all' ? props.heatmap : props.heatmap.filter((row) => row.exercise_type === exercise.value)));
const totals = computed(() => (exercise.value === 'all' ? props.breakdown : props.breakdown.filter((total) => total.type === exercise.value)));
</script>
