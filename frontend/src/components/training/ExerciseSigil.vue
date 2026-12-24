<template>
  <span class="sigil" :style="{ width: size + 'px', height: size + 'px' }" aria-hidden="true">
    <svg v-if="focus" :viewBox="focus.viewBox" class="h-full w-full">
      <path v-for="path in BODY" :key="path" :d="path" class="base" />
      <path v-for="(region, i) in regions" :key="i" :d="region.d" class="hit" :style="{ opacity: region.opacity }" />
    </svg>
    <Dumbbell v-else class="h-1/2 w-1/2 text-muted" />
  </span>
</template>

<script setup>
// Medallón de un ejercicio: la figura recortada a la zona que trabaja, con los
// músculos encendidos. Sustituye a las fotos de máquina (Reppy no las tiene).
import { computed } from 'vue';
import { Dumbbell } from 'lucide-vue-next';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { BACK, BODY, FRONT } from '@/utils/bodyShapes';
import { musclesForExercise } from '@/utils/muscleMap';

const props = defineProps({
  // Su slug, o una fila de la API con `exercise_type` y, si lo sabe, `muscle_group`.
  exercise: { type: [String, Object], required: true },
  size: { type: Number, default: 48 },
});
const { exerciseOf } = useExerciseUnits();

const UPPER = '27 16 96 112';
const ZONES = {
  core: '27 38 96 112', quads: '23 112 104 126', hamstrings: '23 112 104 126',
  glutes: '23 82 104 120', calves: '23 118 104 122', forearms: '25 44 100 116',
};

const muscles = computed(() => {
  const { exercise_type: slug, muscle_group: group } = typeof props.exercise === 'string' ? { exercise_type: props.exercise } : props.exercise;
  return musclesForExercise({ exercise_type: slug, muscle_group: group || exerciseOf(slug)?.primary_muscle_group });
});

const focus = computed(() => {
  if (!muscles.value) return null;
  const [top] = Object.entries(muscles.value).sort((a, b) => b[1] - a[1])[0];
  const side = ['back', 'traps', 'triceps', 'glutes', 'hamstrings', 'calves'].includes(top) ? BACK : FRONT;
  return { side, viewBox: ZONES[top] || UPPER };
});

const regions = computed(() => Object.entries(muscles.value || {})
  .filter(([key]) => focus.value?.side[key])
  .map(([key, weight]) => ({ d: focus.value.side[key], opacity: 0.25 + 0.75 * weight })));
</script>

<style scoped>
.sigil {
  display: grid;
  flex: none;
  place-items: center;
  overflow: hidden;
  border-radius: 9999px;
  border: 1px solid var(--os-line-strong);
  background: var(--os-panel-raised);
}
.base { fill: hsla(var(--foreground) / 0.14); }
.hit { fill: hsl(var(--primary)); }
</style>
