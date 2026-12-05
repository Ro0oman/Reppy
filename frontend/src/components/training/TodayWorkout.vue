<template>
  <section class="w-full rounded-2xl border border-primary-500/30 bg-primary-500/[0.07] p-4 sm:p-6">
    <div v-if="completedToday" class="space-y-4">
      <div>
        <p class="text-[10px] font-semibold uppercase tracking-wide text-emerald-400">
          {{ i18n.locale === 'es' ? 'Día completado' : 'Day completed' }}
        </p>
        <h3 class="mt-2 text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
          {{ completedTitle }}
        </h3>
        <p class="mt-2 text-sm font-bold text-muted/70">
          {{ i18n.locale === 'es' ? 'Mañana sigues. La próxima misión queda bloqueada hasta el nuevo día.' : 'Continue tomorrow. The next mission unlocks on the next day.' }}
        </p>
      </div>
      <div class="grid grid-cols-2 gap-2 sm:max-w-sm">
        <div class="rounded-2xl border border-border bg-deep-abyss/75 p-4 text-center">
          <p class="text-xs font-semibold uppercase tracking-wide text-muted">
            {{ i18n.locale === 'es' ? 'Vuelves en' : 'Come back in' }}
          </p>
          <p class="mt-1 text-2xl font-bold text-primary-500">{{ unlockHours }}</p>
          <p class="text-[10px] font-semibold uppercase tracking-wide text-muted">h</p>
        </div>
        <div class="rounded-2xl border border-border bg-deep-abyss/75 p-4 text-center">
          <p class="text-xs font-semibold uppercase tracking-wide text-muted">
            {{ i18n.locale === 'es' ? 'Minutos' : 'Minutes' }}
          </p>
          <p class="mt-1 text-2xl font-bold text-primary-500">{{ unlockMinutes }}</p>
          <p class="text-[10px] font-semibold uppercase tracking-wide text-muted">min</p>
        </div>
      </div>
      <div v-if="nextWorkoutPreview" class="rounded-2xl border border-border bg-foreground/[0.04] p-4">
        <p class="text-xs font-semibold uppercase tracking-wide text-muted">
          {{ i18n.locale === 'es' ? 'Próxima misión' : 'Next mission' }}
        </p>
        <p class="mt-1 text-lg font-bold text-foreground">
          {{ i18n.t(nextWorkoutPreview.day.titleKey) }}
        </p>
        <p class="mt-1 text-xs font-bold text-muted/70">
          {{ i18n.t(nextWorkoutPreview.plan.titleKey) }} · {{ i18n.locale === 'es' ? 'Día' : 'Day' }} {{ nextWorkoutPreview.day.dayNumber }}/{{ nextWorkoutPreview.plan.durationDays }}
        </p>
      </div>
    </div>

    <template v-else-if="workout">
    <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <div class="min-w-0">
        <p class="text-[10px] font-semibold uppercase tracking-wide text-primary-500">
          {{ i18n.t('today_workout_title') }}
        </p>
        <h3 class="mt-2 text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
          {{ i18n.t(workout.day.titleKey) }}
        </h3>
        <p class="mt-1 text-sm font-bold text-muted/70">
          {{ i18n.t(workout.plan.titleKey) }} · {{ i18n.locale === 'es' ? 'Día' : 'Day' }} {{ workout.day.dayNumber }}/{{ workout.plan.durationDays }}
        </p>
      </div>

      <div class="grid grid-cols-3 gap-2 text-center lg:min-w-[280px]">
        <div class="rounded-xl border border-border bg-foreground/[0.04] px-3 py-2">
          <Clock class="mx-auto h-4 w-4 text-primary-500" />
          <p class="mt-1 text-xs font-bold text-foreground">{{ workout.day.estimatedMinutes }}m</p>
        </div>
        <div class="rounded-xl border border-border bg-foreground/[0.04] px-3 py-2">
          <Sparkles class="mx-auto h-4 w-4 text-amber-400" />
          <p class="mt-1 text-xs font-bold text-foreground">{{ workout.day.rewardXp }} XP</p>
        </div>
        <div class="rounded-xl border border-border bg-foreground/[0.04] px-3 py-2">
          <Coins class="mx-auto h-4 w-4 text-primary-500" />
          <p class="mt-1 text-xs font-bold text-foreground">{{ workout.day.rewardCoins }} RC</p>
        </div>
      </div>
    </div>

    <div v-if="!session" class="mt-5">
      <button
        type="button"
        class="btn-reppy w-full !py-4 sm:w-auto sm:px-8"
        :disabled="loading"
        @click="startWorkout"
      >
        <Loader2 v-if="loading" class="h-4 w-4 animate-spin" />
        <span v-else>{{ i18n.t('today_start_workout') }}</span>
      </button>
    </div>

    <template v-else>
      <button v-if="!sessionOpen" type="button" class="btn-reppy mt-5 w-full !py-4 sm:w-auto sm:px-8" @click="sessionOpen = true">
        {{ i18n.t('session_resume') }} · {{ elapsedLabel }}
      </button>

      <!-- Modo entreno: pantalla completa, una hoja de series por ejercicio -->
      <Teleport to="body">
        <div v-if="sessionOpen" class="session" role="dialog" aria-modal="true" :aria-label="i18n.t(workout.day.titleKey)">
          <header class="session-bar">
            <div class="mx-auto w-full max-w-2xl px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <div class="flex items-center gap-3">
                <button type="button" class="step-btn" :aria-label="i18n.t('session_minimize')" :title="i18n.t('session_minimize')" @click="sessionOpen = false">
                  <ChevronDown class="h-5 w-5" />
                </button>
                <div class="min-w-0 flex-1">
                  <p class="text-xs text-muted">{{ i18n.t('session_label') }}</p>
                  <h2 class="truncate text-lg font-semibold leading-tight text-foreground">{{ i18n.t(workout.day.titleKey) }}</h2>
                </div>
                <button type="button" class="finish-btn" :disabled="loading" @click="finishWorkout">
                  <Loader2 v-if="loading" class="h-4 w-4 animate-spin" />
                  <span v-else>{{ i18n.t('session_finish') }}</span>
                </button>
              </div>
              <dl class="mt-3 grid grid-cols-3 gap-3">
                <div>
                  <dt class="text-xs text-muted">{{ i18n.t('session_duration') }}</dt>
                  <dd class="text-xl font-semibold tabular-nums text-primary-500">{{ elapsedLabel }}</dd>
                </div>
                <div>
                  <dt class="text-xs text-muted">{{ i18n.t('session_reps') }}</dt>
                  <dd class="text-xl font-semibold tabular-nums text-foreground">{{ doneReps }}</dd>
                </div>
                <div>
                  <dt class="text-xs text-muted">{{ i18n.t('session_sets') }}</dt>
                  <dd class="text-xl font-semibold tabular-nums text-foreground">{{ completedSetsCount }}/{{ totalSetsCount }}</dd>
                </div>
              </dl>
            </div>
            <div class="h-0.5 bg-foreground/10">
              <div class="h-full bg-primary-500 transition-all duration-500" :style="{ width: setsProgress + '%' }"></div>
            </div>
          </header>

          <div class="mx-auto w-full max-w-2xl pb-40">
            <article v-for="block in workout.blocks" :key="block.id" class="border-b border-border py-5">
              <div class="flex items-center gap-3 px-4">
                <ExerciseSigil :exercise="{ exercise_type: block.exerciseType || 'pullups' }" :size="52" />
                <button type="button" class="min-w-0 flex-1 text-left" @click="openExerciseDetail(block.exerciseType || 'pullups')">
                  <span class="flex items-center gap-1.5 text-base font-semibold text-primary-500">
                    {{ block.title }} <Info class="h-3.5 w-3.5 shrink-0 opacity-60" />
                  </span>
                  <span class="flex items-center gap-1 text-xs text-muted">
                    <TimerReset class="h-3.5 w-3.5" /> {{ i18n.t('session_rest') }} {{ formatClock(block.restSeconds || 0) }}
                  </span>
                </button>
              </div>
              <p v-if="block.instructions" class="mt-2 px-4 text-sm leading-relaxed text-muted">{{ block.instructions }}</p>

              <div class="set-row mt-3 px-4 pb-1 text-xs text-muted">
                <span class="text-center">{{ i18n.t('session_set') }}</span>
                <span>{{ i18n.t('session_target') }}</span>
                <span class="text-center">{{ unitLabel(block.unit || 'reps') }}</span>
                <span class="sr-only">{{ i18n.t('session_done') }}</span>
              </div>
              <div v-for="set in setsForBlock(block.id)" :key="`${block.id}-${set.setIndex}`" class="set-row relative px-4 py-1.5" :class="{ 'is-done': set.completed }">
                <span class="text-center text-sm font-semibold tabular-nums text-foreground">{{ set.setIndex }}</span>
                <span class="flex items-center gap-1 text-sm tabular-nums text-muted">
                  {{ set.targetReps }}{{ isTimedSet(set) ? ' s' : '' }}
                  <button v-if="isTimedSet(set)" type="button" class="step-btn !text-primary-500" :aria-label="set.workTimerActive ? i18n.t('session_stop_timer') : i18n.t('session_start_timer')" @click="toggleWorkTimer(set)">
                    <Square v-if="set.workTimerActive" class="h-4 w-4" />
                    <Play v-else class="h-4 w-4" />
                  </button>
                </span>
                <div class="flex items-center justify-center gap-1">
                  <button type="button" class="step-btn" :aria-label="i18n.t('session_less')" @click="decrement(set)"><Minus class="h-4 w-4" /></button>
                  <input :value="set.actualReps" type="number" min="0" inputmode="numeric" class="reps-field" :aria-label="`${block.title} · ${i18n.t('session_set')} ${set.setIndex}`" @change="typeReps(set, $event)" />
                  <button type="button" class="step-btn" :aria-label="i18n.t('session_more')" @click="increment(set)"><Plus class="h-4 w-4" /></button>
                </div>
                <button type="button" class="check-btn" :aria-pressed="set.completed" :aria-label="i18n.t('session_done')" @click="toggleDone(set)">
                  <Check class="h-5 w-5" />
                </button>
                <div v-if="isTimedSet(set) && set.workTimerActive" class="absolute inset-x-4 bottom-0 h-0.5 bg-foreground/10">
                  <div class="h-full bg-primary-500" :style="{ width: `${timedProgress(set)}%` }"></div>
                </div>
              </div>
            </article>

            <div class="px-4 pt-5">
              <p v-if="incompleteSets.length" class="mb-3 text-center text-sm text-muted">{{ incompleteSetsLabel }}</p>
              <button type="button" class="discard-btn" :disabled="loading" @click="abandonSession">{{ i18n.t('session_discard') }}</button>
            </div>
          </div>

          <!-- Descanso: barra fija abajo, se ve desde cualquier punto de la hoja -->
          <div v-if="restingSet" class="rest-bar">
            <div class="h-1 bg-foreground/10">
              <div class="h-full bg-primary-500 transition-all duration-1000 ease-linear" :style="{ width: `${100 - restProgress(restingSet)}%` }"></div>
            </div>
            <div class="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button type="button" class="rest-btn" @click="adjustRest(restingSet, -15)">−15</button>
              <div class="text-center">
                <p class="text-xs text-muted">{{ i18n.t('session_rest') }}</p>
                <p class="text-3xl font-semibold tabular-nums leading-none text-foreground">{{ formatClock(restingSet.restTimer) }}</p>
              </div>
              <button type="button" class="rest-btn" @click="adjustRest(restingSet, 15)">+15</button>
              <button type="button" class="finish-btn" @click="skipRest(restingSet)">{{ i18n.t('session_skip') }}</button>
            </div>
          </div>
        </div>
      </Teleport>
    </template>

    </template>

    <!-- Exercise Detail Modal -->
    <ExerciseDetailModal
      :is-open="detailModalOpen"
      :exercise-slug="selectedExerciseSlug"
      @close="detailModalOpen = false"
    />

    <!-- Post-workout overview (becomes the published post) -->
    <WorkoutSummaryModal
      :show="summaryOpen"
      :exercises="summaryExercises"
      :stats="summaryStats"
      :title="summaryTitle"
      @close="summaryOpen = false"
    />
  </section>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue';
import { Check, ChevronDown, Clock, Coins, Loader2, Minus, Play, Plus, Sparkles, Square, TimerReset, Info } from 'lucide-vue-next';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import ExerciseDetailModal from '@/components/modals/ExerciseDetailModal.vue';
import WorkoutSummaryModal from '@/components/training/WorkoutSummaryModal.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useTrainingStore } from '@/stores/training';
import { markPushPromptEligible } from '@/utils/pushEligibility.js';

const props = defineProps({
  workout: { type: Object, default: null },
  completedToday: { type: Boolean, default: false },
  nextWorkoutPreview: { type: Object, default: null },
  activePlan: { type: Object, default: null },
});

const emit = defineEmits(['completed']);

const authStore = useAuthStore();
const i18n = useI18nStore();
const notificationStore = useNotificationStore();
const trainingStore = useTrainingStore();

const session = ref(null);
const setLogs = ref([]);
const detailModalOpen = ref(false);
const selectedExerciseSlug = ref('');
const summaryOpen = ref(false);
const summaryExercises = ref([]);
const summaryStats = ref({});
const summaryTitle = ref('');

const openExerciseDetail = (slug) => {
  selectedExerciseSlug.value = slug;
  detailModalOpen.value = true;
};
const loading = ref(false);
const now = ref(Date.now());
let unlockTicker = null;

const completedTitle = computed(() => {
  const plan = props.activePlan || props.nextWorkoutPreview?.plan;
  const day = plan?.lastCompletedDay || Math.max(1, Number(plan?.currentDay || 1) - 1);
  const duration = plan?.durationDays || props.nextWorkoutPreview?.plan?.durationDays || 0;
  return i18n.locale === 'es'
    ? `Día ${day}/${duration} completado`
    : `Day ${day}/${duration} completed`;
});

const unlockTarget = computed(() => {
  if (props.nextWorkoutPreview || props.completedToday) {
    const tomorrow = new Date();
    tomorrow.setHours(24, 0, 0, 0);
    return tomorrow.getTime();
  }
  return now.value;
});

const unlockRemainingMs = computed(() => Math.max(0, unlockTarget.value - now.value));
const unlockHours = computed(() => String(Math.floor(unlockRemainingMs.value / 3600000)).padStart(2, '0'));
const unlockMinutes = computed(() => String(Math.floor((unlockRemainingMs.value % 3600000) / 60000)).padStart(2, '0'));

watch(
  () => props.completedToday,
  (isCompleted) => {
    if (isCompleted && !unlockTicker) {
      now.value = Date.now();
      unlockTicker = setInterval(() => {
        now.value = Date.now();
      }, 30000);
    } else if (!isCompleted && unlockTicker) {
      clearInterval(unlockTicker);
      unlockTicker = null;
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  if (unlockTicker) clearInterval(unlockTicker);
  if (sessionTicker) clearInterval(sessionTicker);
  if (sessionOpen.value) document.body.style.overflow = '';
  clearAllTimers();
});

// Modo entreno a pantalla completa. Minimizar no pierde la sesión.
const sessionOpen = ref(false);
const elapsedSeconds = ref(0);
let sessionTicker = null;

watch(session, (current) => {
  if (sessionTicker) clearInterval(sessionTicker);
  sessionTicker = null;
  sessionOpen.value = !!current;
  if (!current) return;
  const startedAt = Date.now();
  elapsedSeconds.value = 0;
  sessionTicker = setInterval(() => {
    elapsedSeconds.value = Math.floor((Date.now() - startedAt) / 1000);
  }, 1000);
});

watch(sessionOpen, (open) => {
  document.body.style.overflow = open ? 'hidden' : '';
});

const formatClock = (total) => {
  const s = Math.max(0, Number(total) || 0);
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};
const elapsedLabel = computed(() => formatClock(elapsedSeconds.value));

const createSetLogs = () => {
  if (!props.workout) {
    setLogs.value = [];
    return;
  }
  setLogs.value = props.workout.blocks.flatMap((block) => {
    const count = Math.max(1, Number(block.targetSets || 1));
    const unit = block.unit || 'reps';
    const target = Number(block.targetReps || 0);
    return Array.from({ length: count }, (_, index) => ({
      blockId: block.id,
      setIndex: index + 1,
      exerciseType: block.exerciseType || 'pullups',
      targetReps: target,
      actualReps: unit === 'seconds' ? 0 : target,
      completed: false,
      unit,
      restSeconds: Number(block.restSeconds || 60),
      restTimer: 0,
      restTotal: 0,
      timerActive: false,
      intervalId: null,
      workTimerActive: false,
      workIntervalId: null
    }));
  });
};

watch(() => props.workout?.day?.id, () => {
  session.value = null;
  createSetLogs();
}, { immediate: true });

const setsForBlock = (blockId) => setLogs.value.filter(set => set.blockId === blockId);

const doneReps = computed(() => setLogs.value.reduce((sum, set) => sum + (set.completed && (set.unit || 'reps') !== 'seconds' ? Number(set.actualReps || 0) : 0), 0));
const restingSet = computed(() => setLogs.value.find(set => set.timerActive) || null);
const unitLabel = (unit) => {
  if (unit === 'seconds') return i18n.locale === 'es' ? 'seg' : 'sec';
  return i18n.t('ui_reps');
};
const isTimedSet = (set) => (set?.unit || 'reps') === 'seconds';
const timedProgress = (set) => {
  const target = Number(set?.targetReps || 0);
  if (!target) return 0;
  return Math.max(0, Math.min(100, Math.round((Number(set.actualReps || 0) / target) * 100)));
};
const totalProgressLabel = computed(() => {
  const totals = setLogs.value.reduce((acc, set) => {
    const unit = set.unit || 'reps';
    acc[unit] = (acc[unit] || 0) + Number(set.actualReps || 0);
    return acc;
  }, {});
  const parts = [];
  if (totals.reps) parts.push(`${totals.reps} ${unitLabel('reps')}`);
  if (totals.seconds) parts.push(`${totals.seconds} ${unitLabel('seconds')}`);
  return parts.join(' | ') || `0 ${unitLabel('reps')}`;
});
const setTargetValue = (set) => Number(set.targetReps || 0);
const setActualValue = (set) => Number(set.actualReps || 0);
const setIsComplete = (set) => !!set.completed && setActualValue(set) >= setTargetValue(set);
const incompleteSets = computed(() => setLogs.value.filter(set => !setIsComplete(set)));
const totalSetsCount = computed(() => setLogs.value.length);
const completedSetsCount = computed(() => setLogs.value.filter(setIsComplete).length);
const setsProgress = computed(() => totalSetsCount.value ? Math.round((completedSetsCount.value / totalSetsCount.value) * 100) : 0);
const incompleteSetsLabel = computed(() => {
  const count = incompleteSets.value.length;
  if (!count) return '';
  if (i18n.locale === 'es') {
    return count === 1
      ? 'Te falta 1 set para completar la misión'
      : `Te faltan ${count} sets para completar la misión`;
  }
  return count === 1
    ? '1 set left to complete the mission'
    : `${count} sets left to complete the mission`;
});

const increment = (set) => {
  set.actualReps += isTimedSet(set) ? 5 : 1;
};

const decrement = (set) => {
  set.actualReps = Math.max(0, set.actualReps - (isTimedSet(set) ? 5 : 1));
  if (setActualValue(set) < setTargetValue(set)) set.completed = false;
};

import { useAudio } from '@/composables/useAudio';

const stopWorkTimer = (set) => {
  if (set?.workIntervalId) {
    clearInterval(set.workIntervalId);
    set.workIntervalId = null;
  }
  if (set) set.workTimerActive = false;
};

const toggleWorkTimer = (set) => {
  if (!isTimedSet(set)) return;

  if (set.workTimerActive) {
    stopWorkTimer(set);
    if (setActualValue(set) >= setTargetValue(set)) set.completed = true;
    return;
  }

  set.completed = false;
  set.workTimerActive = true;
  set.workIntervalId = setInterval(() => {
    set.actualReps += 1;
  }, 1000);
};

const clearAllTimers = () => {
  setLogs.value.forEach(s => {
    stopWorkTimer(s);
    s.restTimer = 0;
    s.timerActive = false;
    if (s.intervalId) {
      clearInterval(s.intervalId);
      s.intervalId = null;
    }
  });
};

const markDone = (set) => {
  stopWorkTimer(set);
  if (set.actualReps === 0) set.actualReps = set.targetReps;

  if (setActualValue(set) < setTargetValue(set)) {
    set.completed = false;
    notificationStore.notify(
      i18n.locale === 'es'
        ? `Completa el objetivo del set: ${setTargetValue(set)} ${unitLabel(set.unit)}`
        : `Hit the set target first: ${setTargetValue(set)} ${unitLabel(set.unit)}`,
      'error'
    );
    return;
  }

  set.completed = true;

  clearAllTimers();

  // No rest configured → don't start a countdown.
  if (!set.restSeconds || set.restSeconds <= 0) return;

  set.restTimer = set.restSeconds;
  set.restTotal = set.restSeconds;
  set.timerActive = true;
  if (set.intervalId) clearInterval(set.intervalId);

  set.intervalId = setInterval(() => {
    if (set.restTimer > 1) {
      set.restTimer -= 1;
    } else {
      set.restTimer = 0;
      set.timerActive = false;
      clearInterval(set.intervalId);
      set.intervalId = null;
      try {
        const { playClickBlip } = useAudio();
        playClickBlip();
      } catch (e) {
        console.error(e);
      }
    }
  }, 1000);
};

const stopRest = (set) => {
  if (set.intervalId) {
    clearInterval(set.intervalId);
    set.intervalId = null;
  }
  set.restTimer = 0;
  set.timerActive = false;
};

// Elapsed-rest percentage for the countdown progress bar.
const restProgress = (set) => {
  const total = Number(set?.restTotal || 0);
  if (total <= 0) return 0;
  const remaining = Math.max(0, Number(set.restTimer || 0));
  return Math.max(0, Math.min(100, Math.round(((total - remaining) / total) * 100)));
};

// Let the user add/remove 15s from the running rest countdown.
const adjustRest = (set, delta) => {
  if (!set.timerActive) return;
  const next = Number(set.restTimer || 0) + delta;
  if (next <= 0) { stopRest(set); return; }
  set.restTimer = next;
  if (next > Number(set.restTotal || 0)) set.restTotal = next;
};

const skipRest = (set) => stopRest(set);

const typeReps = (set, event) => {
  set.actualReps = Math.max(0, Math.floor(Number(event.target.value) || 0));
  event.target.value = set.actualReps;
  if (setActualValue(set) < setTargetValue(set)) set.completed = false;
};

// Volver a tocar el check desmarca la serie.
const toggleDone = (set) => {
  if (!set.completed) return markDone(set);
  set.completed = false;
  stopRest(set);
};

const abandonSession = () => {
  notificationStore.confirm(
    i18n.locale === 'es' ? 'Salir del entrenamiento' : 'Exit workout',
    i18n.locale === 'es' ? 'Tu progreso de esta sesión no se guardará.' : 'Your progress for this session will not be saved.',
    async () => {
      clearAllTimers();
      const currentSessionId = session.value?.id;
      session.value = null;
      if (currentSessionId) {
        trainingStore.cancelSession(currentSessionId).catch(() => {});
      }
    }
  );
};

const startWorkout = async () => {
  loading.value = true;
  try {
    session.value = await trainingStore.startSession(props.workout.day.id);
  } catch (error) {
    notificationStore.notify(i18n.locale === 'es' ? 'No se pudo iniciar la misión' : 'Mission could not start', 'error');
  } finally {
    loading.value = false;
  }
};

const finishWorkout = async () => {
  if (!session.value?.id) return;

  setLogs.value.forEach((set) => {
    if (set.workTimerActive) {
      stopWorkTimer(set);
      if (setActualValue(set) >= setTargetValue(set)) set.completed = true;
    }
  });

  if (incompleteSets.value.length > 0) {
    notificationStore.notify(incompleteSetsLabel.value, 'error');
    return;
  }

  clearAllTimers();

  loading.value = true;
  try {
    const finishedLabel = totalProgressLabel.value;
    // Snapshot what was performed before we reset the session, for the overview/post.
    const performed = setLogs.value;
    const result = await trainingStore.completeSession(session.value.id, performed);

    notificationStore.notify(
      i18n.locale === 'es'
        ? `Misión completada: ${finishedLabel} registrados`
        : `Mission completed: ${finishedLabel} logged`,
      'success'
    );

    // Build the workout overview (muscle map + totals) shown as the post preview.
    const byExercise = new Map();
    for (const set of performed) {
      const slug = set.exerciseType || 'pullups';
      const entry = byExercise.get(slug) || { exercise_type: slug, count: 0, unit: set.unit || 'reps' };
      entry.count += Number(set.actualReps || 0);
      byExercise.set(slug, entry);
    }
    summaryExercises.value = Array.from(byExercise.values());
    summaryStats.value = {
      reps: Number(result?.totalReps ?? result?.total_reps ?? 0),
      seconds: performed.filter(s => (s.unit || 'reps') === 'seconds').reduce((sum, s) => sum + Number(s.actualReps || 0), 0),
      damage: Number(result?.totalDamage ?? 0),
      coins: Number(result?.earnedCoins ?? 0),
    };
    summaryTitle.value = props.workout?.day?.titleKey ? i18n.t(props.workout.day.titleKey) : '';
    summaryOpen.value = true;

    await authStore.fetchProfile(true);
    markPushPromptEligible();
    session.value = null;
    emit('completed', result);
  } catch (error) {
    const errorCode = error?.response?.data?.code;
    const missingSets = Number(error?.response?.data?.missingSets || 0);
    if (errorCode === 'WORKOUT_INCOMPLETE') {
      notificationStore.notify(
        i18n.locale === 'es'
          ? `Completa todos los sets antes de terminar${missingSets ? ` (${missingSets} pendientes)` : ''}`
          : `Complete every set before finishing${missingSets ? ` (${missingSets} left)` : ''}`,
        'error'
      );
      return;
    }
    notificationStore.notify(i18n.locale === 'es' ? 'No se pudo completar la rutina' : 'Workout could not be completed', 'error');
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped>
.session {
  position: fixed;
  inset: 0;
  z-index: 90;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: hsl(var(--background));
}
.session-bar {
  position: sticky;
  top: 0;
  z-index: 2;
  background: hsl(var(--surface));
  border-bottom: 1px solid hsl(var(--border));
}
.set-row {
  display: grid;
  grid-template-columns: 2.25rem minmax(0, 1fr) 8.5rem 2.75rem;
  align-items: center;
  gap: 0.5rem;
}
.set-row.is-done { background: color-mix(in srgb, var(--os-success) 16%, transparent); }
.step-btn, .check-btn, .rest-btn, .finish-btn {
  display: grid;
  place-items: center;
  border-radius: var(--os-radius);
  transition: background 0.15s ease, transform 0.15s ease;
}
.step-btn:active, .check-btn:active, .rest-btn:active, .finish-btn:active { transform: scale(0.95); }
.step-btn { height: 2.75rem; width: 2.25rem; color: hsl(var(--muted)); flex: none; }
.step-btn:hover { background: hsla(var(--foreground) / 0.07); color: hsl(var(--foreground)); }
.reps-field {
  height: 2.75rem;
  width: 3.5rem;
  border-radius: var(--os-radius);
  border: 1px solid var(--os-line-strong);
  background: var(--os-panel-raised);
  text-align: center;
  font-size: 1.125rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: hsl(var(--foreground));
  appearance: textfield;
}
.reps-field::-webkit-outer-spin-button,
.reps-field::-webkit-inner-spin-button { appearance: none; margin: 0; }
.check-btn { height: 2.75rem; width: 2.75rem; background: hsla(var(--foreground) / 0.1); color: hsl(var(--muted)); }
.check-btn[aria-pressed='true'] { background: var(--os-success); color: #fff; }
.finish-btn {
  min-height: 2.75rem;
  padding: 0 1.1rem;
  background: hsl(var(--primary));
  color: var(--os-on-primary, #14120f);
  font-size: 0.875rem;
  font-weight: 700;
}
.finish-btn:disabled { opacity: 0.5; }
.discard-btn {
  width: 100%;
  min-height: 2.75rem;
  border-radius: var(--os-radius);
  border: 1px solid var(--os-line-strong);
  color: var(--os-danger);
  font-size: 0.875rem;
  font-weight: 600;
}
.rest-bar {
  position: fixed;
  inset: auto 0 0 0;
  z-index: 3;
  background: hsl(var(--surface));
  border-top: 1px solid var(--os-line-strong);
}
.rest-btn { height: 2.75rem; width: 3.5rem; background: hsla(var(--foreground) / 0.08); color: hsl(var(--foreground)); font-weight: 700; font-variant-numeric: tabular-nums; }
</style>
