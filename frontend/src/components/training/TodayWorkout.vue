<template>
  <!-- Hecho por hoy -->
  <article v-if="completedToday" class="os-card os-card--success flex items-start gap-3 p-4">
    <span class="os-tile !bg-transparent !text-[var(--os-success)]"><CircleCheck class="h-6 w-6" /></span>
    <div class="min-w-0 flex-1">
      <h3 class="font-semibold text-foreground">{{ i18n.t('today_done') }}</h3>
      <p class="mt-0.5 text-sm text-muted">{{ nextLine }}</p>
    </div>
    <slot name="actions" />
  </article>

  <article v-else-if="workout" class="os-card p-4">
    <div class="flex items-start gap-2">
      <div class="min-w-0 flex-1">
        <p class="text-sm text-muted">{{ planLine }}</p>
        <h3 class="mt-0.5 text-lg font-semibold leading-snug text-foreground">{{ title }}</h3>
      </div>
      <slot name="actions" />
    </div>
    <p v-if="facts.length" class="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
      <span v-for="fact in facts" :key="fact.id" class="inline-flex items-center gap-1.5"><component :is="fact.icon" class="h-4 w-4" aria-hidden="true" />{{ fact.text }}</span>
    </p>

    <ul class="os-rows mt-3">
      <li v-for="row in exercises" :key="row.key" class="flex min-h-[52px] items-center gap-3 py-2">
        <ExerciseSigil :exercise="row.slug" :size="36" />
        <span class="min-w-0 flex-1 text-foreground">{{ nameOf(row.slug) }}</span>
        <span class="shrink-0 text-right tabular-nums text-muted">{{ row.amounts.join(' + ') }}</span>
      </li>
    </ul>

    <button v-if="run.session" type="button" class="os-command mt-3 w-full" @click="open = true">
      {{ i18n.t('session_resume') }}<span class="font-normal tabular-nums opacity-85">{{ run.doneCount }}/{{ run.sets.length }} · {{ formatClock(run.elapsed) }}</span>
    </button>
    <button v-else type="button" class="os-command mt-3 w-full" :disabled="saving" @click="start">{{ i18n.t('today_start_workout') }}</button>

    <WorkoutSession v-if="run.session && open" :workout="workout" :run="run" :title="title" :saving="saving"
      @minimize="open = false" @finish="finish" @discard="discard" @exercise="shownExercise = $event" />
    <ExerciseSheet v-if="shownExercise" :slug="shownExercise" @close="shownExercise = ''" />
  </article>

  <!-- Lo que has hecho, que es también la publicación del día -->
  <WorkoutSummaryModal v-if="summary" v-bind="summary" @close="summary = null" />
</template>

<script setup>
// El entreno que toca hoy según la rutina activa.
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useNow } from '@vueuse/core';
import { CircleCheck, Clock, Coins, Sparkles } from 'lucide-vue-next';
import ExerciseSheet from '@/components/training/ExerciseSheet.vue';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import WorkoutSession from '@/components/training/WorkoutSession.vue';
import WorkoutSummaryModal from '@/components/training/WorkoutSummaryModal.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useWorkoutSession } from '@/composables/useWorkoutSession';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useTrainingStore } from '@/stores/training';
import { formatClock, formatDuration, formatHoursLeft } from '@/utils/duration';
import { markPushPromptEligible } from '@/utils/pushEligibility.js';

const props = defineProps({
  workout: { type: Object, default: null },
  completedToday: { type: Boolean, default: false },
  nextWorkoutPreview: { type: Object, default: null },
  isCustom: { type: Boolean, default: false }, // rutina propia: una sola sesión que se repite
});
const emit = defineEmits(['completed']);

const auth = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const training = useTrainingStore();
const { nameOf } = useExerciseUnits();

const run = useWorkoutSession(auth.user?.id);
const open = ref(false);
const saving = ref(false);
const summary = ref(null);
const shownExercise = ref('');
// Al cambiar de rutina, lo que hubiera a medias ya no vale.
watch(() => props.workout?.day.id, (dayId) => {
  if (!dayId || run.session?.dayId === dayId) return;
  if (run.session) run.end();
  run.restore(props.workout);
}, { immediate: true });

const title = computed(() => i18n.t(props.workout.day.titleKey));
const dayLine = ({ plan, day }) => i18n.t('today_plan_day', { plan: i18n.t(plan.titleKey), day: day.dayNumber, days: plan.durationDays });
const planLine = computed(() => (props.isCustom ? i18n.t('today_custom') : dayLine(props.workout)));
const facts = computed(() => {
  const { estimatedMinutes, rewardXp, rewardCoins } = props.workout.day;
  return [
    !props.isCustom && { id: 'time', icon: Clock, text: `${estimatedMinutes} min` },
    rewardXp > 0 && { id: 'xp', icon: Sparkles, text: `+${i18n.n(rewardXp)} XP` },
    rewardCoins > 0 && { id: 'coins', icon: Coins, text: i18n.tn('reward_coins', rewardCoins) },
  ].filter(Boolean);
});

// Los bloques seguidos del mismo ejercicio van en una fila: «Dominadas 5 + 4 + 3 + 2 + 1».
const exercises = computed(() => {
  const rows = [];
  for (const { id, exerciseType: slug = 'pullups', unit, targetSets, targetReps } of props.workout.blocks) {
    const amount = unit === 'seconds' ? formatDuration(targetReps) : targetReps;
    if (rows.at(-1)?.slug !== slug) rows.push({ key: id, slug, amounts: [] });
    rows.at(-1).amounts.push(targetSets > 1 ? `${targetSets} × ${amount}` : amount);
  }
  return rows;
});

const now = useNow({ interval: 30000 });
const nextLine = computed(() => {
  const left = training.unlocksAt ? new Date(training.unlocksAt) - now.value : 0;
  const when = i18n.t('today_opens_in', { time: formatHoursLeft(left) });
  if (!props.nextWorkoutPreview) return when;
  return props.isCustom ? i18n.t('today_repeat', { time: formatHoursLeft(left) })
    : `${i18n.t('today_next', { name: i18n.t(props.nextWorkoutPreview.day.titleKey), day: props.nextWorkoutPreview.day.dayNumber })} ${when}`;
});

const start = async () => {
  saving.value = true;
  try {
    const { id } = await training.startSession(props.workout.day.id);
    run.begin(id, props.workout);
    open.value = true;
  } catch (error) {
    notifications.notify(i18n.t('session_start_error'), 'error');
  } finally {
    saving.value = false;
  }
};

const discard = () => notifications.confirm(i18n.t('session_discard_title'), i18n.t('session_discard_text'), () => {
  const { id } = run.session;
  open.value = false;
  run.end();
  training.cancelSession(id).catch(() => {});
}, { label: i18n.t('session_discard_action'), danger: true });

const summarize = (sets, result) => {
  const totals = new Map();
  for (const { exerciseType, timed, amount } of sets) {
    const entry = totals.get(exerciseType) || { exercise_type: exerciseType, unit: timed ? 'seconds' : 'reps', count: 0 };
    entry.count += amount;
    totals.set(exerciseType, entry);
  }
  return {
    exercises: [...totals.values()],
    stats: { reps: result.totalReps, seconds: sets.reduce((sum, s) => sum + (s.timed ? s.amount : 0), 0), damage: result.totalDamage, coins: result.earnedCoins },
    post: result.post || {},
  };
};
const finish = async () => {
  run.stopTimer();
  if (run.missing) return notifications.notify(i18n.tn('session_sets_left', run.missing), 'warning');
  saving.value = true;
  try {
    const sets = run.sets.map((set) => ({ ...set }));
    const result = await training.completeSession(run.session.id,
      sets.map(({ blockId, setIndex, amount }) => ({ blockId, setIndex, actualReps: amount, completed: true })));
    open.value = false;
    run.end();
    summary.value = summarize(sets, result);
    markPushPromptEligible();
    await auth.fetchProfile(true);
    emit('completed', result);
  } catch (error) {
    // 409: ese día ya se ha hecho en otro dispositivo, o la rutina ha cambiado.
    const gone = error.response?.status === 409;
    notifications.notify(i18n.t(gone ? 'session_gone' : 'session_finish_error'), 'error');
    if (!gone) return;
    open.value = false;
    run.end();
    training.fetchMine().catch(() => {});
  } finally {
    saving.value = false;
  }
};

onBeforeUnmount(() => { open.value = false; });
</script>
