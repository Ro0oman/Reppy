<template>
  <div class="flex flex-col gap-3">

    <!-- Ejercicio elegido, con el mismo medallón que en el feed y en el modo entreno -->
    <div class="flex items-center gap-3">
      <ExerciseSigil :exercise="{ exercise_type: exerciseType }" :size="48" />
      <div class="min-w-0 flex-1">
        <p class="truncate text-base font-semibold text-foreground">{{ activeLabel }}</p>
        <p v-if="damagePreview.total > 0" class="text-xs text-muted tabular-nums">{{ damagePreview.total }} {{ i18n.t('ui_dmg') }}</p>
      </div>
    </div>

    <!-- Ejercicio por tiempo: horas, minutos y segundos -->
    <template v-if="timed">
      <DurationInput v-model="seconds" :label="activeLabel" />
      <p v-if="seconds > 3600" class="text-xs text-muted">{{ i18n.t('picker_time_cap') }}</p>
      <div class="grid grid-cols-4 gap-2">
        <button v-for="min in [5, 15, 30, 60]" :key="min" type="button" :disabled="loading" @click="seconds = min * 60"
          class="h-11 rounded-md border text-sm font-semibold tabular-nums transition active:scale-95"
          :class="seconds === min * 60 ? 'border-primary-500 bg-primary-500/15 text-primary-500' : 'border-border bg-foreground/[0.03] text-muted hover:text-foreground'">
          {{ formatDuration(min * 60) }}
        </button>
      </div>
    </template>

    <template v-else>
    <!-- Custom counter -->
    <!-- grid garantiza que el + nunca se empuje fuera, sin importar el min-width del input -->
    <div class="grid items-center gap-2" style="grid-template-columns: 3.5rem 1fr 3.5rem">
      <button
        @click="decrementReps"
        :disabled="loading || selectedReps <= 1"
        class="touch-action-manipulation h-16 w-full rounded-md border border-border/80 bg-foreground/[0.08] text-foreground font-bold active:scale-95 disabled:opacity-30 flex items-center justify-center hover:bg-foreground/[0.12] transition-colors"
        :aria-label="i18n.t('x_rep_remove')"
      >
        <Minus class="w-5 h-5" />
      </button>
      <input
        v-model.number="selectedReps"
        type="number"
        min="1"
        inputmode="numeric"
        pattern="[0-9]*"
        class="touch-action-manipulation h-16 w-full min-w-0 rounded-md border border-border bg-foreground/[0.03] px-2 text-center text-4xl font-semibold tabular-nums text-foreground focus:outline-none focus:border-primary-500/50 focus:ring-2 focus:ring-primary-500/20 transition-all"
      />
      <button
        @click="incrementReps"
        :disabled="loading"
        class="touch-action-manipulation h-16 w-full rounded-md border border-primary-500/40 bg-primary-500/10 text-primary-500 font-bold active:scale-95 disabled:opacity-30 flex items-center justify-center hover:bg-primary-500/20 transition-colors"
        :aria-label="i18n.t('x_rep_add')"
      >
        <Plus class="w-5 h-5" />
      </button>
    </div>

    <!-- Atajos de cantidad -->
    <div class="grid grid-cols-4 gap-2">
      <button
        v-for="preset in quickPresets"
        :key="preset"
        type="button"
        @click="setReps(preset)"
        :disabled="loading"
        class="touch-action-manipulation h-11 rounded-md border text-base font-semibold tabular-nums transition active:scale-95"
        :class="selectedReps === preset
          ? 'border-primary-500 bg-primary-500/15 text-primary-500'
          : 'border-border bg-foreground/[0.03] text-muted hover:text-foreground'"
      >
        {{ preset }}
      </button>
    </div>

    </template>

    <!-- Lastre: disponible en cualquier ejercicio de repeticiones -->
    <button v-if="!timed && !showWeight" type="button" class="self-start text-sm font-semibold text-primary-500" @click="weightOpen = true">+ {{ i18n.t('picker_add_weight') }}</button>
    <transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="-translate-y-1 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="-translate-y-1 opacity-0"
    >
      <div v-if="!timed && showWeight" class="flex items-center gap-3 rounded-2xl border border-accent/25 bg-accent/5 px-4 py-3">
        <p class="text-xs font-semibold text-accent/80 shrink-0">{{ uiText.extraWeight }}</p>
        <div class="relative flex-1">
          <input
            v-model.number="addedWeight"
            type="number" min="0" step="0.5" inputmode="decimal" placeholder="0"
            class="h-10 w-full rounded-xl border border-accent/20 bg-black/10 px-3 pr-10 text-sm font-bold text-accent focus:outline-none focus:border-accent/50"
          />
          <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-accent/60">KG</span>
        </div>
      </div>
    </transition>

    <!-- CTA -->
    <button
      @click="submitReps"
      :disabled="!canSubmit"
      class="touch-action-manipulation h-14 w-full rounded-md bg-primary-500 hover:bg-primary-600 active:bg-primary-700 disabled:opacity-40 disabled:grayscale text-white font-bold text-base tracking-tight transition-all active:scale-[0.98] flex items-center justify-center gap-2.5"
    >
      <Check v-if="!loading" class="w-5 h-5" />
      <div v-else class="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
      <span>{{ ctaText }}</span>
    </button>

  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { Check, Plus, Minus } from 'lucide-vue-next';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import DurationInput from '@/components/training/DurationInput.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { formatDuration } from '@/utils/duration';
import { getLastLogFor } from '@/utils/lastLog';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useRepLogger } from '@/composables/useRepLogger';
import { estimateDamage } from '@/utils/damageCalculator';
import { useEnergyStore } from '@/stores/energy';

const { loading, logReps } = useRepLogger();
const authStore = useAuthStore();
const props = defineProps({
  exerciseType: {
    type: String,
    default: 'pullups'
  }
});

const i18n = useI18nStore();
const { isTimed, nameOf } = useExerciseUnits();
const timed = computed(() => isTimed(props.exerciseType));
const seconds = ref(0);
const emit = defineEmits(['updated']);
// Cantidades sugeridas y cantidad inicial según «tu energía hoy» (Vibe);
// fuera de Vibe es el perfil 'mid', idéntico al comportamiento de siempre.
const energyStore = useEnergyStore();
const selectedReps = ref(energyStore.profile.defaultReps);
const addedWeight = ref(null);
const weightOpen = ref(false);
const showWeight = computed(() => weightOpen.value || props.exerciseType === 'weighted_pullups' || !!addedWeight.value);
// Cada ejercicio se abre con lo último que registraste en él.
watch(() => props.exerciseType, (slug) => {
  const previous = getLastLogFor(authStore.user?.id, slug);
  selectedReps.value = previous && !previous.timed ? previous.count : energyStore.profile.defaultReps;
  seconds.value = previous?.timed ? previous.count : 0;
  addedWeight.value = previous?.addedWeight || null;
  weightOpen.value = false;
}, { immediate: true });
const quickPresets = computed(() => energyStore.profile.presets);
watch(() => energyStore.effective, () => { selectedReps.value = energyStore.profile.defaultReps; });

const isEs = computed(() => i18n.locale !== 'en');

const uiText = computed(() => isEs.value
  ? { extraWeight: 'Lastre adicional', cta: 'Registrar' }
  : { extraWeight: 'Extra weight', cta: 'Log' });

const activeLabel = computed(() => {
  return nameOf(props.exerciseType);
});

const damagePreview = computed(() => {
  // Igual que el backend: 30 s = 1 repetición, ×1,5 y con tope de 1 h para el daño.
  const reps = timed.value ? (Math.min(seconds.value, 3600) / 30) * 1.5 : Number(selectedReps.value) || 0;
  return estimateDamage(authStore.user, reps, props.exerciseType);
});

const normalizedReps = computed(() => {
  const parsed = Number(selectedReps.value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.floor(parsed));
});

const canSubmit = computed(() => (timed.value ? seconds.value > 0 : normalizedReps.value > 0) && !loading.value);

const ctaText = computed(() => timed.value
  ? !seconds.value ? i18n.t('strike_pick_time') :
  `${uiText.value.cta} ${formatDuration(seconds.value)}`
  : `${uiText.value.cta} ${Math.max(1, normalizedReps.value)} ${i18n.t('ui_reps')}`);

const setReps = (value) => {
  selectedReps.value = value;
};

const incrementReps = () => {
  selectedReps.value = Math.max(1, normalizedReps.value + 1);
};

const decrementReps = () => {
  selectedReps.value = Math.max(1, normalizedReps.value - 1);
};

const submitReps = async () => {
  const repsToSubmit = timed.value ? seconds.value : Math.max(1, normalizedReps.value);
  const res = await logReps({
    count: repsToSubmit,
    exerciseType: props.exerciseType,
    addedWeight: addedWeight.value || 0,
    timed: timed.value,
  });
  if (res) emit('updated');
};
</script>

<style scoped>
.touch-action-manipulation { touch-action: manipulation; }

input[type='number']::-webkit-outer-spin-button,
input[type='number']::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

input[type='number'] {
  -moz-appearance: textfield;
  appearance: textfield;
}
</style>
