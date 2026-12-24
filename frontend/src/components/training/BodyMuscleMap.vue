<template>
  <div class="muscle-map">
    <svg viewBox="25 0 250 242" class="mx-auto h-auto w-full max-w-[280px] select-none" xmlns="http://www.w3.org/2000/svg">
      <g v-for="figure in FIGURES" :key="figure.label" :transform="`translate(${figure.x})`">
        <text x="75" y="11" text-anchor="middle" class="fig-label">{{ i18n.t(figure.label) }}</text>
        <path v-for="path in BODY" :key="path" :d="path" class="body-base" />
        <path v-for="(path, key) in figure.shapes" :key="key" :d="path" class="muscle"
          :class="{ 'muscle--on': activation[key] > 0 }" :style="activation[key] > 0 ? { '--on': muscleOpacity(activation[key]) } : undefined" />
      </g>
    </svg>

    <!-- Los más trabajados, de más a menos -->
    <ul v-if="topMuscles.length" class="mt-3 flex flex-wrap justify-center gap-1.5">
      <li v-for="m in topMuscles" :key="m.key" class="os-chip"><i class="h-2 w-2 rounded-full bg-primary-500" :style="{ opacity: 0.3 + 0.7 * m.value }"></i>{{ i18n.pick(MUSCLE_LABELS[m.key]) }}</li>
    </ul>
    <p v-else class="mt-2 text-center text-sm text-muted">{{ i18n.t('muscles_none') }}</p>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useI18nStore } from '@/stores/i18n';
import { BACK, BODY, FRONT, muscleOpacity } from '@/utils/bodyShapes';
import { MUSCLE_LABELS } from '@/utils/muscleMap';

const props = defineProps({
  // muscleKey -> 0..1 intensity (from aggregateMuscleActivation)
  activation: { type: Object, default: () => ({}) },
  maxLegend: { type: Number, default: 6 },
});

const i18n = useI18nStore();
const FIGURES = [{ label: 'muscles_front', shapes: FRONT, x: 0 }, { label: 'muscles_back', shapes: BACK, x: 150 }];

const topMuscles = computed(() =>
  Object.entries(props.activation || {})
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, props.maxLegend)
    .map(([key, value]) => ({ key, value }))
);
</script>

<style scoped>
.muscle { fill: hsla(var(--foreground) / 0.1); stroke: hsla(var(--foreground) / 0.14); stroke-width: 0.5; }
.muscle--on { fill: hsla(var(--primary) / var(--on)); }
.body-base { fill: hsla(var(--foreground) / 0.07); stroke: hsla(var(--foreground) / 0.13); stroke-width: 0.8; }
.fig-label { fill: var(--os-muted); font-size: 11px; }
</style>
