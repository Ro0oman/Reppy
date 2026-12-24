<template>
  <OsSheet :title="i18n.t(`qs_step${step}_title`)" :subtitle="i18n.t(`qs_step${step}_desc`)" :dismissible="!saving" @close="emit('close')">
    <div class="mb-5 flex gap-1.5" role="img" :aria-label="i18n.t('qs_progress', { n: step })">
      <i v-for="n in 3" :key="n" class="h-1 flex-1 rounded-full" :class="n <= step ? 'bg-primary-500' : 'bg-[var(--os-line-strong)]'"></i>
    </div>

    <!-- 1. Qué es Reppy -->
    <ul v-if="step === 1" class="os-rows">
      <li v-for="feature in FEATURES" :key="feature.id" class="flex items-center gap-3 py-3">
        <span class="os-tile"><component :is="feature.icon" class="h-5 w-5" /></span>
        <span class="min-w-0"><span class="block font-medium text-foreground">{{ i18n.t(`qs_card_${feature.id}_t`) }}</span><span class="block text-sm text-muted">{{ i18n.t(`qs_card_${feature.id}_d`) }}</span></span>
      </li>
    </ul>

    <!-- 2. Punto de partida (opcional) -->
    <div v-else-if="step === 2" class="space-y-6">
      <fieldset class="min-w-0">
        <legend class="os-section">{{ i18n.t('qs_level') }}</legend>
        <div class="mt-2 grid grid-cols-3 gap-2">
          <button v-for="option in LEVELS" :key="option.id" type="button" class="pick" :aria-pressed="level?.id === option.id" @click="pickLevel(option)">
            <span class="block font-medium">{{ i18n.t(`onb_level_${option.id}`) }}</span>
            <span class="block text-sm text-muted">{{ i18n.t('onb_level_goal', { n: option.goal }) }}</span>
          </button>
        </div>
      </fieldset>
      <fieldset class="min-w-0">
        <legend class="os-section">{{ i18n.t('qs_exercise') }}</legend>
        <div class="mt-2 grid grid-cols-4 gap-2">
          <button v-for="slug in STARTERS" :key="slug" type="button" class="pick flex flex-col items-center gap-1.5" :aria-pressed="exercise === slug" @click="exercise = slug">
            <ExerciseSigil :exercise="slug" :size="36" /><span class="text-sm">{{ nameOf(slug) }}</span>
          </button>
        </div>
      </fieldset>
    </div>

    <!-- 3. Cómo empezar: nada se registra sin decidirlo -->
    <div v-else class="space-y-3">
      <section class="os-card os-card--accent p-4">
        <div class="flex items-center gap-3">
          <ExerciseSigil :exercise="exercise" :size="44" />
          <div class="min-w-0"><h3 class="font-semibold text-foreground">{{ i18n.t('qs_opt_log_t') }}</h3><p class="text-sm text-muted">{{ nameOf(exercise) }}</p></div>
        </div>
        <div class="mt-3 grid auto-cols-fr grid-flow-col gap-2" role="group" :aria-label="i18n.t('qs_reps')">
          <button v-for="n in amounts" :key="n" type="button" class="pick text-center text-lg font-semibold tabular-nums" :aria-pressed="reps === n" :disabled="saving" @click="reps = n">{{ n }}</button>
        </div>
        <button type="button" class="os-command mt-3 w-full" :disabled="saving" @click="logFirst">{{ i18n.t('qs_log_cta', { n: reps }) }}</button>
      </section>
      <button v-for="option in OTHERS" :key="option.id" type="button" class="os-card flex w-full items-center gap-3 p-3.5 text-left transition-colors hover:bg-[var(--os-panel-raised)]" :disabled="saving" @click="leave(option.event)">
        <span class="os-tile"><component :is="option.icon" class="h-5 w-5" /></span>
        <span class="min-w-0 flex-1"><span class="block font-medium text-foreground">{{ i18n.t(`qs_opt_${option.id}_t`) }}</span><span class="block text-sm text-muted">{{ i18n.t(`qs_opt_${option.id}_d`) }}</span></span>
        <ChevronRight class="h-5 w-5 shrink-0 text-muted" />
      </button>
    </div>

    <template #footer>
      <div class="flex gap-2">
        <button v-if="step === 1" type="button" class="os-command os-command--quiet" @click="emit('close')">{{ i18n.t('qs_skip') }}</button>
        <button v-else type="button" class="os-command os-command--quiet" :disabled="saving" @click="step -= 1">{{ i18n.t('qs_back') }}</button>
        <button v-if="step < 3" type="button" class="os-command ml-auto min-w-[45%]" @click="step += 1">{{ i18n.t('qs_next') }}</button>
      </div>
    </template>
  </OsSheet>
</template>

<script setup>
// La bienvenida de quien acaba de llegar: tres pasos y a registrar.
import { ref } from 'vue';
import axios from 'axios';
import { ChevronRight, Compass, Dumbbell, Swords, Target, Trophy, Users } from 'lucide-vue-next';
import OsSheet from '@/components/os/OsSheet.vue';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { countedSet, settleCount } from '@/utils/countedSet';
import { getLocalDateString } from '@/utils/dateUtils.js';
import { markPushPromptEligible } from '@/utils/pushEligibility.js';

// close: se cierra sin más · start: ha registrado su primera serie · guide: quiere una rutina guiada.
const emit = defineEmits(['close', 'start', 'guide']);
const auth = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const { nameOf } = useExerciseUnits();

const FEATURES = [{ id: 'log', icon: Dumbbell }, { id: 'boss', icon: Swords }, { id: 'rank', icon: Trophy }, { id: 'friends', icon: Users }];
const STARTERS = ['pullups', 'pushups', 'dips', 'legs'];
// El nivel fija la meta diaria (si no, 50 para todo el mundo) y propone la primera serie.
const LEVELS = [
  { id: 'beginner', goal: 20, reps: 5 },
  { id: 'intermediate', goal: 50, reps: 10 },
  { id: 'advanced', goal: 100, reps: 20 },
];
const OTHERS = [{ id: 'guide', icon: Target, event: 'guide' }, { id: 'explore', icon: Compass, event: 'close' }];

// Quien viene de contar una serie sin cuenta empieza por guardarla.
const counted = countedSet();
const amounts = [...new Set([5, 10, 20, counted?.count ?? 10])].sort((a, b) => a - b);

const step = ref(counted ? 3 : 1);
const level = ref(null);
const exercise = ref(counted?.exercise ?? 'pullups');
const reps = ref(counted?.count ?? 10);
const saving = ref(false);
const pickLevel = (option) => {
  level.value = option;
  reps.value = option.reps;
};

// Si falla no pasa nada: se queda la meta de serie.
const saveGoal = async () => {
  if (level.value) await axios.patch('/api/users/profile', { daily_goal: level.value.goal }).catch(() => {});
};

const leave = async (event) => {
  saving.value = true;
  await saveGoal();
  await auth.fetchProfile(true).catch(() => {});
  emit(event);
};

const logFirst = async () => {
  saving.value = true;
  try {
    await axios.post('/api/reps', { count: reps.value, date: getLocalDateString(), exercise_type: exercise.value, added_weight: 0 });
    settleCount(exercise.value);
    await saveGoal();
    await auth.fetchProfile(true);
    markPushPromptEligible();
    notifications.notify(i18n.t('replog_reps', { n: reps.value }), 'success');
    emit('start', { exerciseType: exercise.value });
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('qs_log_error'), 'error');
  } finally {
    saving.value = false;
  }
};
</script>

<style scoped>
.pick {
  min-width: 0;
  min-height: 48px;
  padding: 8px 4px;
  border: 1px solid var(--os-line);
  border-radius: var(--os-radius);
  background: var(--os-panel-raised);
  color: var(--os-text);
  overflow-wrap: anywhere;
  transition: background-color var(--os-dur-fast) var(--os-ease), border-color var(--os-dur-fast) var(--os-ease);
}
.pick:hover { border-color: var(--os-line-strong); }
.pick[aria-pressed='true'] { border-color: var(--os-blue); background: color-mix(in srgb, var(--os-blue) 16%, var(--os-panel)); }
</style>
