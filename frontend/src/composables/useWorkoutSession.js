import { computed, reactive, ref, watch } from 'vue';
import { useIntervalFn } from '@vueuse/core';
import { useAudio } from '@/composables/useAudio';

// El entreno en marcha: sus series, el cronómetro, los descansos y los ejercicios por tiempo.
// Se guarda en el dispositivo, así que recargar la página o cerrar la aplicación no lo pierde. Y los
// relojes miran la hora en vez de contar segundos: con la pantalla apagada el navegador los para.

const KEEP_FOR = 12 * 60 * 60 * 1000; // pasado este rato ya no es «seguir», es otro entreno
const storageKey = (userId) => `reppy_workout:${userId}`;

const read = (userId) => {
  try { return JSON.parse(localStorage.getItem(storageKey(userId))); } catch { return null; }
};

const buildSets = (workout) => workout.blocks.flatMap((block) => Array.from({ length: Math.max(1, block.targetSets) }, (_, i) => ({
  key: `${block.id}-${i + 1}`,
  blockId: block.id,
  setIndex: i + 1,
  exerciseType: block.exerciseType || 'pullups',
  timed: block.unit === 'seconds',
  target: block.targetReps,
  rest: block.restSeconds,
  // En los de repeticiones se propone el objetivo; en los de tiempo cuenta el reloj.
  amount: block.unit === 'seconds' ? 0 : block.targetReps,
  done: false,
})));

export function useWorkoutSession(userId) {
  const { playClickBlip } = useAudio();
  const session = ref(null); // { id, dayId, startedAt }
  const sets = ref([]);
  const rest = ref(null); // { until, total } en milisegundos
  const timer = ref(null); // { key, since, from }: la serie por tiempo que se está haciendo
  const now = ref(Date.now());

  const save = () => {
    if (!session.value) return;
    const state = { ...session.value, amounts: sets.value.map((s) => s.amount), done: sets.value.map((s) => s.done), rest: rest.value, timer: timer.value };
    try { localStorage.setItem(storageKey(userId), JSON.stringify(state)); } catch { /* almacenamiento lleno o bloqueado */ }
  };
  const alarm = () => {
    playClickBlip();
    navigator.vibrate?.(200);
  };

  const tick = () => {
    now.value = Date.now();
    if (rest.value && now.value >= rest.value.until) {
      if (now.value - rest.value.until < 3000) alarm();
      rest.value = null;
    }
    const running = timer.value && sets.value.find((s) => s.key === timer.value.key);
    if (running) {
      const before = running.amount;
      running.amount = timer.value.from + Math.floor((now.value - timer.value.since) / 1000);
      if (before < running.target && running.amount >= running.target) alarm();
    }
  };
  const clock = useIntervalFn(tick, 250, { immediate: false });
  watch([session, sets, rest, timer], save, { deep: true });

  const run = (value, workout) => {
    sets.value = buildSets(workout);
    rest.value = null;
    timer.value = null;
    session.value = value;
    now.value = Date.now();
    clock.resume();
  };
  const begin = (id, workout) => run({ id, dayId: workout.day.id, startedAt: Date.now() }, workout);

  /** Sigue con lo que hubiera a medias de ese día. */
  const restore = (workout) => {
    const saved = read(userId);
    if (!saved || saved.dayId !== workout.day.id || Date.now() - saved.startedAt > KEEP_FOR) return;
    const { id, dayId, startedAt } = saved;
    if (saved.amounts?.length !== buildSets(workout).length) return;
    run({ id, dayId, startedAt }, workout);
    sets.value.forEach((set, i) => { set.amount = saved.amounts[i]; set.done = saved.done[i]; });
    rest.value = saved.rest;
    timer.value = saved.timer;
    tick();
  };
  const end = () => {
    clock.pause();
    session.value = null;
    sets.value = [];
    rest.value = null;
    timer.value = null;
    localStorage.removeItem(storageKey(userId));
  };

  const reached = (set) => set.amount >= set.target;
  const finishSet = (set) => {
    set.done = true;
    // Tras la última no hay de qué descansar.
    rest.value = set.rest > 0 && sets.value.some((s) => !s.done) ? { until: Date.now() + set.rest * 1000, total: set.rest * 1000 } : null;
  };
  /** Para el reloj. Si ya había llegado al objetivo, la serie queda hecha. */
  const stopTimer = () => {
    const set = sets.value.find((s) => s.key === timer.value?.key);
    timer.value = null;
    if (set && reached(set)) finishSet(set);
  };
  const toggleTimer = (set) => {
    const running = timer.value?.key === set.key;
    stopTimer();
    if (running) return;
    set.done = false;
    rest.value = null;
    timer.value = { key: set.key, since: Date.now(), from: set.amount };
  };
  const setAmount = (set, value) => {
    set.amount = Math.max(0, Math.floor(Number(value) || 0));
    if (timer.value?.key === set.key) timer.value = { key: set.key, since: Date.now(), from: set.amount };
    if (!reached(set)) set.done = false;
  };
  /** Marca o desmarca una serie. Devuelve `false` si aún no llega al objetivo. */
  const toggle = (set) => {
    if (set.done) {
      set.done = false;
      rest.value = null;
      return true;
    }
    stopTimer();
    if (set.amount === 0) set.amount = set.target;
    if (!reached(set)) return false;
    if (!set.done) finishSet(set);
    return true;
  };

  const restLeft = computed(() => (rest.value ? Math.max(0, Math.ceil((rest.value.until - now.value) / 1000)) : 0));
  const restPercent = computed(() => (rest.value ? Math.max(0, Math.min(100, ((rest.value.until - now.value) / rest.value.total) * 100)) : 0));
  const adjustRest = (seconds) => {
    const until = rest.value.until + seconds * 1000;
    rest.value = until <= Date.now() ? null : { until, total: Math.max(rest.value.total, until - Date.now()) };
  };
  const skipRest = () => { rest.value = null; };

  // Con `reactive` se pasa entera a la pantalla del entreno y se lee sin `.value`.
  return reactive({
    session, sets, timer,
    elapsed: computed(() => (session.value ? Math.max(0, Math.floor((now.value - session.value.startedAt) / 1000)) : 0)),
    doneCount: computed(() => sets.value.filter((s) => s.done).length),
    doneReps: computed(() => sets.value.reduce((sum, s) => sum + (s.done && !s.timed ? s.amount : 0), 0)),
    missing: computed(() => sets.value.filter((s) => !s.done).length),
    begin, restore, end, toggle, toggleTimer, stopTimer, setAmount,
    resting: computed(() => !!rest.value), restLeft, restPercent, adjustRest, skipRest,
  });
}
