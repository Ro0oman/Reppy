<template>
  <div class="flex flex-col gap-3">
    <!-- Lo elegido y lo que hará -->
    <div class="flex min-h-[28px] items-center justify-between gap-3">
      <p class="min-w-0 truncate text-base font-semibold text-foreground">{{ nameOf(exerciseType) }}</p>
      <p v-if="damage" class="flex shrink-0 items-center gap-2 text-sm tabular-nums text-muted">
        <span v-if="match !== 1" class="os-chip" :class="match > 1 ? 'os-chip--success' : 'os-chip--warn'">{{ i18n.t(match > 1 ? 'rep_match_weak' : 'rep_match_resist', { n: i18n.n(match) }) }}</span>
        {{ i18n.t('rep_damage', { n: i18n.n(damage, 0) }) }}
      </p>
    </div>

    <!-- Por tiempo: horas, minutos y segundos -->
    <template v-if="timed">
      <DurationInput v-model="seconds" :label="nameOf(exerciseType)" />
      <div class="grid grid-cols-4 gap-2">
        <button v-for="minutes in [5, 15, 30, 60]" :key="minutes" type="button" class="preset" :aria-pressed="seconds === minutes * 60" :disabled="loading" @click="seconds = minutes * 60">{{ formatDuration(minutes * 60) }}</button>
      </div>
      <p v-if="seconds > 3600" class="text-sm text-muted">{{ i18n.t('picker_time_cap') }}</p>
    </template>

    <template v-else>
      <div class="grid grid-cols-[3.5rem_minmax(0,1fr)_3.5rem] gap-2">
        <button type="button" class="step" :disabled="loading || reps <= 1" :aria-label="i18n.t('x_rep_remove')" @click="count = reps - 1"><Minus class="h-5 w-5" /></button>
        <input v-model.number="count" type="number" min="1" inputmode="numeric" pattern="[0-9]*" class="count" :aria-label="i18n.t('battle_quantity')" @focus="$event.target.select()" />
        <button type="button" class="step" :disabled="loading" :aria-label="i18n.t('x_rep_add')" @click="count = reps + 1"><Plus class="h-5 w-5" /></button>
      </div>
      <div class="grid grid-cols-4 gap-2">
        <button v-for="preset in energy.profile.presets" :key="preset" type="button" class="preset" :aria-pressed="reps === preset" :disabled="loading" @click="count = preset">{{ preset }}</button>
      </div>

      <label v-if="weightOpen" class="flex items-center gap-3 text-sm text-foreground">
        <span class="flex-1">{{ i18n.t('rep_weight') }}</span>
        <span class="relative w-28">
          <input ref="weightInput" v-model.number="weight" type="number" min="0" max="1000" step="0.5" inputmode="decimal" placeholder="0" class="os-field !pr-10 text-right tabular-nums" />
          <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted">kg</span>
        </span>
        <button type="button" class="os-iconbtn -mx-2" :aria-label="i18n.t('rep_weight_remove')" @click.prevent="removeWeight"><X class="h-5 w-5" /></button>
      </label>
      <button v-else type="button" class="os-command os-command--sm os-command--quiet -my-1 self-start !px-0" @click="addWeight"><Plus class="h-4 w-4" />{{ i18n.t('picker_add_weight') }}</button>
    </template>

    <button type="button" class="os-command w-full" :disabled="!ready || loading" @click="submit">
      <Loader2 v-if="loading" class="h-5 w-5 animate-spin" />
      {{ submitLabel }}
    </button>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { Loader2, Minus, Plus, X } from 'lucide-vue-next';
import DurationInput from '@/components/training/DurationInput.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useRepLogger } from '@/composables/useRepLogger';
import { useAuthStore } from '@/stores/auth';
import { useEnergyStore } from '@/stores/energy';
import { useI18nStore } from '@/stores/i18n';
import { countedSet } from '@/utils/countedSet';
import { expectedDamage, matchMultiplier } from '@/utils/damageCalculator';
import { formatDuration } from '@/utils/duration';
import { getLastLogFor } from '@/utils/lastLog';

// Cuánto se ha hecho de un ejercicio, y registrarlo. Lo usan el panel, la batalla y la campaña.
const props = defineProps({
  exerciseType: { type: String, default: 'pullups' },
  // Lo que pega la persona por repetición (`rates` de la API), para decir cuánto daño hará.
  rates: { type: Object, default: null },
  // Enemigo de campaña: cada uno tiene una debilidad y a veces una resistencia.
  enemy: { type: Object, default: null },
  // De dónde sale volando el número del golpe: () => ({ x, y }) en % de la pantalla, o null.
  origin: { type: Function, default: () => null },
});
const emit = defineEmits(['updated']); // con la respuesta de POST /api/reps

const i18n = useI18nStore();
const auth = useAuthStore();
const energy = useEnergyStore(); // «tu energía hoy» cambia las cantidades sugeridas
const { exerciseOf, isTimed, nameOf } = useExerciseUnits();
const { loading, logReps } = useRepLogger();

const timed = computed(() => isTimed(props.exerciseType));
const seconds = ref(0);
const count = ref(energy.profile.defaultReps); // tal como se escribe: puede estar vacío
const reps = computed(() => Math.max(0, Math.floor(Number(count.value) || 0)));
const weight = ref(null);
const weightOpen = ref(false);
const weightInput = ref(null);

// Cada ejercicio se abre con lo último que registró en él, o con la serie contada sin cuenta.
watch(() => props.exerciseType, (slug) => {
  const counted = countedSet();
  const previous = counted?.exercise === slug ? counted : getLastLogFor(auth.user?.id, slug);
  count.value = previous && !previous.timed ? previous.count : energy.profile.defaultReps;
  seconds.value = previous?.timed ? previous.count : 0;
  weight.value = previous?.addedWeight || null;
  weightOpen.value = !!weight.value || slug === 'weighted_pullups';
}, { immediate: true });
watch(() => energy.effective, () => { count.value = energy.profile.defaultReps; });

const addWeight = async () => {
  weightOpen.value = true;
  await nextTick();
  weightInput.value?.focus();
};
const removeWeight = () => {
  weight.value = null;
  weightOpen.value = false;
};

const amount = computed(() => (timed.value ? seconds.value : reps.value));
const ready = computed(() => amount.value > 0);
const submitLabel = computed(() => {
  if (!timed.value) return i18n.tn('rep_log_reps', Math.max(1, reps.value));
  return seconds.value ? i18n.t('rep_log_time', { time: formatDuration(seconds.value) }) : i18n.t('strike_pick_time');
});

const exercise = computed(() => exerciseOf(props.exerciseType));
const match = computed(() => matchMultiplier(exercise.value, props.enemy));
const damage = computed(() => expectedDamage(props.rates, exercise.value, amount.value, { weight: timed.value ? 0 : weight.value, enemy: props.enemy }));

const submit = async () => {
  const logged = await logReps({
    count: amount.value,
    exerciseType: props.exerciseType,
    addedWeight: timed.value ? 0 : Number(weight.value) || 0,
    timed: timed.value,
    origin: props.origin(),
    enemy: props.enemy,
  });
  if (logged) emit('updated', logged);
};
</script>

<style scoped>
.step, .preset, .count { border: 1px solid var(--os-line-strong); border-radius: var(--os-radius); background: var(--os-panel-raised); color: var(--os-text); touch-action: manipulation; }
.step { display: grid; height: 56px; place-items: center; transition: background-color var(--os-dur-fast) var(--os-ease); }
.preset { height: 44px; font-weight: 500; font-variant-numeric: tabular-nums; transition: background-color var(--os-dur-fast) var(--os-ease), border-color var(--os-dur-fast) var(--os-ease); }
:is(.step, .preset):hover:not(:disabled) { background: color-mix(in srgb, var(--os-text) 8%, var(--os-panel-raised)); }
.step:disabled { opacity: 0.4; }
.preset[aria-pressed='true'] { border-color: var(--os-blue); background: color-mix(in srgb, var(--os-blue) 16%, var(--os-panel)); }
.count { height: 56px; min-width: 0; width: 100%; appearance: textfield; text-align: center; font-size: 2rem; font-weight: 600; font-variant-numeric: tabular-nums; outline: none; }
.count:focus { border-color: var(--os-blue); }
.count::-webkit-outer-spin-button, .count::-webkit-inner-spin-button { appearance: none; margin: 0; }
</style>
