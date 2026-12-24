<template>
  <span class="sigil" :style="{ width: size + 'px', height: size + 'px' }" aria-hidden="true">
    <svg v-if="focus" :viewBox="focus.viewBox" class="h-full w-full">
      <g>
        <circle cx="75" cy="30" r="12.5" class="base" />
        <path d="M55 56 Q75 50 95 56 L90 124 Q75 130 60 124 Z M60 122 L90 122 L86 150 Q75 154 64 150 Z" class="base" />
        <path d="M40 64 Q40 56 47 56 Q54 56 54 64 L52 128 Q52 135 46 135 Q40 135 40 128 Z M110 64 Q110 56 103 56 Q96 56 96 64 L98 128 Q98 135 104 135 Q110 135 110 128 Z" class="base" />
        <path d="M60 150 L73 150 L73 232 Q73 238 66.5 238 Q60 238 60 232 Z M77 150 L90 150 L90 232 Q90 238 83.5 238 Q77 238 77 232 Z" class="base" />
      </g>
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
import { musclesForExercise } from '@/utils/muscleMap';

const props = defineProps({
  // Su slug, o una fila de la API con `exercise_type` y, si lo sabe, `muscle_group`.
  exercise: { type: [String, Object], required: true },
  size: { type: Number, default: 48 },
});
const { exerciseOf } = useExerciseUnits();

const oval = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
const pair = (cx, cy, rx, ry) => oval(cx, cy, rx, ry) + oval(150 - cx, cy, rx, ry);

// Misma geometría que BodyMuscleMap, centrada en x=75.
const FRONT = {
  shoulders: pair(49, 62, 9, 8),
  chest: 'M74 57 Q61 58 60 69 Q61 79 74 79 Z M76 57 Q89 58 90 69 Q89 79 76 79 Z',
  biceps: pair(46, 86, 6, 15),
  forearms: pair(44, 118, 5.5, 15),
  core: 'M64 90 Q64 83 71 83 L79 83 Q86 83 86 90 L86 114 Q86 121 79 121 L71 121 Q64 121 64 114 Z',
  quads: pair(66, 186, 7, 30),
};
const BACK = {
  traps: 'M61 56 Q75 52 89 56 Q83 70 75 70 Q67 70 61 56 Z',
  shoulders: FRONT.shoulders,
  back: 'M74 72 Q62 74 61 92 Q62 108 74 110 Z M76 72 Q88 74 89 92 Q88 108 76 110 Z',
  triceps: FRONT.biceps,
  forearms: FRONT.forearms,
  glutes: 'M75 124 Q62 124 62 137 Q62 149 75 149 Z M75 124 Q88 124 88 137 Q88 149 75 149 Z',
  hamstrings: pair(66, 180, 7, 26),
  calves: pair(66, 216, 6, 15),
};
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
