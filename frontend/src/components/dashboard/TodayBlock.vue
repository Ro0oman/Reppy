<template>
  <!-- Racha en riesgo: congelar o usar el día de descanso -->
  <div v-if="streak && streak.isAtRisk && !streak.frozenToday" class="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/[0.08] px-4 py-3">
    <Snowflake class="h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
    <p class="min-w-[12rem] flex-1 text-xs font-medium text-amber-300">{{ streakStateLabel }}</p>
    <div class="flex w-full gap-2 sm:w-auto">
      <button v-if="streak.restDayWeeklyLimit && streak.restDaysThisWeek < streak.restDayWeeklyLimit" type="button"
        class="flex-1 rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 transition-transform active:scale-95 disabled:opacity-40 sm:flex-none"
        :disabled="!streak.canUseRestDay || usingRestDay" @click="useRestDay">
        {{ usingRestDay ? i18n.t('streak_resting') : i18n.t('streak_rest_day') }}
      </button>
      <button type="button" class="flex-1 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 transition-transform active:scale-95 disabled:opacity-40 sm:flex-none"
        :disabled="!streak.canFreeze || freezing" @click="freezeStreak">
        {{ freezing ? i18n.t('streak_freezing') : i18n.t('streak_freeze_for', { cost: Number(streak.freezeCost || 0) }) }}
      </button>
    </div>
  </div>

  <section class="card">
    <div class="flex items-baseline justify-between gap-3">
      <h2 class="text-base font-semibold text-foreground">{{ i18n.t('today_block_title') }}</h2>
      <span class="text-xs tabular-nums text-muted">
        <Flame class="mr-0.5 inline h-3.5 w-3.5 text-orange-500" />{{ streak?.streak || 0 }} {{ i18n.t('streak_days_unit') }} · {{ weekProgress }}/{{ weekTarget }} {{ i18n.t('dash_week_progress') }}
      </span>
    </div>
    <div class="mt-2 flex items-center gap-3">
      <div class="h-2.5 flex-1 overflow-hidden rounded-full bg-foreground/10">
        <div class="h-full rounded-full transition-all duration-700" :class="percent >= 100 ? 'bg-emerald-500' : 'bg-primary-500'" :style="{ width: percent + '%' }"></div>
      </div>
      <span class="shrink-0 text-sm font-bold tabular-nums text-foreground">{{ progress }} / {{ goal }}</span>
    </div>
  </section>

  <!-- Retos de hoy: los terminados destacan y se reclaman aquí mismo -->
  <section v-if="challenges.length">
    <div class="mb-3 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h2 class="os-label os-label--muted">{{ i18n.t('dash_today_challenges') }}</h2>
        <span v-if="claimableCount" class="rounded-full bg-emerald-500 px-2 py-0.5 text-xs font-bold text-black">{{ i18n.t('challenge_ready_count', { n: claimableCount }) }}</span>
      </div>
      <button type="button" class="flex items-center gap-0.5 text-xs font-semibold text-primary-500" @click="router.push({ name: 'missions', params: { lang: i18n.locale } })">
        {{ i18n.t('dash_view_all') }}
        <ChevronRight class="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
    <ul class="space-y-2.5">
      <li v-for="m in visibleChallenges" :key="m.id" class="challenge" :class="{ 'challenge--ready': isClaimable(m) }">
        <button type="button" class="flex min-w-0 flex-1 items-center gap-3 text-left"
          @click="router.push({ name: 'missions', params: { lang: i18n.locale }, query: { missionId: String(m.id) } })">
          <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl" :class="isClaimable(m) ? 'bg-emerald-500 text-black' : 'bg-foreground/[0.06] text-muted'">
            <component :is="isClaimable(m) ? Check : iconFor(m)" class="h-5 w-5" aria-hidden="true" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-sm font-semibold leading-snug text-foreground">{{ titleOf(m) }}</span>
            <span v-if="isClaimable(m)" class="block text-xs font-semibold text-emerald-500">{{ i18n.t('challenge_done') }} · {{ rewardOf(m) }}</span>
            <template v-else>
              <span class="block truncate text-xs text-muted">{{ descOf(m) }}</span>
              <span class="mt-1.5 flex items-center gap-2">
                <span class="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10"><span class="block h-full rounded-full bg-primary-500" :style="{ width: pctOf(m) + '%' }"></span></span>
                <span class="shrink-0 text-xs tabular-nums text-muted">{{ m.current_value || 0 }}/{{ m.goal_value }}</span>
              </span>
            </template>
          </span>
        </button>
        <button v-if="isClaimable(m)" type="button" class="min-h-[40px] shrink-0 rounded-lg bg-emerald-500 px-3 text-sm font-bold text-black disabled:opacity-50" :disabled="claimingMission !== null" @click="claimMission(m)">
          {{ i18n.t('challenge_claim') }}
        </button>
      </li>
    </ul>
  </section>

  <!-- Reto semanal: superar las reps de la semana pasada -->
  <div v-if="weekly && weekly.eligible" class="rounded-2xl border border-blue-500/30 bg-blue-500/[0.06] px-4 py-3">
    <div class="flex items-center gap-3">
      <Target class="h-5 w-5 shrink-0 text-blue-400" aria-hidden="true" />
      <div class="min-w-0 flex-1">
        <p class="text-xs font-semibold text-blue-300">{{ i18n.t('weekly_reto_title') }}</p>
        <p class="text-[11px] tabular-nums text-zinc-400">{{ weekly.progress }} / {{ weekly.goal }} {{ i18n.t('weekly_reto_reps') }}</p>
      </div>
      <button v-if="weekly.canClaim" type="button" class="shrink-0 rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 transition-transform active:scale-95 disabled:opacity-40" :disabled="claimingWeekly" @click="claimWeekly">
        {{ claimingWeekly ? i18n.t('weekly_reto_claiming') : i18n.t('weekly_reto_claim') }}
      </button>
      <span v-else-if="weekly.alreadyClaimed" class="shrink-0 text-[11px] font-semibold text-emerald-400">{{ i18n.t('weekly_reto_done') }}</span>
      <span v-else class="shrink-0 text-[11px] font-semibold tabular-nums text-blue-300">{{ weeklyPct }}%</span>
    </div>
    <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-700/40">
      <div class="h-full rounded-full bg-blue-500 transition-all" :style="{ width: weeklyPct + '%' }"></div>
    </div>
  </div>
</template>

<script setup>
// Bloque «Hoy» del panel: meta del día, racha, retos y reto semanal. Tiene sus
// propios datos y se refresca con `refresh()` tras cada registro.
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import axios from 'axios';
import { Check, ChevronRight, Coins, Dumbbell, FlaskConical, Flame, Share2, Snowflake, Target, Trophy } from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { useBadgesStore } from '@/stores/badges';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { getLocalDateString } from '@/utils/dateUtils.js';

defineProps({
  progress: { type: Number, default: 0 },
  goal: { type: Number, default: 50 },
  percent: { type: Number, default: 0 },
});

const router = useRouter();
const authStore = useAuthStore();
const badgesStore = useBadgesStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();

const streak = ref(null);
const weekly = ref(null);
const challenges = ref([]);
const freezing = ref(false);
const usingRestDay = ref(false);
const claimingWeekly = ref(false);
const claimingMission = ref(null);

// ── Racha ──
const weekTarget = computed(() => Number(streak.value?.jackpotDaysRequired || 5));
const weekProgress = computed(() => Math.min(Number(streak.value?.weeklyProgress || 0), weekTarget.value));
const streakStateLabel = computed(() => {
  const s = streak.value;
  if (!s) return '';
  if (s.trainedToday) return i18n.t('streak_protected_trained');
  if (s.frozenToday) return i18n.t('streak_protected_frozen');
  if (s.isAtRisk) return i18n.t('streak_at_risk', { hours: s.hoursLeftToday });
  return i18n.t('streak_start_hint');
});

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

// ── Retos (misiones) ──
const isClaimable = (m) => !!m.is_completed && !m.is_claimed;
const claimableCount = computed(() => challenges.value.filter(isClaimable).length);
// Todos los reclamables y, hasta completar tres, los que están en marcha.
const visibleChallenges = computed(() => challenges.value.slice(0, Math.max(3, claimableCount.value)));

const pctOf = (m) => {
  if (m.is_completed) return 100;
  return Math.max(0, Math.min(100, Math.round((Number(m.current_value || 0) / Math.max(1, Number(m.goal_value) || 1)) * 100)));
};
const rewardOf = (m) => {
  if (Number(m.reward_xp) > 0) return `+${m.reward_xp} XP`;
  if (Number(m.reward_gems) > 0) return `+${m.reward_gems} G`;
  if (Number(m.reward_coins) > 0) return `+${m.reward_coins} RC`;
  return '';
};
const titleOf = (m) => (m.title_key ? i18n.t(m.title_key) : i18n.t('dash_mission_default_title'));
const descOf = (m) => (m.goal_type ? i18n.t(`goal_howto_${m.goal_type}`, { v: m.goal_value }) : '');
const iconFor = (m) => {
  const t = m.goal_type || '';
  if (t === 'streak') return Flame;
  if (t === 'social_likes') return Share2;
  if (t === 'buy_any' || t === 'buy_legendary') return Coins;
  if (t === 'use_consumable') return FlaskConical;
  if (t.startsWith('xp_') || t === 'reps') return Dumbbell;
  return Trophy;
};

let firstLoad = true;
const fetchMissions = async () => {
  try {
    const list = (await axios.get('/api/missions', { params: { t: Date.now() } })).data.missions || [];
    // Los pendientes de reclamar primero, luego las diarias y después el resto.
    const score = (m) => (isClaimable(m) ? 0 : 1) + (m.is_daily ? 0 : 0.1);
    challenges.value = list.filter(m => !(m.is_completed && m.is_claimed)).sort((a, b) => score(a) - score(b));
  } catch (error) {
    console.error('Error fetching missions:', error);
  }
};

// Aviso al completar una misión diaria mientras se mira el panel.
const dailyDone = computed(() => challenges.value.some(m => m.is_daily && m.is_completed));
watch(dailyDone, (done) => {
  if (firstLoad) return;
  if (done) notifications.notify(i18n.t('dash_mission_completed_notify'), 'success');
});

const claimMission = async (m) => {
  claimingMission.value = m.id;
  try {
    await axios.post(`/api/missions/claim/${m.id}`);
    notifications.notify(i18n.t('challenge_claimed', { reward: rewardOf(m) }), 'success');
    await Promise.all([fetchMissions(), authStore.fetchProfile(true), badgesStore.fetchBadges()]);
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('dash_update_failed'), 'error');
  } finally {
    claimingMission.value = null;
  }
};

const refresh = () => Promise.all([fetchStreak(), fetchWeekly(), fetchMissions()]);

onMounted(async () => {
  await refresh();
  firstLoad = false;
});
defineExpose({ refresh });
</script>

<style scoped>
.card { border-radius: var(--os-radius-card); border: 1px solid hsl(var(--border)); background: hsl(var(--surface)); padding: 0.875rem; }
.challenge { display: flex; align-items: center; gap: 0.75rem; border-radius: var(--os-radius-card); border: 1px solid hsl(var(--border)); background: hsl(var(--surface)); padding: 0.75rem; }
.challenge--ready { border-color: rgb(16 185 129 / 0.7); background: rgb(16 185 129 / 0.12); box-shadow: 0 0 0 1px rgb(16 185 129 / 0.25); }
</style>
