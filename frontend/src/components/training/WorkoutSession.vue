<template>
  <Teleport to="body">
    <div ref="screen" class="session os-shell" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1">
      <header class="session-bar">
        <div class="mx-auto w-full max-w-2xl px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div class="flex items-center gap-2">
            <button type="button" class="os-iconbtn -ml-2" :aria-label="i18n.t('session_minimize')" :title="i18n.t('session_minimize')" @click="emit('minimize')"><ChevronDown class="h-5 w-5" /></button>
            <h2 class="min-w-0 flex-1 truncate text-lg font-semibold leading-tight text-foreground">{{ title }}</h2>
            <button type="button" class="os-command os-command--sm" :disabled="saving" @click="emit('finish')">
              <Loader2 v-if="saving" class="h-4 w-4 animate-spin" /><template v-else>{{ i18n.t('session_finish') }}</template>
            </button>
          </div>
          <dl class="mt-3 grid grid-cols-3 gap-3">
            <div v-for="figure in figures" :key="figure.id">
              <dt class="text-sm text-muted">{{ i18n.t(`session_${figure.id}`) }}</dt>
              <dd class="text-xl font-semibold tabular-nums" :class="figure.id === 'duration' ? 'text-primary-500' : 'text-foreground'">{{ figure.value }}</dd>
            </div>
          </dl>
        </div>
        <div class="session-progress"><i :style="{ width: `${(run.doneCount / run.sets.length) * 100}%` }"></i></div>
      </header>

      <div class="mx-auto w-full max-w-2xl pb-40">
        <article v-for="block in workout.blocks" :key="block.id" class="border-b border-border py-5">
          <button type="button" class="flex w-full items-center gap-3 px-4 text-left" @click="emit('exercise', block.exerciseType || 'pullups')">
            <ExerciseSigil :exercise="block.exerciseType || 'pullups'" :size="52" />
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-1.5 text-base font-semibold text-primary-500">{{ titleOf(block) }}<Info class="h-4 w-4 shrink-0 opacity-70" /></span>
              <span class="block text-sm text-muted">{{ subtitleOf(block) }}</span>
            </span>
          </button>
          <p v-if="block.instructions" class="mt-2 px-4 text-sm leading-relaxed text-muted">{{ i18n.pick({ es: block.instructions, en: block.instructionsEn }) }}</p>

          <div class="set-row mt-3 px-4 pb-1 text-sm text-muted" aria-hidden="true">
            <span class="text-center">{{ i18n.t('session_set') }}</span>
            <span>{{ i18n.t('session_target') }}</span>
            <span class="text-center">{{ i18n.t(block.unit === 'seconds' ? 'fav_seconds' : 'session_reps') }}</span>
          </div>
          <div v-for="set in setsOf(block)" :key="set.key" class="set-row relative px-4 py-1.5" :class="{ 'is-done': set.done }">
            <span class="text-center font-semibold tabular-nums text-foreground">{{ set.setIndex }}</span>
            <span class="flex items-center gap-1 tabular-nums text-muted">
              {{ set.target }}{{ set.timed ? '\u00a0s' : '' }}
              <button v-if="set.timed" type="button" class="os-iconbtn !text-primary-500" :aria-label="i18n.t(isRunning(set) ? 'session_stop_timer' : 'session_start_timer')" @click="run.toggleTimer(set)">
                <Square v-if="isRunning(set)" class="h-4 w-4" /><Play v-else class="h-4 w-4" />
              </button>
            </span>
            <span class="flex items-center justify-center gap-1">
              <button type="button" class="step-btn" :aria-label="i18n.t('session_less')" @click="step(set, -1)"><Minus class="h-4 w-4" /></button>
              <input :value="set.amount" type="number" min="0" inputmode="numeric" class="reps-field" :aria-label="`${titleOf(block)}, ${i18n.t('session_set').toLowerCase()} ${set.setIndex}`" @focus="$event.target.select()" @change="type(set, $event)" />
              <button type="button" class="step-btn" :aria-label="i18n.t('session_more')" @click="step(set, 1)"><Plus class="h-4 w-4" /></button>
            </span>
            <button type="button" class="check-btn" :aria-pressed="set.done" :aria-label="i18n.t('session_done')" @click="mark(set)"><Check class="h-5 w-5" /></button>
            <span v-if="isRunning(set)" class="session-progress absolute inset-x-4 bottom-0"><i :style="{ width: `${Math.min(100, (set.amount / Math.max(1, set.target)) * 100)}%` }"></i></span>
          </div>
        </article>

        <div class="px-4 pt-5 text-center">
          <p v-if="run.missing" class="mb-3 text-sm text-muted">{{ i18n.tn('session_sets_left', run.missing) }}</p>
          <button type="button" class="os-command os-command--quiet os-command--danger w-full" :disabled="saving" @click="emit('discard')">{{ i18n.t('session_discard') }}</button>
        </div>
      </div>

      <!-- Descanso: barra fija abajo, se ve desde cualquier punto de la hoja -->
      <div v-if="run.resting" class="rest-bar" role="timer" :aria-label="i18n.t('session_rest')">
        <div class="session-progress"><i class="!duration-500 ease-linear" :style="{ width: `${run.restPercent}%` }"></i></div>
        <div class="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          <button type="button" class="os-command os-command--sm os-command--secondary tabular-nums" :aria-label="i18n.t('session_rest_less')" @click="run.adjustRest(-15)">−15</button>
          <p class="text-center"><span class="block text-sm text-muted">{{ i18n.t('session_rest') }}</span><span class="block text-3xl font-semibold leading-none tabular-nums text-foreground">{{ formatClock(run.restLeft) }}</span></p>
          <button type="button" class="os-command os-command--sm os-command--secondary tabular-nums" :aria-label="i18n.t('session_rest_more')" @click="run.adjustRest(15)">+15</button>
          <button type="button" class="os-command os-command--sm" @click="run.skipRest()">{{ i18n.t('session_skip') }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
// El entreno a pantalla completa: una lista de series por ejercicio. Minimizar no lo pierde.
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useEventListener, useWakeLock } from '@vueuse/core';
import { Check, ChevronDown, Info, Loader2, Minus, Play, Plus, Square } from 'lucide-vue-next';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { formatClock, formatDuration } from '@/utils/duration';

const props = defineProps({
  workout: { type: Object, required: true },
  run: { type: Object, required: true }, // useWorkoutSession()
  title: { type: String, required: true },
  saving: { type: Boolean, default: false },
});
const emit = defineEmits(['minimize', 'finish', 'discard', 'exercise']);

const i18n = useI18nStore();
const notifications = useNotificationStore();
const { nameOf } = useExerciseUnits();

const figures = computed(() => [
  { id: 'duration', value: formatClock(props.run.elapsed) },
  { id: 'reps', value: i18n.n(props.run.doneReps) },
  { id: 'sets', value: `${props.run.doneCount}/${props.run.sets.length}` },
]);

const setsOf = (block) => props.run.sets.filter((set) => set.blockId === block.id);
const isRunning = (set) => props.run.timer?.key === set.key;
// Los bloques de una rutina propia se llaman como su ejercicio (guardan su slug).
const titleOf = (block) => (block.title === block.exerciseType ? nameOf(block.exerciseType) : i18n.pick({ es: block.title, en: block.titleEn }));
const subtitleOf = (block) => {
  const name = nameOf(block.exerciseType || 'pullups');
  const rest = block.restSeconds > 0 ? `${i18n.t('session_rest')}: ${formatDuration(block.restSeconds)}` : i18n.t('routine_no_rest');
  return name === titleOf(block) ? rest : `${name} · ${rest}`;
};

const step = (set, direction) => props.run.setAmount(set, set.amount + direction * (set.timed ? 5 : 1));
const type = (set, event) => {
  props.run.setAmount(set, event.target.value);
  event.target.value = set.amount;
};
const mark = (set) => {
  if (props.run.toggle(set)) return;
  notifications.notify(i18n.t('session_below_target', { n: set.timed ? formatDuration(set.target) : i18n.tn('reps_count', set.target) }), 'warning');
};

// Que no se apague la pantalla mientras se entrena.
const wakeLock = useWakeLock();
useEventListener('keydown', (event) => { if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('.os-sheet-layer')) emit('minimize'); });
// La página de detrás no se mueve. Va en <html> porque las hojas (OsSheet) usan el <body>.
const screen = ref(null);
onMounted(() => {
  document.documentElement.style.overflow = 'hidden';
  screen.value.focus({ preventScroll: true });
  if (wakeLock.isSupported.value) wakeLock.request('screen').catch(() => {});
});
onUnmounted(() => {
  document.documentElement.style.overflow = '';
  wakeLock.release().catch(() => {});
});
</script>

<style scoped>
.session {
  position: fixed;
  inset: 0;
  z-index: 90;
  overflow-y: auto;
  overscroll-behavior: contain;
  outline: none;
  background: hsl(var(--background));
}
.session-bar {
  position: sticky;
  top: 0;
  z-index: 2;
  background: hsl(var(--surface));
}
.session-progress { display: block; height: 3px; background: var(--os-line); }
.session-progress > i { display: block; height: 100%; background: var(--os-blue); transition: width var(--os-dur-enter) var(--os-ease); }
.set-row {
  display: grid;
  grid-template-columns: 2.5rem minmax(0, 1fr) 8.75rem 2.75rem;
  align-items: center;
  gap: 0.5rem;
}
.set-row.is-done { background: color-mix(in srgb, var(--os-success) 14%, transparent); }
.step-btn, .check-btn { display: grid; flex: none; place-items: center; height: 2.75rem; border-radius: var(--os-radius); }
.step-btn { width: 2.25rem; color: hsl(var(--muted)); }
.step-btn:hover { background: var(--os-panel-raised); color: hsl(var(--foreground)); }
.reps-field {
  height: 2.75rem;
  width: 3.75rem;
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
.check-btn { width: 2.75rem; background: var(--os-panel-raised); color: hsl(var(--muted)); }
.check-btn[aria-pressed='true'] { background: var(--os-success); color: var(--os-on-success); }
.rest-bar {
  position: fixed;
  inset: auto 0 0 0;
  z-index: 3;
  background: hsl(var(--surface));
  border-top: 1px solid var(--os-line-strong);
}
</style>
