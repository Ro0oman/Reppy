<template>
  <OsSheet :title="nameOf(slug)" @close="emit('close')">
    <div class="space-y-5">
      <p v-if="what" class="text-foreground">{{ what }}</p>

      <BodyMuscleMap v-if="muscles" :activation="muscles" />

      <section v-if="how.length">
        <h3 class="os-section mb-2">{{ i18n.t('exercise_how') }}</h3>
        <ol class="space-y-2">
          <li v-for="(step, i) in how" :key="i" class="flex gap-3 text-foreground"><span class="w-4 shrink-0 text-right tabular-nums text-muted">{{ i + 1 }}</span><span>{{ step }}</span></li>
        </ol>
      </section>

      <dl v-if="exercise" class="grid grid-cols-2 gap-2">
        <div class="os-card p-3"><dt class="text-sm text-muted">{{ i18n.t(isTimed(slug) ? 'exercise_damage_time' : 'exercise_damage') }}</dt><dd class="text-lg font-semibold tabular-nums text-foreground">×{{ i18n.n(damage, 2) }}</dd></div>
        <div class="os-card p-3"><dt class="text-sm text-muted">{{ i18n.t(isTimed(slug) ? 'exercise_coins_time' : 'exercise_coins') }}</dt><dd class="text-lg font-semibold tabular-nums text-foreground">{{ i18n.n(exercise.coin_multiplier, 2) }}</dd></div>
      </dl>

      <section>
        <h3 class="os-section mb-1">{{ i18n.t('exercise_month') }}</h3>
        <div v-if="loading" class="h-24 animate-pulse rounded-lg bg-[var(--os-panel)]" aria-hidden="true"></div>
        <p v-else-if="!days.length" class="text-sm text-muted">{{ i18n.t(failed ? 'exercise_month_error' : 'exercise_month_empty') }}</p>
        <template v-else>
          <p class="text-sm text-muted">{{ monthLine }}</p>
          <ul class="mt-2 space-y-1.5">
            <li v-for="day in days" :key="day.date" class="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
              <span class="text-muted">{{ dayName(day.date) }}</span>
              <span class="os-minibar"><i :style="{ width: `${(day.total / best) * 100}%` }"></i></span>
              <span class="tabular-nums text-foreground">{{ amount(day.total) }}</span>
            </li>
          </ul>
        </template>
      </section>
    </div>
  </OsSheet>
</template>

<script setup>
// Un ejercicio: qué trabaja, cómo se hace y lo que llevas este mes.
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import OsSheet from '@/components/os/OsSheet.vue';
import BodyMuscleMap from '@/components/training/BodyMuscleMap.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useI18nStore } from '@/stores/i18n';
import { formatDuration } from '@/utils/duration';
import { exerciseGuide } from '@/utils/exerciseName';
import { musclesForExercise } from '@/utils/muscleMap';

const props = defineProps({ slug: { type: String, required: true } });
const emit = defineEmits(['close']);

const i18n = useI18nStore();
const { exerciseOf, isTimed, nameOf } = useExerciseUnits();

const exercise = computed(() => exerciseOf(props.slug));
const guide = computed(() => exerciseGuide(i18n.t, { slug: props.slug, ...exercise.value }));
const what = computed(() => guide.value.what);
const how = computed(() => guide.value.how.split('\n').filter(Boolean));
// En los de tiempo, 30 s cuentan como una repetición y media (backend/utils/exerciseUnits.js).
const damage = computed(() => exercise.value.difficulty_multiplier * (isTimed(props.slug) ? 1.5 : 1));
const muscles = computed(() => musclesForExercise({ exercise_type: props.slug, muscle_group: exercise.value?.primary_muscle_group }));

const progress = ref([]);
const loading = ref(true);
const failed = ref(false);
// Los días más recientes primero.
const days = computed(() => progress.value.map(({ date, total }) => ({ date, total: Number(total) })).sort((a, b) => b.date.localeCompare(a.date)));
const best = computed(() => Math.max(1, ...days.value.map((day) => day.total)));
const amount = (value) => (isTimed(props.slug) ? formatDuration(value) : i18n.n(value));
const monthLine = computed(() => {
  const total = days.value.reduce((sum, day) => sum + day.total, 0);
  return i18n.tn('exercise_month_line', days.value.length, { total: isTimed(props.slug) ? formatDuration(total) : i18n.tn('reps_count', total) });
});
const dayName = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(i18n.locale === 'es' ? 'es-ES' : 'en-GB', { weekday: 'short', day: 'numeric' });

onMounted(async () => {
  try {
    progress.value = (await axios.get(`/api/exercises/${encodeURIComponent(props.slug)}/progress`)).data.progress || [];
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
});
</script>
