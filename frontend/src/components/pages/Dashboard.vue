<template>
  <div class="os-page os-page--wide !gap-4 pb-24 sm:!gap-6">
    <!-- Registrar es lo primero de la pantalla: poco también cuenta. -->
    <section ref="repsInputSection" class="os-card log-card p-3.5 sm:p-4" :class="{ 'log-card--on': highlightRepsInput }">
      <div class="mb-3 flex items-baseline justify-between gap-2">
        <h2 class="os-section">{{ i18n.t('dash_quick_log') }}</h2>
        <span class="text-sm tabular-nums text-muted"><b class="font-semibold text-foreground">{{ animatedTodayProgress }}</b> / {{ stats.dailyGoal }} {{ i18n.t('dash_pts_short') }} · {{ i18n.t('comp_today') }}</span>
      </div>
      <div class="space-y-4">
        <EnergyPicker />
        <HitTally :first-pending="!!stats.overall && stats.overall.todayReps === 0" />
        <QuickStrike :origin="bossOrigin" @updated="refreshAfterLog" />
        <div class="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
          <ExerciseSelector v-model="exercise" @favorites="pickFavorite" />
          <RepsInput :exercise-type="exercise" :rates="stats.combatPower?.rates" :origin="bossOrigin" @updated="refreshAfterLog" />
        </div>
      </div>
    </section>

    <!-- El jefe: vida, imagen, tu golpe y la entrada a la batalla -->
    <BossCard ref="bossCardRef" :power="stats.combatPower" />

    <!-- ¿Puedes prestigiar? Solo aparece cuando se cumple el requisito -->
    <PrestigeReadyBanner />

    <!-- Hoy: meta, racha, retos y reto semanal -->
    <TodayBlock ref="todayRef" :progress="animatedTodayProgress" :goal="stats.dailyGoal" :percent="dayPercent" />

    <TrainingPlanSection :loaded="guidedTrainingStateLoaded" @changed="fetchData" @pick-plan="openPlanPicker" />

    <!-- Lo que no está en la barra de abajo -->
    <nav class="grid grid-cols-4 gap-2 sm:gap-3">
      <router-link v-for="st in campStations" :key="st.id" :to="st.to" class="os-card station">
        <span class="os-tile"><component :is="st.icon" class="h-5 w-5" /></span>
        <span class="text-sm">{{ st.label }}</span>
        <span v-if="st.count > 0" class="os-count station__mark">{{ st.count }}</span>
        <span v-else-if="st.dot" class="station__mark h-2 w-2 rounded-full bg-primary-500"></span>
      </router-link>
    </nav>

    <!-- Tu nivel: abre el árbol de habilidades -->
    <button type="button" class="os-card flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-[var(--os-panel-raised)]" @click="skillTreeStore.openModal()">
      <AvatarFrame :src="authStore.user?.avatar_url" :border-css="authStore.user?.border_css" :size="56" class="shrink-0" />
      <span class="min-w-0 flex-1">
        <span class="flex flex-wrap items-center gap-2"><span class="os-section">{{ i18n.t('dmg_level') }} {{ authStore.user?.current_level || 1 }}</span><span v-if="skillTreeStore.skillPoints > 0" class="os-chip os-chip--accent">{{ i18n.tn('skilltree_points_available', skillTreeStore.skillPoints) }}</span></span>
        <span class="os-minibar mt-2 block"><i :style="{ width: `${levelPercent}%` }"></i></span>
        <span class="mt-1.5 block text-sm tabular-nums text-muted">{{ i18n.n(levelXp, 0) }} / {{ i18n.n(levelXpNeeded, 0) }} XP</span>
      </span>
      <ChevronRight class="h-5 w-5 shrink-0 text-muted" />
    </button>

    <!-- Cuánto falta para el próximo prestigio (cuando ya se puede, lo anuncia el aviso de arriba) -->
    <PrestigeProgress hide-when-eligible />

    <SkillTreeModal />

    <QuickStartOnboardingModal
      :show="showQuickStartModal"
      @close="handleCloseQuickStartModal"
      @start="handleStartQuickStart"
      @guide="handleQuickStartGuide"
    />
    <GoalOnboardingModal
      :show="showGoalOnboarding"
      @close="handleGoalOnboardingClose"
      @selected="handleGuidedPlanSelected"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, reactive, watch, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import axios from 'axios';
import { ChevronRight, ClipboardList, Gift, Shield, ShoppingBag } from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useTrainingStore } from '@/stores/training';
import { useSkillTreeStore } from '@/stores/skilltree';
import { useBadgesStore } from '@/stores/badges';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import RepsInput from '@/components/training/RepsInput.vue';
import QuickStrike from '@/components/training/QuickStrike.vue';
import HitTally from '@/components/training/HitTally.vue';
import ExerciseSelector from '@/components/training/ExerciseSelector.vue';
import BossCard from '@/components/boss/BossCard.vue';
import TodayBlock from '@/components/dashboard/TodayBlock.vue';
import PrestigeReadyBanner from '@/components/dashboard/PrestigeReadyBanner.vue';
import PrestigeProgress from '@/components/ui/PrestigeProgress.vue';
import TrainingPlanSection from '@/components/dashboard/TrainingPlanSection.vue';
import EnergyPicker from '@/components/training/EnergyPicker.vue';
import QuickStartOnboardingModal from '@/components/modals/QuickStartOnboardingModal.vue';
import GoalOnboardingModal from '@/components/modals/GoalOnboardingModal.vue';
import SkillTreeModal from '@/components/dashboard/SkillTreeModal.vue';
import { getLocalDateString } from '@/utils/dateUtils.js';
import { celebrate } from '@/utils/celebrate';
import { useActiveBoosts } from '@/composables/useActiveBoosts';
import { useExerciseChoice } from '@/composables/useExerciseChoice';

const authStore = useAuthStore();
const i18n = useI18nStore();
const notificationStore = useNotificationStore();
const trainingStore = useTrainingStore();
const skillTreeStore = useSkillTreeStore();
const badgesStore = useBadgesStore();

const campStations = computed(() => [
  { id: 'missions', icon: ClipboardList, label: i18n.t('camp_station_missions'),
    to: { name: 'missions', params: { lang: i18n.locale } }, count: badgesStore.missions_claimable },
  { id: 'chests', icon: Gift, label: i18n.t('camp_station_chests'),
    to: { name: 'inventory', params: { lang: i18n.locale }, query: { tab: 'bag' } }, count: badgesStore.chests_total },
  { id: 'gear', icon: Shield, label: i18n.t('camp_station_gear'),
    to: { name: 'inventory', params: { lang: i18n.locale } }, dot: badgesStore.inventory_new },
  { id: 'shop', icon: ShoppingBag, label: i18n.t('camp_station_shop'),
    to: { name: 'shop', params: { lang: i18n.locale } } },
]);

const route = useRoute();
const { exercise, pickFavorite } = useExerciseChoice();

const bossCardRef = ref(null);
const todayRef = ref(null);
const showQuickStartModal = ref(false);
const showGoalOnboarding = ref(false);
const highlightRepsInput = ref(false);
const repsInputSection = ref(null);
// Los golpes salen sobre el jefe si se está viendo.
const bossOrigin = () => bossCardRef.value?.getOrigin();
const quickStartEvaluated = ref(false);
const guidedTrainingStateLoaded = ref(false);
const QUICKSTART_SEEN_PREFIX = 'reppy_quickstart_seen_v1';
const GOAL_ONBOARDING_DISMISSED_PREFIX = 'reppy_goal_onboarding_dismissed_v1';
const PLAN_PROMO_DISMISSED_PREFIX = 'reppy_plan_promo_dismissed_v1';
const FIRST_REP_CELEBRATED_PREFIX = 'reppy_first_rep_celebrated_v1';

// Scroll lock when modals are active
watch([showQuickStartModal, showGoalOnboarding], ([quickStartModal, goalOnboarding]) => {
  if (quickStartModal || goalOnboarding) {
    document.body.style.overflow = 'hidden';
  } else {
    document.body.style.overflow = '';
  }
});

const getQuickStartStorageKey = () => `${QUICKSTART_SEEN_PREFIX}:${authStore.user?.id || 'guest'}`;
const getGoalOnboardingDismissedKey = () => `${GOAL_ONBOARDING_DISMISSED_PREFIX}:${authStore.user?.id || 'guest'}`;
const getPlanPromoDismissedKey = () => `${PLAN_PROMO_DISMISSED_PREFIX}:${authStore.user?.id || 'guest'}`;
const getFirstRepCelebratedKey = () => `${FIRST_REP_CELEBRATED_PREFIX}:${authStore.user?.id || 'guest'}`;

// One-shot celebration the very first time a user goes from 0 → first logged rep.
// Guarded per-user in localStorage so it never fires twice.
const maybeCelebrateFirstRep = () => {
  if (typeof window === 'undefined') return;
  const key = getFirstRepCelebratedKey();
  if (localStorage.getItem(key) === '1') return;
  localStorage.setItem(key, '1');

  notificationStore.notify(i18n.t('dash_first_rep_celebrate'), 'success');
  celebrate({ particleCount: 110, spread: 90 });
};

// El estado del onboarding vive en el servidor (users.onboarding_flags). Lo que ya
// estuviera en localStorage de versiones anteriores cuenta como visto y se sube al
// servidor la primera vez, para no volver a enseñar nada a quien ya lo vio.
const onboardingFlag = (key) => authStore.user?.onboarding_flags?.[key] === true;
const readOnboardingFlag = (key, legacyKey) => {
  if (onboardingFlag(key)) return true;
  if (typeof window !== 'undefined' && localStorage.getItem(legacyKey) === '1') {
    authStore.setOnboardingFlag(key, true);
    return true;
  }
  return false;
};

const hasSeenQuickStart = () => {
  if (typeof window === 'undefined') return true;
  return readOnboardingFlag('quickstart_seen', getQuickStartStorageKey());
};

const markQuickStartSeen = () => {
  authStore.setOnboardingFlag('quickstart_seen', true);
};

const shouldShowQuickStart = (totalRepsCount) => {
  if (!authStore.user) return false;
  // "Al grano": brand-new users (incl. the guided-onboarding cohort) log FIRST.
  // The guided-plan choice is offered later, not as the first gate.
  if (trainingStore.onboardingCompleted) return false;
  if (hasSeenQuickStart()) return false;
  return Number(totalRepsCount || 0) <= 20;
};

const hasDismissedGoalOnboarding = () => {
  if (typeof window === 'undefined') return false;
  return readOnboardingFlag('goal_dismissed', getGoalOnboardingDismissedKey());
};

const markGoalOnboardingDismissed = () => {
  authStore.setOnboardingFlag('goal_dismissed', true);
};

const clearGoalOnboardingDismissed = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(getGoalOnboardingDismissedKey());
  authStore.setOnboardingFlag('goal_dismissed', false);
};

const clearPlanPromoDismissed = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(getPlanPromoDismissedKey());
  authStore.setOnboardingFlag('plan_promo_dismissed', false);
};


// Lleva la vista al registro (arriba del todo) y lo resalta un momento.
const scrollToRepsInput = async () => {
  await nextTick();
  repsInputSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  highlightRepsInput.value = true;
  setTimeout(() => { highlightRepsInput.value = false; }, 1200);
};

const handleCloseQuickStartModal = () => {
  markQuickStartSeen();
  showQuickStartModal.value = false;
};

const handleStartQuickStart = async (payload = null) => {
  markQuickStartSeen();
  showQuickStartModal.value = false;
  if (payload?.exerciseType) {
    exercise.value = payload.exerciseType;
  }
  await fetchData();
  await scrollToRepsInput();
};

// «Seguir una guía» desde el primer uso: se cierra la bienvenida y se abre el selector de planes.
const handleQuickStartGuide = async () => {
  markQuickStartSeen();
  showQuickStartModal.value = false;
  await authStore.fetchProfile(true).catch(() => {});
  openPlanPicker();
};

const handleLogQueryIntent = async () => {
  if (route.query.log !== '1') return;
  await nextTick();
  await scrollToRepsInput();
};

const stats = reactive({
  dailyGoal: 50,
  overall: null, // totales de todos los ejercicios
  combatPower: null, // lo que pega una repetición, y de qué depende
});

// La meta diaria suma todos los ejercicios.
const todayProgress = computed(() => stats.overall?.todayReps || 0);
const dayPercent = computed(() => Math.min(100, Math.round((todayProgress.value / Math.max(1, stats.dailyGoal)) * 100)));

const levelXp = computed(() => Math.max(0, Number(authStore.user?.xp_into_level) || 0));
const levelXpNeeded = computed(() => Math.max(1, Number(authStore.user?.xp_for_next_level) || 1));
const levelPercent = computed(() => Math.min(100, (levelXp.value / levelXpNeeded.value) * 100));

// Count-up: the ring number tweens to the new total after logging instead of
// snapping, giving the primary action a small celebratory beat. The ring stroke
// already animates via CSS; this just animates the displayed figure.
const animatedTodayProgress = ref(0);
let progressRaf = null;
watch(todayProgress, (to, from) => {
  if (typeof window === 'undefined') { animatedTodayProgress.value = to; return; }
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  // When hidden, rAF is paused — set directly so the figure never stays stale.
  if (reduceMotion || document.hidden) { animatedTodayProgress.value = to; return; }
  const start = Number(from) || 0;
  const startTime = performance.now();
  const duration = 600;
  cancelAnimationFrame(progressRaf);
  const step = (now) => {
    const p = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    animatedTodayProgress.value = Math.round(start + (to - start) * eased);
    if (p < 1) progressRaf = requestAnimationFrame(step);
  };
  progressRaf = requestAnimationFrame(step);
}, { immediate: true });


// Al acabarse una poción cambia lo que pegas.
const { activeTypes } = useActiveBoosts();
watch(activeTypes, (types, before) => { if (types.length < before.length) refreshAfterLog(); });

const fetchStats = async () => {
  const { data } = await axios.get('/api/reps/stats', { params: { today: getLocalDateString(), t: Date.now() } });
  stats.dailyGoal = data.dailyGoal || 50;
  stats.overall = data.overall;
  stats.combatPower = data.combatPower;
};

// Lightweight refresh after a rep mutation (log/edit/delete) or a potion expiry.
// Updates the figures IN PLACE, without flipping
// `guidedTrainingStateLoaded` (which unmounts half the dashboard) or re-running
// onboarding — that's what used to cause the jarring scroll jump.
const refreshAfterLog = async () => {
  try {
    const isFirstEver = stats.overall?.totalReps === 0;
    await fetchStats();
    await Promise.all([
      todayRef.value?.refresh(),
      authStore.fetchProfile(),
      trainingStore.fetchMine()
    ]);
    bossCardRef.value?.refresh();
    // 0 → first ever rep: celebrate the start of the journey (once per user).
    if (isFirstEver && stats.overall.totalReps > 0) maybeCelebrateFirstRep();
  } catch (error) {
    console.error('Error refreshing dashboard:', error);
  }
};

// Full load: figures + streak, missions, guided plan, boss
// + first-run onboarding. Used on mount and after a plan mutation.
// IMPORTANT: it never flips `guidedTrainingStateLoaded` back to false. Once the
// layout is up it stays mounted; only the data inside refreshes. Flipping it off
// mid-load is what made the cards appear → disappear → reappear on every reload.
// `skipFetchMine`: on initial mount, onMounted already calls fetchMine() to
// reveal the layout early, so fetchData skips it to avoid a duplicate
// GET /api/training/me. Mutation-triggered calls keep the default (refresh it).
const fetchData = async ({ skipFetchMine = false } = {}) => {
  try {
    await fetchStats();
    await Promise.all([
      todayRef.value?.refresh(),
      authStore.fetchProfile(),
      ...(skipFetchMine ? [] : [trainingStore.fetchMine()])
    ]);
    guidedTrainingStateLoaded.value = true;

    bossCardRef.value?.refresh();

    if (!quickStartEvaluated.value) {
      quickStartEvaluated.value = true;
      await authStore.fetchProfile().catch(() => {});
      if (shouldShowQuickStart(stats.overall.totalReps)) {
        // Log-first activation: pick exercise → log first set, immediate reward.
        showQuickStartModal.value = true;
      } else if (trainingStore.canShowOnboarding && !hasDismissedGoalOnboarding()) {
        // Returning new user who already logged → now offer a guided plan.
        showGoalOnboarding.value = true;
      }
    }

  } catch (error) {
    console.error('Error fetching data:', error);
    guidedTrainingStateLoaded.value = true;
  }
};

watch(
  () => route.query.log,
  () => {
    handleLogQueryIntent();
  }
);

const handleGuidedPlanSelected = async () => {
  clearGoalOnboardingDismissed();
  clearPlanPromoDismissed();
  await fetchData();
};

const handleGoalOnboardingClose = (payload = {}) => {
  showGoalOnboarding.value = false;

  if (
    payload?.reason === 'dismissed' &&
    trainingStore.canShowOnboarding &&
    !trainingStore.activePlan
  ) {
    markGoalOnboardingDismissed();
  }
};

const openPlanPicker = () => {
  clearGoalOnboardingDismissed();
  clearPlanPromoDismissed();
  showGoalOnboarding.value = true;
};

onMounted(async () => {
  // Populate the skill-point pill on the "Tu nivel" card (modal refetches on open).
  skillTreeStore.fetchTree();

  // Check for exercise pre-selection from query params
  const urlParams = new URLSearchParams(window.location.search);
  const exerciseParam = urlParams.get('exercise');
  if (exerciseParam) {
    exercise.value = exerciseParam;
  }

  // Don't let a single endpoint hiccup blank the whole dashboard.
  await trainingStore.fetchPlans().catch((e) => console.error('fetchPlans failed:', e));
  await trainingStore.fetchMine().catch((e) => console.error('fetchMine failed:', e));
  // Reveal the layout once, as soon as the plan/workout shape is known. From here
  // it stays mounted; the heavier per-exercise data fills in below without
  // unmounting anything (static layout, progressive load).
  guidedTrainingStateLoaded.value = true;
  // Onboarding-modal choice lives in a single place (fetchData → quickStart
  // evaluation), decided once on real data. Deciding here too — on a stale
  // totalReps of 0 — was the fragile bit that risked two modals stacking.

  fetchData({ skipFetchMine: true });
  handleLogQueryIntent();
});

onUnmounted(() => {
  if (progressRaf) cancelAnimationFrame(progressRaf);
});

</script>

<style scoped>
.log-card { scroll-margin-top: 72px; transition: border-color var(--os-dur-enter) var(--os-ease); }
.log-card--on { border-color: var(--os-blue); }
.station { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 4px 10px; color: var(--os-text); transition: background-color var(--os-dur-fast) var(--os-ease); }
.station:hover { background: var(--os-panel-raised); }
.station__mark { position: absolute; top: 8px; right: 8px; }
</style>
