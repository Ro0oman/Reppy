<template>
  <div class="os-dashboard max-w-7xl mx-auto w-full px-4 space-y-4 sm:space-y-6 pt-2 sm:pt-4 animate-in fade-in slide-in-from-bottom-4 duration-700"
    :class="'pb-24'">

    <!-- Registrar es lo primero de la pantalla: poco también cuenta. -->
    <section ref="repsInputSection" class="log-card" :class="highlightRepsInput ? 'ring-2 ring-primary-500/60' : ''">
      <div class="mb-3 flex items-baseline justify-between gap-2">
        <h2 class="text-base font-semibold text-foreground">{{ i18n.t('dash_quick_log') }}</h2>
        <span class="text-xs text-muted tabular-nums"><b class="text-sm text-primary-500">{{ animatedTodayProgress }}</b> / {{ stats.dailyGoal }} {{ i18n.t('dash_pts_short') }} · {{ i18n.t('comp_today') }}</span>
      </div>
      <div class="space-y-3">
        <EnergyPicker />
        <HitTally :first-pending="!!overall && overall.todayReps === 0" />
        <QuickStrike @updated="refreshAfterLog" />
        <div class="grid gap-3 lg:grid-cols-2 lg:items-start lg:gap-5">
          <ExerciseSelector v-model="activeExercise" compact hide-overview class="w-full" @favorites="pickFavorite" />
          <RepsInput :exercise-type="logExercise" @updated="refreshAfterLog" class="w-full" />
        </div>
      </div>
    </section>

    <!-- El jefe: vida, imagen, tu golpe y la entrada a la batalla -->
    <BossCard ref="bossCardRef" :power="isLoading ? null : stats.combatPower" :boosts="activePotions" />

    <!-- ¿Puedes prestigiar? Solo aparece cuando se cumple el requisito -->
    <PrestigeReadyBanner />

    <!-- Hoy: meta, racha, retos y reto semanal -->
    <TodayBlock ref="todayRef" :progress="animatedTodayProgress" :goal="stats.dailyGoal" :percent="dayRingPercent" />

    <TrainingPlanSection :loaded="guidedTrainingStateLoaded" @changed="fetchData" @pick-plan="openPlanPicker" />

    <!-- ✦ ESTACIONES DEL CAMPAMENTO — gestión entre batallas (rutas existentes) ✦ -->
    <div class="grid grid-cols-4 gap-2 sm:gap-3">
      <router-link v-for="st in campStations" :key="st.id" :to="st.to"
        class="group os-station relative flex flex-col items-center justify-center gap-1.5 py-3 transition-all active:scale-[0.97]">
        <span class="os-station__icon flex h-9 w-9 items-center justify-center transition-transform group-hover:scale-105">
          <component :is="st.icon" class="h-[18px] w-[18px]" />
        </span>
        <span class="os-station__label">{{ st.label }}</span>
        <span v-if="st.count > 0"
          class="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-xs font-black text-white ring-2 ring-background">
          {{ st.count }}
        </span>
        <span v-else-if="st.dot"
          class="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-background"></span>
      </router-link>
    </div>


    <!-- ✦ BOSS LEVEL — tap to open the skill tree (Senda del Boss) ✦ -->
    <div
      class="tap-card relative overflow-hidden rounded-3xl border border-border/60 bg-foreground/[0.03] p-4 sm:p-5"
      role="button"
      tabindex="0"
      @click="skillTreeStore.openModal()"
      @keydown.enter="skillTreeStore.openModal()"
    >
      <ChevronRight class="absolute right-3 top-3 h-4 w-4 text-muted/40" aria-hidden="true" />
      <div class="flex items-center gap-4">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <p class="text-xs font-semibold text-muted">{{ i18n.t('dash_boss_level') }}</p>
            <span
              v-if="skillTreeStore.skillPoints > 0"
              class="rounded-full bg-[hsl(var(--neon))]/15 px-2 py-0.5 text-[10px] font-bold text-[hsl(var(--neon))] glow-neon"
            >{{ i18n.t('skilltree_points_available', { n: skillTreeStore.skillPoints }) }}</span>
          </div>
          <p class="mt-0.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground leading-none">
            {{ i18n.t('comp_level_short') }} {{ userLevel }}
          </p>
          <div class="mt-3 h-2 rounded-full bg-foreground/10 overflow-hidden">
            <div
              class="h-full rounded-full transition-all duration-700"
              :style="{ width: bossXpPercent + '%', background: 'linear-gradient(90deg, hsl(var(--neon)), hsl(var(--neon-violet)))' }"
            ></div>
          </div>
          <p class="mt-1.5 text-[11px] text-muted/70 tabular-nums">{{ fmtNum(bossXpInto) }} / {{ fmtNum(bossXpFor) }} XP</p>
        </div>
        <div class="relative shrink-0 grid place-items-center">
          <div class="absolute inset-0 rounded-2xl glow-neon"></div>
          <AvatarFrame
            :src="authStore.user?.avatar_url"
            :border-css="authStore.user?.border_css"
            :size="isMobile ? 58 : 68"
            class="relative rounded-2xl"
          />
        </div>
      </div>
    </div>

    <!-- Cuánto falta para el próximo prestigio (cuando ya se puede, lo anuncia el aviso de arriba) -->
    <PrestigeProgress hide-when-eligible />

    <!-- ✦ SKILL TREE modal (opened from the "Tu nivel" card) ✦ -->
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
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import { Check, ChevronRight, ClipboardList, Gift, Shield, ShoppingBag } from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useTrainingStore } from '@/stores/training';
import { useBossStore } from '@/stores/boss';
import { useSkillTreeStore } from '@/stores/skilltree';
import { useBadgesStore } from '@/stores/badges';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import RepsInput from '@/components/training/RepsInput.vue';
import QuickStrike from '@/components/training/QuickStrike.vue';
import HitTally from '@/components/training/HitTally.vue';
import { getLastLog } from '@/utils/lastLog';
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
import { useEnergyStore } from '@/stores/energy';
import { getLocalDateString } from '@/utils/dateUtils.js';
import { buildActiveBoosts } from '@/utils/activeBuffs';

const authStore = useAuthStore();
const i18n = useI18nStore();
const notificationStore = useNotificationStore();
const trainingStore = useTrainingStore();
const bossStore = useBossStore();
const skillTreeStore = useSkillTreeStore();
const badgesStore = useBadgesStore();

// Camp "stations": quick access to the RPG-loop destinations that are NOT in the
// bottom nav. Counts come from the shared badges store (fetched in App init).
const campStations = computed(() => [
  { id: 'missions', icon: ClipboardList, label: i18n.t('camp_station_missions'),
    to: { name: 'missions', params: { lang: i18n.locale } }, count: badgesStore.missions_claimable },
  { id: 'chests', icon: Gift, label: i18n.t('camp_station_chests'),
    to: { name: 'inventory', params: { lang: i18n.locale }, query: { cat: 'chests' } }, count: badgesStore.chests_total },
  { id: 'gear', icon: Shield, label: i18n.t('camp_station_gear'),
    to: { name: 'inventory', params: { lang: i18n.locale }, query: { tab: 'customization' } }, dot: badgesStore.inventory_new },
  { id: 'shop', icon: ShoppingBag, label: i18n.t('camp_station_shop'),
    to: { name: 'shop', params: { lang: i18n.locale } } },
]);

const router = useRouter();
const route = useRoute();

const reps = ref([]);
const totalReps = ref(0);
// Totales de todos los ejercicios (stats.overall); null hasta que llegan.
const overall = ref(null);
// Se abre con lo último que registraste.
const remembered = getLastLog(authStore.user?.id)?.exerciseType;
const activeExercise = ref(remembered || 'pullups');
// Sin historial en este dispositivo manda el primer favorito.
const pickFavorite = (slugs) => {
  if (!remembered && slugs.length && activeExercise.value === 'pullups' && !slugs.includes('pullups')) activeExercise.value = slugs[0];
};
// «Tu energía hoy» (Vibe): con energía baja se preselecciona un ejercicio más suave.
// Solo si el usuario no había cambiado el ejercicio; al subir la energía se deshace.
const energyStore = useEnergyStore();
let exerciseFromEnergy = false;
watch(() => energyStore.profile.exercise, (suggested) => {
  if (suggested && activeExercise.value === 'pullups') {
    activeExercise.value = suggested;
    exerciseFromEnergy = true;
  } else if (!suggested && exerciseFromEnergy) {
    activeExercise.value = 'pullups';
    exerciseFromEnergy = false;
  }
}, { immediate: true });
// Si el usuario elige otro ejercicio a mano, la energía deja de tocarlo.
watch(activeExercise, (ex) => {
  if (ex !== energyStore.profile.exercise) exerciseFromEnergy = false;
});
const bossCardRef = ref(null);
const todayRef = ref(null);
const isLoading = ref(false);
const showQuickStartModal = ref(false);
const showGoalOnboarding = ref(false);
const goRoutines = () => router.push({ name: 'routines', params: { lang: i18n.locale } });
const highlightRepsInput = ref(false);
const repsInputSection = ref(null);
const isMobile = ref(typeof window !== 'undefined' ? window.innerWidth < 768 : true);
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
// Bigger confetti than the streak beat + a dedicated toast, marking the start of
// their journey. Guarded per-user in localStorage so it never fires twice.
const maybeCelebrateFirstRep = async () => {
  if (typeof window === 'undefined') return;
  const key = getFirstRepCelebratedKey();
  if (localStorage.getItem(key) === '1') return;
  localStorage.setItem(key, '1');

  notificationStore.notify(i18n.t('dash_first_rep_celebrate'), 'success');
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if (reduceMotion) return;
  try {
    const { default: confetti } = await import('canvas-confetti');
    confetti({
      particleCount: 110,
      spread: 90,
      startVelocity: 38,
      origin: { y: 0.55 },
      colors: ['#3b82f6', '#60a5fa', '#34d399', '#fbbf24', '#ffffff']
    });
  } catch (_) {}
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
  if (activeExercise.value === 'all') activeExercise.value = 'pullups';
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
    activeExercise.value = payload.exerciseType;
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
  streak: 0,
  dailyGoal: 50,
  totalVolume: 0,
  combatPower: { total: 0, base: 0, gear: 0, buff: 0, critChance: 0, critMultiplier: 1, minDamage: 0, maxDamage: 0 }
});

const activeExerciseLabel = computed(() => {
  return i18n.t(activeExercise.value);
});

// The exercise the inline counter logs to. The "all" overview isn't loggable,
// so it falls back to pull-ups — keeps mobile quick-log always actionable.
const logExercise = computed(() =>
  activeExercise.value === 'all' ? 'pullups' : activeExercise.value
);

const userLevel = computed(() => authStore.user?.current_level || 1);

// Reps de HOY sumando todos los ejercicios (la meta diaria es global). Mientras no
// llega `overall` se cae al ejercicio seleccionado, como antes.
const todayProgress = computed(() => {
  if (overall.value) return overall.value.todayReps;
  const today = getLocalDateString();
  return reps.value
    .filter(r => getLocalDateString(r.date) === today)
    .reduce((acc, curr) => acc + Number(curr.count), 0);
});

// Day aura fill: today's reps for the selected exercise vs the daily goal.
const dayRingPercent = computed(() => {
  const goal = Math.max(1, Number(stats.dailyGoal) || 0);
  return Math.min(100, Math.round((todayProgress.value / goal) * 100));
});

// Character-level XP (Boss Level + Next Milestone cards). Augmented by /users/me.
const bossXpInto = computed(() => Math.max(0, Number(authStore.user?.xp_into_level) || 0));
const bossXpFor = computed(() => Math.max(1, Number(authStore.user?.xp_for_next_level) || 1));
const bossXpPercent = computed(() => Math.min(100, Math.round((bossXpInto.value / bossXpFor.value) * 100)));
const fmtNum = (n) => Number(n || 0).toLocaleString(i18n.locale === 'es' ? 'es-ES' : 'en-US');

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


const currentTime = ref(new Date());
let timerInterval = null;

const activePotions = computed(() => buildActiveBoosts(authStore.user, currentTime.value, i18n));

// The 1s tick only exists to count down / expire active buffs. Run it solely
// while there are buffs, so an idle dashboard doesn't re-render every second.
// activePotions also reacts to authStore.user, so activating a buff (a user
// update) restarts the timer even while it's frozen. See issue #277.
const startEffectTimer = () => {
  if (timerInterval) return;
  currentTime.value = new Date();
  timerInterval = setInterval(() => { currentTime.value = new Date(); }, 1000);
};
const stopEffectTimer = () => {
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
};

// Drive the timer off active-buff count, and refresh combat stats on expiry.
watch(() => activePotions.value.length, (newLen, oldLen = 0) => {
  if (newLen > 0) startEffectTimer();
  else stopEffectTimer();
  if (newLen < oldLen) refreshAfterLog();
}, { immediate: true });

// Datos globales del panel: hoy solo el perfil (retos, racha y reto semanal viven en TodayBlock).
const fetchGlobalData = () => authStore.fetchProfile();

// Exercise-scoped data only: reps history, heatmap and stats for the selected
// exercise. This is the ONLY thing that changes when you switch exercise — it
// must NOT touch missions, the guided plan or the streak (they're global).
// `silent` skips the loading skeletons: data is swapped in place without
// unmounting anything. Used after logging reps so the scroll position and DOM
// stay put — only the numbers change.
const fetchExerciseData = async ({ silent = false } = {}) => {
  if (!silent) isLoading.value = true;
  try {
    const params = { type: activeExercise.value };
    const t = Date.now();
    const [repsRes, statsRes] = await Promise.all([
      axios.get('/api/reps', { params: { ...params, t } }),
      axios.get('/api/reps/stats', { params: { ...params, today: getLocalDateString(), t } }),
    ]);

    reps.value = repsRes.data;
    totalReps.value = statsRes.data.totalReps;
    stats.streak = statsRes.data.streak;
    stats.dailyGoal = statsRes.data.dailyGoal || 50;
    stats.totalVolume = statsRes.data.totalVolume || 0;
    overall.value = statsRes.data.overall || null;
    stats.combatPower = statsRes.data.combatPower || { total: 0, base: 0, gear: 0, buff: 0 };
    return statsRes;
  } finally {
    if (!silent) isLoading.value = false;
  }
};

// Lightweight refresh after a rep mutation (log/edit/delete) or a potion expiry.
// Updates exercise data + global state IN PLACE, without flipping
// `guidedTrainingStateLoaded` (which unmounts half the dashboard) or re-running
// onboarding — that's what used to cause the jarring scroll jump.
const refreshAfterLog = async () => {
  try {
    // Capture the historical-total BEFORE the refresh to detect the very first rep.
    const hadNoRepsBefore = Number(totalReps.value || 0) === 0;
    await fetchExerciseData({ silent: true });
    await Promise.all([
      todayRef.value?.refresh(),
      fetchGlobalData(),
      trainingStore.fetchMine()
    ]);
    bossCardRef.value?.refresh();
    // 0 → first ever rep: celebrate the start of the journey (once per user).
    if (hadNoRepsBefore && Number(totalReps.value || 0) > 0) {
      maybeCelebrateFirstRep();
    }
  } catch (error) {
    console.error('Error refreshing dashboard:', error);
  }
};

// Full load: exercise data + global state (streak, missions, guided plan, boss)
// + first-run onboarding. Used on mount and after a plan mutation.
// IMPORTANT: it never flips `guidedTrainingStateLoaded` back to false. Once the
// layout is up it stays mounted; only the data inside refreshes. Flipping it off
// mid-load is what made the cards appear → disappear → reappear on every reload.
// `skipFetchMine`: on initial mount, onMounted already calls fetchMine() to
// reveal the layout early, so fetchData skips it to avoid a duplicate
// GET /api/training/me. Mutation-triggered calls keep the default (refresh it).
const fetchData = async ({ skipFetchMine = false } = {}) => {
  try {
    const statsRes = await fetchExerciseData();
    await Promise.all([
      todayRef.value?.refresh(),
      fetchGlobalData(),
      ...(skipFetchMine ? [] : [trainingStore.fetchMine()])
    ]);
    guidedTrainingStateLoaded.value = true;

    bossCardRef.value?.refresh();

    if (!quickStartEvaluated.value) {
      quickStartEvaluated.value = true;
      await authStore.fetchProfile().catch(() => {});
      if (shouldShowQuickStart(statsRes.data.totalReps)) {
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

// Switching exercise only refetches exercise-scoped data — missions, the guided
// plan and the streak stay put (they don't depend on the selected exercise).
watch(activeExercise, () => {
  fetchExerciseData();
});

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

// Companion (mobile) vs Momentum (desktop/tablet) layout switch
const updateIsMobile = () => {
  isMobile.value = window.innerWidth < 768;
};

onMounted(async () => {
  updateIsMobile();
  window.addEventListener('resize', updateIsMobile);
  // Populate the skill-point pill on the "Tu nivel" card (modal refetches on open).
  skillTreeStore.fetchTree();

  // Check for exercise pre-selection from query params
  const urlParams = new URLSearchParams(window.location.search);
  const exerciseParam = urlParams.get('exercise');
  if (exerciseParam) {
    activeExercise.value = exerciseParam;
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
  // The active-effects timer is started on demand by the activePotions watcher,
  // so an idle dashboard with no buffs never ticks every second (issue #277).
});

onUnmounted(() => {
  if (timerInterval) clearInterval(timerInterval);
  if (progressRaf) cancelAnimationFrame(progressRaf);
  window.removeEventListener('resize', updateIsMobile);
});

</script>

<style scoped>
.log-card { scroll-margin-top: 72px; border-radius: var(--os-radius-card); border: 1px solid hsl(var(--border)); background: hsl(var(--surface)); padding: 0.875rem; }
.dashboard-daily-quote {
  line-height: 1.2;
  max-width: min(100%, 22rem);
  overflow-wrap: anywhere;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

/* Números grandes: mono tabular, peso 500 (tema único, nov 2026) */
.os-dashboard :deep(.text-3xl.font-bold.tabular-nums),
.os-dashboard :deep(.text-2xl.font-bold.tabular-nums),
.os-dashboard :deep(.text-4xl.font-bold.tabular-nums) {
  font-family: var(--os-font-mono);
  font-weight: 500;
  letter-spacing: 0;
}

/* Estaciones del campamento: rectángulos técnicos, no pills ámbar */
.os-station {
  border: 1px solid var(--os-line);
  border-radius: 2px;
  background: var(--os-panel);
}
.os-station:hover { border-color: var(--os-line-strong); background: var(--os-panel-raised); }
.os-station__icon {
  border: 1px solid var(--os-line);
  border-radius: 2px;
  background: var(--os-panel-raised);
  color: var(--os-cyan);
}
.os-station__label {
  font: 500 10px var(--os-font-mono);
  letter-spacing: 0.8px;
  text-transform: uppercase;
  color: var(--os-muted);
}
.os-station:hover .os-station__label { color: var(--os-text); }
</style>
