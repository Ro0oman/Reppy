<template>
  <!-- Hueco mientras llega el plan: el resto de la página no salta. -->
  <div v-if="!loaded" class="h-36 animate-pulse rounded-xl bg-[var(--os-panel)]" aria-hidden="true"></div>

  <section v-else>
    <div class="mb-3 flex items-center gap-2">
      <h2 class="os-section">{{ i18n.t('routines_mine') }}</h2>
      <router-link class="os-command os-command--sm os-command--quiet -mr-2 ml-auto" :to="routinesRoute">{{ i18n.t('dash_view_all') }}</router-link>
    </div>

    <div class="space-y-2.5">
      <TodayWorkout v-if="showWorkout" :workout="training.todayWorkout" :completed-today="training.completedToday"
        :next-workout-preview="training.nextWorkoutPreview" :is-custom="training.activePlan?.isCustom" @completed="emit('changed')">
        <template v-if="training.activePlan" #actions><button type="button" class="os-iconbtn -mr-2 -mt-1.5" :aria-label="i18n.t('routine_options')" @click="managing = true"><Ellipsis class="h-5 w-5" /></button></template>
      </TodayWorkout>

      <!-- En pausa -->
      <div v-else-if="training.activePlan" class="os-card flex items-center gap-3 p-3.5">
        <button type="button" class="flex min-w-0 flex-1 items-center gap-3 text-left" @click="managing = true">
          <span class="os-tile text-muted"><Pause class="h-5 w-5" /></span>
          <span class="min-w-0 flex-1"><span class="block font-medium text-foreground">{{ i18n.t(training.activePlan.titleKey) }}</span><span class="block text-sm text-muted">{{ i18n.t('dash_plan_paused') }}</span></span>
        </button>
        <button type="button" class="os-command os-command--sm" @click="planActions[0].run()">{{ i18n.t('dash_plan_resume') }}</button>
      </div>

      <div v-if="showPromo" class="os-card relative flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="min-w-0 pr-8 sm:pr-0">
          <h3 class="font-semibold text-foreground">{{ i18n.t('dash_plan_promo_title') }}</h3>
          <p class="mt-1 max-w-2xl text-sm text-muted">{{ i18n.t('dash_plan_promo_desc') }}</p>
        </div>
        <button type="button" class="os-command os-command--secondary sm:mr-10" @click="emit('pick-plan')">{{ i18n.t('dash_plan_promo_cta') }}</button>
        <span class="absolute right-1 top-1"><button type="button" class="os-iconbtn" :aria-label="i18n.t('dash_plan_promo_hide')" @click="dismissPromo"><X class="h-4 w-4" /></button></span>
      </div>

      <div v-if="!showWorkout && !training.activePlan && !showPromo" class="os-card flex items-center gap-3 p-3.5">
        <span class="os-tile text-muted"><Dumbbell class="h-5 w-5" /></span>
        <p class="min-w-0 flex-1"><span class="block font-medium text-foreground">{{ i18n.t('dash_no_routine_title') }}</span><span class="block text-sm text-muted">{{ i18n.t('dash_no_routine_desc') }}</span></p>
        <router-link class="os-command os-command--sm os-command--secondary" :to="routinesRoute">{{ i18n.t('dash_no_routine_cta') }}</router-link>
      </div>
    </div>

    <OsSheet :open="managing && !!training.activePlan" size="sm" :title="training.activePlan ? i18n.t(training.activePlan.titleKey) : ''" @close="managing = false">
      <div class="os-rows">
        <button v-for="action in planActions" :key="action.id" type="button" class="flex min-h-[52px] w-full items-center gap-3 text-left" :class="action.danger ? 'text-[var(--os-danger)]' : 'text-foreground'" @click="pick(action)">
          <component :is="action.icon" class="h-5 w-5 shrink-0" :class="{ 'text-muted': !action.danger }" />{{ i18n.t(action.label) }}
        </button>
      </div>
    </OsSheet>
  </section>
</template>

<script setup>
// Rutina de hoy, gestión del plan activo y avisos cuando no hay plan.
import { computed, ref } from 'vue';
import { ArrowLeftRight, Dumbbell, Ellipsis, LogOut, Pause, Play, X } from 'lucide-vue-next';
import OsSheet from '@/components/os/OsSheet.vue';
import TodayWorkout from '@/components/training/TodayWorkout.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useTrainingStore } from '@/stores/training';

defineProps({ loaded: { type: Boolean, default: false } });
const emit = defineEmits(['changed', 'pick-plan']);

const authStore = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const training = useTrainingStore();

const managing = ref(false);
const routinesRoute = computed(() => ({ name: 'routines', params: { lang: i18n.locale } }));
const showWorkout = computed(() => !!training.todayWorkout || !!training.completedToday);
// «No volver a enseñarlo» vive en el servidor (users.onboarding_flags).
const promoDismissed = computed(() => authStore.user?.onboarding_flags?.plan_promo_dismissed === true);
const showPromo = computed(() => !training.activePlan && !promoDismissed.value);
const dismissPromo = () => authStore.setOnboardingFlag('plan_promo_dismissed', true);

const run = async (action, okKey, errorKey) => {
  try {
    await action();
    notifications.notify(i18n.t(okKey), 'success');
    emit('changed');
  } catch (error) {
    notifications.notify(i18n.t(errorKey), 'error');
  }
};
const abandon = () => notifications.confirm(i18n.t('dash_plan_abandon_title'), i18n.t('dash_plan_abandon_confirm'),
  () => run(() => training.abandonPlan(), 'dash_plan_abandoned_notify', 'dash_plan_abandon_error'),
  { label: i18n.t('dash_plan_abandon'), danger: true });

const planActions = computed(() => [
  training.isPlanPaused
    ? { id: 'resume', label: 'dash_plan_resume', icon: Play, run: () => run(() => training.resumePlan(), 'dash_plan_resumed_notify', 'dash_plan_resume_error') }
    : { id: 'pause', label: 'dash_plan_pause', icon: Pause, run: () => run(() => training.pausePlan(), 'dash_plan_paused_notify', 'dash_plan_pause_error') },
  { id: 'change', label: 'dash_plan_change', icon: ArrowLeftRight, run: () => emit('pick-plan') },
  { id: 'abandon', label: 'dash_plan_abandon', icon: LogOut, danger: true, run: abandon },
]);
const pick = (action) => {
  managing.value = false;
  action.run();
};
</script>
