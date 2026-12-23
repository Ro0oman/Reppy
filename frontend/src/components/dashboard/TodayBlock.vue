<template>
  <!-- Racha en riesgo: usar el día de descanso o pagar por protegerla -->
  <section v-if="streak && streak.isAtRisk && !streak.frozenToday" class="os-card os-card--warn p-3.5">
    <p class="flex items-start gap-2.5 text-[0.9375rem] font-medium leading-snug text-foreground">
      <Flame class="mt-0.5 h-5 w-5 shrink-0 text-[var(--os-orange)]" /> {{ i18n.t('streak_at_risk', { hours: streak.hoursLeftToday }) }}
    </p>
    <div class="mt-3 grid grid-cols-2 gap-2">
      <button v-if="streak.restDayWeeklyLimit && streak.restDaysThisWeek < streak.restDayWeeklyLimit" type="button" class="os-command os-command--sm os-command--secondary"
        :disabled="!streak.canUseRestDay || usingRestDay" @click="useRestDay">{{ i18n.t('streak_rest_day') }}</button>
      <button type="button" class="os-command os-command--sm os-command--secondary" :disabled="!streak.canFreeze || freezing" @click="freezeStreak">
        <Snowflake class="h-4 w-4" /> {{ i18n.t('streak_freeze_for', { cost: Number(streak.freezeCost || 0) }) }}
      </button>
    </div>
  </section>

  <section class="os-card p-3.5">
    <div class="flex items-baseline justify-between gap-3">
      <h2 class="os-section">{{ i18n.t('today_block_title') }}</h2>
      <span class="os-num text-sm text-muted">{{ progress }} / {{ goal }} {{ i18n.t('exercise_reps_unit') }}</span>
    </div>
    <div class="os-minibar mt-2.5 !h-2" :class="{ 'os-minibar--success': percent >= 100 }"><i :style="{ width: percent + '%' }"></i></div>
    <p class="os-num mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
      <span class="inline-flex items-center gap-1.5"><Flame class="h-4 w-4 text-[var(--os-orange)]" /> {{ i18n.tn('streak_days', streak?.streak || 0) }}</span>
      <span class="inline-flex items-center gap-1.5"><CalendarCheck class="h-4 w-4" /> {{ i18n.t('dash_week_days', { done: weekProgress, total: weekTarget }) }}</span>
    </p>
  </section>

  <!-- Misiones: las terminadas van primero y se reclaman aquí mismo -->
  <section v-if="pending.length">
    <div class="mb-3 flex items-center gap-2">
      <h2 class="os-section">{{ i18n.t('dash_today_challenges') }}</h2>
      <span v-if="claimableCount" class="os-chip os-chip--success">{{ i18n.t('challenge_ready_count', { n: claimableCount }) }}</span>
      <router-link class="os-command os-command--sm os-command--quiet -mr-2 ml-auto" :to="missionsRoute()">{{ i18n.t('dash_view_all') }}</router-link>
    </div>
    <ul class="space-y-2.5">
      <MissionCard v-for="m in pending" :key="m.id" :mission="m" :busy="claimingId !== null" :to="missionsRoute(m.id)" @claim="claimMission" />
    </ul>
  </section>

  <!-- Reto semanal: superar las reps de la semana pasada -->
  <section v-if="weekly && weekly.eligible" class="os-card flex items-start gap-3 p-3.5" :class="{ 'os-card--success': weekly.canClaim }">
    <span class="os-tile text-muted"><Target class="h-5 w-5" /></span>
    <div class="min-w-0 flex-1">
      <p class="text-[0.9375rem] font-semibold leading-snug text-foreground">{{ i18n.t('weekly_reto_title') }}</p>
      <p class="mt-0.5 text-sm text-muted">{{ weekly.alreadyClaimed ? i18n.t('weekly_reto_done') : i18n.t('weekly_reto_hint', { n: weekly.goal }) }}</p>
      <div class="mt-2.5 flex items-center gap-3">
        <div class="os-minibar flex-1" :class="{ 'os-minibar--success': weeklyPct >= 100 }"><i :style="{ width: weeklyPct + '%' }"></i></div>
        <span class="os-num shrink-0 text-xs text-muted">{{ weekly.progress }} / {{ weekly.goal }}</span>
      </div>
    </div>
    <button v-if="weekly.canClaim" type="button" class="os-command os-command--sm os-command--success self-center" :disabled="claimingWeekly" @click="claimWeekly">
      {{ i18n.t('challenge_claim') }}
    </button>
  </section>
</template>

<script setup>
// Bloque «Hoy» del panel: meta del día, racha, retos y reto semanal. Tiene sus
// propios datos y se refresca con `refresh()` tras cada registro.
import { computed, onMounted, ref, watch } from 'vue';
import axios from 'axios';
import { CalendarCheck, Flame, Snowflake, Target } from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { getLocalDateString } from '@/utils/dateUtils.js';
import { isClaimable } from '@/utils/missions';
import { useMissions } from '@/composables/useMissions';
import MissionCard from '@/components/missions/MissionCard.vue';

defineProps({
  progress: { type: Number, default: 0 },
  goal: { type: Number, default: 50 },
  percent: { type: Number, default: 0 },
});

const authStore = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();

const streak = ref(null);
const weekly = ref(null);
const freezing = ref(false);
const usingRestDay = ref(false);
const claimingWeekly = ref(false);

// ── Racha ──
const weekTarget = computed(() => Number(streak.value?.jackpotDaysRequired || 5));
const weekProgress = computed(() => Math.min(Number(streak.value?.weeklyProgress || 0), weekTarget.value));

const celebrateKey = () => `reppy_streak_celebrated_v1:${authStore.user?.id || 'guest'}`;
const maybeCelebrate = async (status) => {
  if (typeof window === 'undefined' || !status?.trainedToday) return;
  const today = getLocalDateString();
  if (localStorage.getItem(celebrateKey()) === today) return;
  localStorage.setItem(celebrateKey(), today);
  if (status.streak <= 0) return;
  const { default: confetti } = await import('canvas-confetti');
  confetti({ particleCount: 34, spread: 44, startVelocity: 24, scalar: 0.75, origin: { y: 0.18 }, colors: ['#3b82f6', '#60a5fa', '#ffffff'], disableForReducedMotion: true });
};

const fetchStreak = async () => {
  try {
    const res = await axios.get('/api/streak/status', { params: { t: Date.now() } });
    streak.value = res.data;
    await maybeCelebrate(res.data);
  } catch (error) {
    console.error('Error fetching streak status:', error);
  }
};

const freezeStreak = async () => {
  if (!streak.value?.canFreeze || freezing.value) return;
  freezing.value = true;
  try {
    streak.value = (await axios.post('/api/streak/freeze')).data;
    await authStore.fetchProfile(true);
    notifications.notify(i18n.t('streak_frozen_notify'), 'success');
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('streak_freeze_error'), 'error');
  } finally {
    freezing.value = false;
  }
};

const useRestDay = async () => {
  if (!streak.value?.canUseRestDay || usingRestDay.value) return;
  usingRestDay.value = true;
  try {
    streak.value = (await axios.post('/api/streak/rest-day')).data;
    notifications.notify(i18n.t('streak_rest_notify'), 'success');
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('streak_rest_error'), 'error');
  } finally {
    usingRestDay.value = false;
  }
};

// ── Reto semanal ──
const weeklyPct = computed(() => {
  const w = weekly.value;
  return !w || !w.goal ? 0 : Math.min(100, Math.round((w.progress / w.goal) * 100));
});
const fetchWeekly = async () => {
  try {
    weekly.value = (await axios.get('/api/weekly-challenge/status', { params: { t: Date.now() } })).data;
  } catch (error) {
    console.error('Error fetching weekly challenge:', error);
  }
};
const claimWeekly = async () => {
  if (!weekly.value?.canClaim || claimingWeekly.value) return;
  claimingWeekly.value = true;
  try {
    await axios.post('/api/weekly-challenge/claim');
    await Promise.all([fetchWeekly(), authStore.fetchProfile(true)]);
    notifications.notify(i18n.t('weekly_reto_claimed'), 'success');
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('weekly_reto_error'), 'error');
  } finally {
    claimingWeekly.value = false;
  }
};

// ── Misiones ──
const { missions, claimingId, load: loadMissions, claim } = useMissions();
const claimableCount = computed(() => missions.value.filter(isClaimable).length);
// Todas las reclamables y, hasta completar tres, las que están en marcha.
const pending = computed(() => missions.value.filter((m) => !m.is_claimed).slice(0, Math.max(3, claimableCount.value)));
const missionsRoute = (missionId) => ({ name: 'missions', params: { lang: i18n.locale }, query: missionId ? { missionId: String(missionId) } : {} });
const claimMission = async (mission) => {
  await claim(mission);
  await loadMissions();
};

// Aviso al completar una misión del día mientras se mira el panel.
let firstLoad = true;
const dailyDone = computed(() => missions.value.some((m) => m.is_daily && m.is_completed));
watch(dailyDone, (done) => {
  if (done && !firstLoad) notifications.notify(i18n.t('dash_mission_completed_notify'), 'success');
});

const refresh = () => Promise.all([fetchStreak(), fetchWeekly(), loadMissions()]);

onMounted(async () => {
  await refresh();
  firstLoad = false;
});
defineExpose({ refresh });
</script>
