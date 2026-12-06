<template>
  <!-- Hueco mientras llega el plan: el resto de la página no salta. -->
  <div v-if="!loaded" class="space-y-4 pt-1" aria-hidden="true">
    <div class="h-4 w-28 animate-pulse rounded bg-foreground/10"></div>
    <div class="h-28 animate-pulse rounded-2xl border border-border/60 bg-foreground/[0.03]"></div>
  </div>

  <template v-else>
    <section class="flex items-center justify-between gap-2 pt-1">
      <div class="flex items-center gap-2">
        <ClipboardList class="h-4 w-4 text-primary-500" aria-hidden="true" />
        <h2 class="os-label os-label--muted">{{ i18n.t('routines_mine') }}</h2>
      </div>
      <div class="flex items-center gap-2">
        <details v-if="training.activePlan" class="relative">
          <summary class="chip cursor-pointer list-none">
            {{ i18n.t('dash_active_plan') }}<template v-if="training.isPlanPaused"> · {{ i18n.t('dash_plan_paused') }}</template>
            <ChevronDown class="h-3.5 w-3.5" aria-hidden="true" />
          </summary>
          <div class="absolute right-0 top-full z-20 mt-1 w-56 space-y-1 rounded-lg border border-border bg-surface p-2 shadow-2xl">
            <p class="truncate px-2 py-1 text-xs text-muted">{{ i18n.t(training.activePlan.titleKey) }}</p>
            <button v-if="training.isPlanPaused" type="button" class="plan-action w-full" @click="resume">{{ i18n.t('dash_plan_resume') }}</button>
            <button v-else type="button" class="plan-action w-full" @click="pause">{{ i18n.t('dash_plan_pause') }}</button>
            <button type="button" class="plan-action w-full" @click="$emit('pick-plan')">{{ i18n.t('dash_plan_change') }}</button>
            <button type="button" class="plan-action w-full !text-red-400" @click="abandon">{{ i18n.t('dash_plan_abandon') }}</button>
          </div>
        </details>
        <button type="button" class="chip" @click="goRoutines">
          <LayoutGrid class="h-3.5 w-3.5" aria-hidden="true" />
          {{ i18n.t('routines_title') }}
        </button>
      </div>
    </section>

    <TodayWorkout v-if="showWorkout" :workout="training.todayWorkout" :completed-today="training.completedToday"
      :next-workout-preview="training.nextWorkoutPreview" :active-plan="training.activePlan" @completed="$emit('changed')" />

    <section v-if="showPromo" class="relative rounded-2xl border border-primary-500/30 bg-primary-500/[0.07] p-4 sm:p-5">
      <button type="button" class="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-lg border border-border bg-foreground/[0.04] text-muted transition hover:text-foreground active:scale-95"
        :aria-label="i18n.t('dash_plan_promo_hide')" @click="dismissPromo">
        <X aria-hidden="true" class="h-4 w-4" />
      </button>
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="min-w-0 pr-8 sm:pr-0">
          <p class="text-xs font-semibold text-primary-500">{{ i18n.t('dash_plan_promo_kicker') }}</p>
          <h3 class="mt-1.5 text-xl font-bold leading-tight tracking-tight text-foreground">{{ i18n.t('dash_plan_promo_title') }}</h3>
          <p class="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted/75">{{ i18n.t('dash_plan_promo_desc') }}</p>
        </div>
        <button type="button" class="btn-reppy w-full px-5 sm:w-auto" @click="$emit('pick-plan')">{{ i18n.t('dash_plan_promo_cta') }}</button>
      </div>
    </section>

    <section v-if="!showWorkout && !training.activePlan && !showPromo" class="rounded-2xl border border-dashed border-primary-500/30 bg-primary-500/[0.05] p-5 text-center">
      <Dumbbell class="mx-auto h-7 w-7 text-primary-500/70" aria-hidden="true" />
      <h3 class="mt-2 text-base font-bold text-foreground">{{ i18n.t('dash_no_routine_title') }}</h3>
      <p class="mx-auto mt-1 max-w-md text-sm text-muted/70">{{ i18n.t('dash_no_routine_desc') }}</p>
      <div class="mt-4 flex justify-center">
        <button type="button" class="btn-reppy px-5" @click="goRoutines">{{ i18n.t('dash_no_routine_cta') }}</button>
      </div>
    </section>
  </template>
</template>

<script setup>
// Rutina de hoy, gestión del plan activo y avisos cuando no hay plan.
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { ChevronDown, ClipboardList, Dumbbell, LayoutGrid, X } from 'lucide-vue-next';
import TodayWorkout from '@/components/training/TodayWorkout.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useTrainingStore } from '@/stores/training';

defineProps({ loaded: { type: Boolean, default: false } });
const emit = defineEmits(['changed', 'pick-plan']);

const router = useRouter();
const authStore = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const training = useTrainingStore();

const showWorkout = computed(() => !!training.todayWorkout || !!training.completedToday);
// «No volver a enseñarlo» vive en el servidor (users.onboarding_flags).
const promoDismissed = computed(() => authStore.user?.onboarding_flags?.plan_promo_dismissed === true);
const showPromo = computed(() => !training.activePlan && !promoDismissed.value);

const dismissPromo = () => authStore.setOnboardingFlag('plan_promo_dismissed', true);
const goRoutines = () => router.push({ name: 'routines', params: { lang: i18n.locale } });

const run = async (action, okKey, errorKey) => {
  try {
    await action();
    notifications.notify(i18n.t(okKey), 'success');
    emit('changed');
  } catch (error) {
    notifications.notify(i18n.t(errorKey), 'error');
  }
};
const pause = () => run(() => training.pausePlan(), 'dash_plan_paused_notify', 'dash_plan_pause_error');
const resume = () => run(() => training.resumePlan(), 'dash_plan_resumed_notify', 'dash_plan_resume_error');
const abandon = () => notifications.confirm(i18n.t('dash_plan_abandon_title'), i18n.t('dash_plan_abandon_confirm'),
  () => run(() => training.abandonPlan(), 'dash_plan_abandoned_notify', 'dash_plan_abandon_error'));
</script>

<style scoped>
.plan-action { border-radius: 0.75rem; border: 1px solid hsl(var(--border)); background: hsla(var(--foreground) / 0.04); padding: 0.5rem 0.75rem; color: hsl(var(--muted)); font-size: 0.72rem; font-weight: 600; transition: border-color 0.15s ease, color 0.15s ease, transform 0.15s ease; }
.plan-action:hover { border-color: hsl(var(--primary) / 0.35); color: hsl(var(--foreground)); }
.plan-action:active { transform: scale(0.97); }
.chip { display: inline-flex; align-items: center; gap: 0.375rem; border-radius: 9999px; border: 1px solid hsl(var(--primary) / 0.25); background: hsl(var(--primary) / 0.1); padding: 0.375rem 0.75rem; color: hsl(var(--primary)); font-size: 0.7rem; font-weight: 700; transition: background 0.15s ease, transform 0.15s ease; }
.chip:hover { background: hsl(var(--primary) / 0.18); }
.chip:active { transform: scale(0.96); }
</style>
