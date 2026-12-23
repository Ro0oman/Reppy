<template>
  <div class="min-h-screen bg-background p-3 md:p-8 flex flex-col gap-4 md:gap-6 overflow-y-auto relative custom-scrollbar">
    <!-- Cargando, o no se puede enseñar -->
    <div v-if="!fight" class="relative z-10 m-auto w-full max-w-md text-center">
      <Loader2 v-if="!loadError" class="w-10 h-10 text-primary-500 animate-spin mx-auto" />
      <section v-else class="bg-surface border border-border rounded-[2rem] p-8 space-y-4">
        <Swords class="w-10 h-10 text-muted/40 mx-auto" />
        <h1 class="text-lg font-black text-foreground italic uppercase tracking-tighter">
          {{ i18n.t(loadError === 'not_found' ? 'pvp_not_found' : 'pvp_load_failed') }}
        </h1>
        <div class="flex justify-center gap-3">
          <button v-if="loadError !== 'not_found'" @click="refresh" class="px-6 py-3 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all">
            {{ i18n.t('pvp_retry') }}
          </button>
          <button @click="leave" class="px-6 py-3 bg-foreground/[0.06] hover:bg-foreground/10 text-foreground border border-border rounded-xl text-xs font-black uppercase tracking-widest transition-all">
            {{ i18n.t('pvp_return') }}
          </button>
        </div>
      </section>
    </div>

    <template v-else>
      <!-- Battlefield Background Effects -->
      <div class="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <img :src="arenaImage(fight.battlefield)" alt="" class="w-full h-full object-cover opacity-30" @error="showDefaultArena" />
        <div class="absolute inset-0 bg-background/60 backdrop-blur-[1px]"></div>
        <div v-if="fight.battlefield === 'Neon Gym'" class="absolute inset-0 opacity-20 bg-gradient-to-tr from-cyan-500/20 via-purple-500/20 to-cyan-500/20 animate-pulse"></div>
        <div v-if="fight.battlefield === 'Dark Arena'" class="absolute inset-0 opacity-40 shadow-[inset_0_0_200px_rgba(255,0,0,0.2)]"></div>
      </div>

      <!-- Header: Health Bars & Timer -->
      <div class="relative z-10 w-full max-w-6xl mx-auto grid grid-cols-[1fr_auto_1fr] items-center gap-3 md:gap-12">
        <!-- Player 1 HP -->
        <div class="space-y-2 min-w-0">
          <div class="flex flex-wrap justify-between items-end gap-x-2">
            <span class="text-[10px] font-black text-foreground uppercase tracking-widest italic truncate max-w-full">{{ fight.challenger_name }}</span>
            <span class="text-xs font-black text-foreground tabular-nums">{{ fight.hp1 }} / {{ fight.max_hp }}</span>
          </div>
          <div class="h-6 bg-foreground/10 rounded-full border border-border overflow-hidden p-1">
            <div
              class="h-full rounded-full transition-all duration-500 ease-out"
              :class="hpColor(fight.hp1)"
              :style="{ width: hpPercent(fight.hp1) + '%' }"
            ></div>
          </div>
        </div>

        <!-- Center: Timer -->
        <div class="flex flex-col items-center gap-1 min-w-[80px]">
          <div class="min-w-16 h-16 px-2 rounded-2xl bg-surface border-2 border-primary-500 flex items-center justify-center shadow-[0_0_30px_rgba(59,130,246,0.3)]">
            <span class="text-2xl font-black italic text-foreground tabular-nums" :class="{ 'text-red-500 animate-pulse': isActive && secondsLeft < 10 }">
              {{ formatClock(isActive ? secondsLeft : fight.time_limit) }}
            </span>
          </div>
          <span class="text-xs font-black text-primary-500 uppercase tracking-[0.2em]">{{ i18n.t('pvp_time') }}</span>
        </div>

        <!-- Player 2 HP -->
        <div class="space-y-2 min-w-0 text-right">
          <div class="flex flex-wrap-reverse justify-between items-end gap-x-2">
            <span class="text-xs font-black text-foreground tabular-nums">{{ fight.hp2 }} / {{ fight.max_hp }}</span>
            <span class="text-[10px] font-black text-foreground uppercase tracking-widest italic truncate max-w-full">{{ fight.challenged_name }}</span>
          </div>
          <div class="h-6 bg-foreground/10 rounded-full border border-border overflow-hidden p-1">
            <div
              class="h-full rounded-full transition-all duration-500 ease-out ml-auto"
              :class="hpColor(fight.hp2)"
              :style="{ width: hpPercent(fight.hp2) + '%' }"
            ></div>
          </div>
        </div>
      </div>

      <!-- Main Arena -->
      <div class="relative z-10 flex-1 w-full max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-center gap-6 md:gap-24 py-6 md:py-12">
        <div class="relative group" :class="{ 'opacity-50 grayscale scale-95': fight.hp1 <= 0 }">
          <div class="absolute -inset-4 bg-primary-500/20 blur-2xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity"></div>
          <UserAvatar :src="fight.challenger_avatar" :name="fight.challenger_name" class="relative w-32 h-32 md:w-56 md:h-56 rounded-full border-4 border-border text-5xl shadow-[0_0_30px_rgba(59,130,246,0.35)] animate-float" />
          <div class="absolute -bottom-6 inset-x-0 text-center">
            <div class="px-4 py-1 bg-foreground/85 border border-border rounded-full text-[10px] font-black text-background uppercase italic tracking-widest inline-block whitespace-nowrap">
              {{ fight.damage1 }} {{ i18n.t('pvp_total_dmg') }}
            </div>
          </div>
        </div>

        <!-- VS Emblem -->
        <div class="shrink-0 flex flex-col items-center gap-2 md:gap-4">
          <div class="w-14 h-14 md:w-20 md:h-20 rounded-full bg-surface border-2 md:border-4 border-border flex items-center justify-center shadow-2xl relative overflow-hidden">
            <div class="absolute inset-0 bg-gradient-to-tr from-primary-500/20 to-transparent"></div>
            <span class="text-3xl font-black italic text-primary-500 z-10">{{ i18n.t('pvp_vs') }}</span>
          </div>
          <div class="flex flex-col items-center text-center">
            <span class="text-xs font-black text-muted uppercase tracking-[0.4em]">{{ arenaName }}</span>
            <div class="flex flex-wrap justify-center items-center gap-2 mt-2">
              <span v-for="ex in fight.allowed_exercises" :key="ex" class="px-2 py-0.5 bg-foreground/[0.06] border border-border rounded text-[10px] font-bold text-muted uppercase">
                {{ i18n.t(ex) }}
              </span>
              <span v-if="fight.anticheat_enabled === false" class="px-2 py-0.5 bg-amber-500/10 border border-amber-500/30 rounded text-[10px] font-bold text-amber-500 uppercase">
                {{ i18n.t('pvp_no_anticheat') }}
              </span>
            </div>
          </div>
        </div>

        <!-- Challenged Avatar Area -->
        <div class="relative group" :class="{ 'opacity-50 grayscale scale-95': fight.hp2 <= 0 }">
          <div class="absolute -inset-4 bg-primary-500/20 blur-2xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity"></div>
          <UserAvatar :src="fight.challenged_avatar" :name="fight.challenged_name" class="relative w-32 h-32 md:w-56 md:h-56 rounded-full border-4 border-border text-5xl shadow-[0_0_30px_rgba(59,130,246,0.35)] animate-float" style="animation-delay: -2s" />
          <div class="absolute -bottom-6 inset-x-0 text-center">
            <div class="px-4 py-1 bg-foreground/85 border border-border rounded-full text-[10px] font-black text-background uppercase italic tracking-widest inline-block whitespace-nowrap">
              {{ fight.damage2 }} {{ i18n.t('pvp_total_dmg') }}
            </div>
          </div>
        </div>
      </div>

      <!-- Controls Footer -->
      <div class="relative z-10 w-full max-w-4xl mx-auto mt-auto mb-4 md:mb-8">
        <!-- Se acabó el tiempo: el servidor está haciendo las cuentas -->
        <p v-if="isActive && secondsLeft === 0" role="status" class="flex items-center justify-center gap-3 text-xs font-black text-muted uppercase tracking-widest">
          <Loader2 class="w-4 h-4 animate-spin" /> {{ i18n.t('pvp_closing') }}
        </p>

        <div v-else-if="isActive && isParticipant" class="space-y-6">
          <div class="flex overflow-x-auto no-scrollbar gap-3 pb-2">
            <button
              v-for="btn in quickButtons"
              :key="`${btn.exercise}-${btn.reps}`"
              @click="logSet(btn.exercise, btn.reps)"
              :disabled="logging || resting"
              class="shrink-0 px-6 py-4 bg-surface border border-border rounded-2xl flex flex-col items-center gap-1 transition-all hover:border-primary-500/50 hover:bg-primary-500/5 active:scale-95 disabled:opacity-30"
            >
              <span class="text-lg font-black text-foreground italic tracking-tighter">+{{ btn.reps }}</span>
              <span class="text-xs font-bold text-muted uppercase tracking-widest">{{ i18n.t(btn.exercise) }}</span>
            </button>
          </div>

          <form class="flex flex-wrap items-center gap-3 md:gap-4" @submit.prevent="logSet(manualEx, manualReps)">
            <div class="flex-1 min-w-[220px] flex gap-2">
              <select v-model="manualEx" :aria-label="i18n.t('pvp_exercise')" class="bg-surface border border-border rounded-xl px-4 py-3 text-[10px] font-black text-foreground uppercase outline-none focus:border-primary-500/50">
                <option v-for="ex in fight.allowed_exercises" :key="ex" :value="ex">{{ i18n.t(ex) }}</option>
              </select>
              <input
                v-model.number="manualReps"
                type="number"
                inputmode="numeric"
                min="1"
                max="500"
                :aria-label="i18n.t('pvp_reps')"
                :placeholder="i18n.t('pvp_reps')"
                class="flex-1 min-w-0 bg-surface border border-border rounded-xl px-4 py-3 text-sm font-black text-foreground outline-none focus:border-primary-500/50"
              />
            </div>
            <button
              type="submit"
              :disabled="logging || resting || !manualReps"
              class="flex-1 md:flex-none px-6 md:px-10 py-3 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-primary-500/20 disabled:opacity-50"
            >
              {{ i18n.t(logging ? 'pvp_syncing' : resting ? 'pvp_rest' : 'pvp_log_reps') }}
            </button>

            <button
              type="button"
              @click="sendConfetti"
              :disabled="confettiCooldown"
              :aria-label="i18n.t('pvp_confetti')"
              :title="i18n.t('pvp_confetti')"
              class="p-3 bg-foreground/[0.06] border border-border rounded-xl hover:bg-foreground/10 transition-all text-foreground disabled:opacity-30"
            >
              <Zap class="w-5 h-5" :class="{ 'motion-safe:animate-bounce': !confettiCooldown }" />
            </button>
          </form>
        </div>

        <p v-else-if="isActive" class="text-center text-xs font-black text-muted uppercase tracking-widest">{{ i18n.t('pvp_watching') }}</p>

        <div v-else-if="fight.status === 'pending' && isChallenged" class="bg-primary-500/10 border border-primary-500/30 rounded-[2rem] p-6 md:p-8 text-center space-y-6">
          <h2 class="text-2xl font-black text-foreground italic uppercase tracking-tighter">{{ i18n.t('pvp_request_received') }}</h2>
          <p class="text-sm text-muted">{{ i18n.t('pvp_request_desc') }}</p>
          <div class="flex flex-wrap justify-center gap-3">
            <button @click="answer('accept')" :disabled="answering" class="px-8 md:px-12 py-4 bg-primary-500 hover:bg-primary-600 text-white rounded-2xl text-xs font-black uppercase tracking-[0.2em] shadow-xl shadow-primary-500/20 transition-all active:scale-95 disabled:opacity-50">
              {{ i18n.t('pvp_accept_challenge') }}
            </button>
            <button @click="answer('decline')" :disabled="answering" class="px-8 py-4 bg-foreground/[0.06] hover:bg-foreground/10 text-muted border border-border rounded-2xl text-xs font-black uppercase tracking-[0.2em] transition-all active:scale-95 disabled:opacity-50">
              {{ i18n.t('pvp_decline') }}
            </button>
          </div>
        </div>

        <div v-else-if="fight.status === 'pending'" class="bg-foreground/[0.03] border border-border rounded-[2rem] p-6 md:p-8 text-center space-y-4">
          <Loader2 class="w-8 h-8 md:w-10 md:h-10 text-primary-500 animate-spin mx-auto" />
          <h2 class="text-lg md:text-xl font-black text-foreground italic uppercase tracking-tighter">{{ i18n.t('pvp_waiting') }}</h2>
          <p class="text-xs text-muted font-bold">{{ i18n.t('pvp_waiting_desc') }}</p>
          <div class="flex flex-wrap justify-center gap-3 pt-2">
            <button @click="leave" class="px-6 py-2 bg-foreground/[0.05] hover:bg-foreground/[0.1] text-foreground rounded-xl text-xs font-black uppercase tracking-widest transition-all">
              {{ i18n.t('x_pvp_leave') }}
            </button>
            <button @click="answer('decline')" :disabled="answering" class="px-6 py-2 text-muted hover:text-red-500 rounded-xl text-xs font-black uppercase tracking-widest transition-all disabled:opacity-50">
              {{ i18n.t('pvp_cancel') }}
            </button>
          </div>
        </div>

        <div v-else-if="fight.status === 'declined' || fight.status === 'cancelled'" class="bg-surface border border-border rounded-[2rem] p-6 md:p-8 text-center space-y-4">
          <h2 class="text-lg md:text-xl font-black text-foreground italic uppercase tracking-tighter">{{ i18n.t(`pvp_${fight.status}`) }}</h2>
          <button @click="leave" class="px-6 py-2 bg-foreground/[0.05] hover:bg-foreground/[0.1] text-foreground rounded-xl text-xs font-black uppercase tracking-widest transition-all">
            {{ i18n.t('pvp_return') }}
          </button>
        </div>
      </div>

      <!-- Winner Overlay -->
      <Transition name="fade">
        <div v-if="result" role="dialog" aria-modal="true" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/90 backdrop-blur-xl">
          <div class="pvp-result-card p-8 md:p-12 text-center space-y-8 max-w-md w-full">
            <div class="relative inline-block">
              <component :is="result.winner ? Trophy : Swords" class="w-20 h-20 text-amber-500 mx-auto drop-shadow-[0_0_20px_rgba(245,158,11,0.5)]" />
              <div class="absolute inset-0 bg-amber-500/20 blur-3xl rounded-full"></div>
            </div>

            <div class="space-y-2">
              <h2 class="text-[10px] font-black uppercase tracking-[0.5em]" :class="result.lost ? 'text-muted' : 'text-primary-500'">{{ i18n.t(result.title) }}</h2>
              <h1 v-if="result.winner" class="text-4xl font-black text-foreground uppercase italic tracking-tighter break-words">{{ result.winner }}</h1>
              <p v-if="result.lost" class="text-xs text-muted">{{ i18n.t('pvp_winner_is_rival') }}</p>
            </div>

            <table class="w-full border-y border-border text-xs">
              <thead class="text-muted uppercase tracking-widest">
                <tr>
                  <td class="py-3"></td>
                  <th scope="col" class="py-3 font-bold">{{ i18n.t('pvp_total_dmg') }}</th>
                  <th scope="col" class="py-3 font-bold">{{ i18n.t('pvp_hp_remaining') }}</th>
                </tr>
              </thead>
              <tbody class="text-foreground font-black tabular-nums">
                <tr v-for="row in result.rows" :key="row.id">
                  <th scope="row" class="pb-3 pr-2 text-left uppercase italic break-words">{{ row.name }}</th>
                  <td class="pb-3 text-lg">{{ row.damage }}</td>
                  <td class="pb-3 text-lg">{{ row.hp }}</td>
                </tr>
              </tbody>
            </table>

            <button @click="leave" class="w-full py-4 bg-foreground/[0.06] hover:bg-foreground/10 text-foreground border border-border rounded-2xl text-[10px] font-black uppercase tracking-[0.3em] transition-all">
              {{ i18n.t('pvp_return') }}
            </button>
          </div>
        </div>
      </Transition>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import confetti from 'canvas-confetti';
import { Loader2, Swords, Trophy, Zap } from 'lucide-vue-next';
import UserAvatar from '@/components/ui/UserAvatar.vue';
import { useCountdown } from '@/composables/useCountdown';
import { useAuthStore } from '@/stores/auth';
import { useDamageStore } from '@/stores/damage';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useSocketStore } from '@/stores/socket';
import { formatClock } from '@/utils/duration';
import { arenaImage, isCustomArena, showDefaultArena } from '@/utils/pvpArenas';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const i18n = useI18nStore();
const notificationStore = useNotificationStore();
const damageStore = useDamageStore();
const socketStore = useSocketStore();

// Repeticiones de los botones rápidos de cada ejercicio.
const QUICK_REPS = { pullups: [5, 10], pushups: [10, 20], dips: [8, 15], legs: [10, 20], muscleups: [3, 5], weighted_pullups: [3, 6] };
// Los que impone el servidor entre dos series (SET_COOLDOWN_SECONDS en backend/utils/pvp_logic.js)
// y entre dos lanzamientos de confeti.
const REST_MS = 3000;
const CONFETTI_MS = 5000;
/** Cada cuánto se pregunta al servidor cuando no hay conexión en tiempo real. */
const POLL_MS = 5000;

const fightId = ref(null);
const fight = ref(null);
const loadError = ref(null); // 'not_found' | 'failed'
const answering = ref(false);
const logging = ref(false);
const resting = ref(false);
const confettiCooldown = ref(false);
const manualEx = ref('');
const manualReps = ref(null);

let mounted = true;
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const myId = computed(() => authStore.user?.id);
const isChallenger = computed(() => Boolean(fight.value) && fight.value.challenger_id === myId.value);
const isChallenged = computed(() => Boolean(fight.value) && fight.value.challenged_id === myId.value);
const isParticipant = computed(() => isChallenger.value || isChallenged.value);
const isActive = computed(() => fight.value?.status === 'active');

const arenaName = computed(() => isCustomArena(fight.value.battlefield) ? i18n.t('pvp_custom_bg') : fight.value.battlefield);
const quickButtons = computed(() => fight.value.allowed_exercises
  .flatMap(exercise => (QUICK_REPS[exercise] || [5, 10]).map(reps => ({ exercise, reps }))));

const hpPercent = (hp) => Math.min(100, Math.max(0, (hp / fight.value.max_hp) * 100));
const hpColor = (hp) => hpPercent(hp) > 50 ? 'bg-emerald-500' : hpPercent(hp) > 20 ? 'bg-amber-500' : 'bg-red-500';

const result = computed(() => {
  const f = fight.value;
  if (f?.status !== 'completed') return null;
  const rows = [
    { id: f.challenger_id, name: f.challenger_name, damage: f.damage1, hp: f.hp1 },
    { id: f.challenged_id, name: f.challenged_name, damage: f.damage2, hp: f.hp2 },
  ];
  const winner = rows.find(row => row.id === f.winner_id)?.name;
  const lost = Boolean(winner) && isParticipant.value && f.winner_id !== myId.value;
  return { rows, winner, lost, title: !winner ? 'pvp_draw' : lost ? 'pvp_defeat' : 'pvp_victory' };
});

const throwConfetti = (options = {}) => {
  confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 }, useWorker: false, disableForReducedMotion: true, ...options });
};

const refresh = async () => {
  const id = fightId.value;
  try {
    const { data } = await axios.get(`/api/pvp/${id}`);
    if (!mounted || id !== fightId.value) return;
    const wasActive = isActive.value;
    fight.value = data;
    loadError.value = null;
    if (!data.allowed_exercises.includes(manualEx.value)) manualEx.value = data.allowed_exercises[0];

    if (data.status === 'active') {
      if (data.seconds_left > 0) startClock(data.seconds_left);
      else closeFight();
    } else {
      stopClock();
      if (wasActive && result.value && !result.value.lost) throwConfetti({ particleCount: 200, spread: 100, origin: { y: 0.5 } });
    }
  } catch (error) {
    if (!mounted || id !== fightId.value) return;
    // Con el duelo ya en pantalla, un fallo de red no lo borra: se vuelve a pedir en la siguiente.
    if (error.response?.status === 404) {
      fight.value = null;
      loadError.value = 'not_found';
    } else if (!fight.value) {
      loadError.value = 'failed';
    }
  }
};

// A cero lo cierra cualquiera de los dos. Quien solo mira espera a que lo cierren (o al cron).
let closing = false;
const closeFight = async () => {
  if (closing) return;
  closing = true;
  try {
    while (mounted && isActive.value && secondsLeft.value === 0) {
      if (isParticipant.value) await axios.post(`/api/pvp/${fightId.value}/finish`).catch(() => {});
      await refresh();
      if (isActive.value && secondsLeft.value === 0) await wait(3000);
    }
  } finally {
    closing = false;
  }
};
const { secondsLeft, start: startClock, stop: stopClock } = useCountdown(closeFight);

// Dos golpes casi a la vez pueden llegar en desorden: la vida solo baja y el daño solo sube.
const applyScore = ({ hp1, hp2, damage1, damage2 }) => {
  const f = fight.value;
  if (!f) return;
  f.hp1 = Math.min(f.hp1, hp1);
  f.hp2 = Math.min(f.hp2, hp2);
  f.damage1 = Math.max(f.damage1, damage1);
  f.damage2 = Math.max(f.damage2, damage2);
};

/** El número sale sobre quien recibe el golpe. */
const showHit = (attackerId, { damage, exercise, isCrit }) => {
  damageStore.addDamage(damage, exercise, attackerId === fight.value?.challenger_id ? 75 : 25, 40, isCrit);
  navigator.vibrate?.(isCrit ? 50 : 20);
};

const onRealtimeEvent = (event) => {
  // Los golpes y el confeti propios ya se han pintado al enviarlos.
  const isMine = event.userId === myId.value;
  if (event.type === 'set') {
    applyScore(event);
    if (!isMine) showHit(event.userId, event);
  } else if (event.type === 'confetti') {
    if (!isMine) throwConfetti();
  } else {
    refresh(); // start, finish, declined, cancelled
  }
};

const logSet = async (exercise, reps) => {
  if (logging.value || resting.value || secondsLeft.value === 0) return;
  logging.value = true;
  try {
    const { data } = await axios.post(`/api/pvp/${fightId.value}/log-set`, { exercise, reps });
    applyScore(data);
    showHit(myId.value, { ...data, exercise });
    manualReps.value = null;
    notificationStore.notify(i18n.t('pvp_hit', { n: data.damage }), 'success', 1500);
    resting.value = true;
    setTimeout(() => { resting.value = false; }, REST_MS);
    if (data.opponentHp <= 0) await refresh();
  } catch (error) {
    notificationStore.notify(error.response?.data?.message || i18n.t('pvp_log_failed'), 'error');
    if (error.response?.status === 409) refresh(); // ya había terminado
  } finally {
    logging.value = false;
  }
};

/** Aceptar, rechazar (quien lo recibe) o cancelar (quien lo envió). */
const answer = async (action) => {
  answering.value = true;
  try {
    await axios.post(`/api/pvp/${fightId.value}/${action}`);
  } catch (error) {
    notificationStore.notify(error.response?.data?.message || i18n.t('pvp_action_failed'), 'error');
  } finally {
    await refresh();
    answering.value = false;
  }
};

const sendConfetti = async () => {
  confettiCooldown.value = true;
  setTimeout(() => { confettiCooldown.value = false; }, CONFETTI_MS);
  throwConfetti();
  // Que no llegue al rival no merece un aviso en mitad del duelo.
  await axios.post(`/api/pvp/${fightId.value}/confetti`).catch(() => {});
};

const leave = () => router.push({ name: 'social', query: { tab: 'battles' } });

const open = async (id) => {
  if (fightId.value) socketStore.unsubscribeFromPvp(fightId.value);
  stopClock();
  fightId.value = id;
  fight.value = null;
  loadError.value = null;
  refresh();
  await socketStore.subscribeToPvp(id, onRealtimeEvent);
  // La conexión tarda: si ya se ha ido de la página, que no se quede suscrito.
  if (!mounted || fightId.value !== id) socketStore.unsubscribeFromPvp(id);
};

// Con el móvil bloqueado no llegan los golpes del rival: al volver se pide cómo va.
const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };

let poll = null;
onMounted(() => {
  open(route.params.id);
  document.addEventListener('visibilitychange', onVisible);
  poll = setInterval(() => {
    if (!socketStore.connected && ['pending', 'active'].includes(fight.value?.status)) onVisible();
  }, POLL_MS);
});

// De un duelo a otro (p. ej. desde una notificación) la página es la misma.
watch(() => route.params.id, (id) => { if (id && route.name === 'pvp') open(id); });

onUnmounted(() => {
  mounted = false;
  socketStore.unsubscribeFromPvp(fightId.value);
  document.removeEventListener('visibilitychange', onVisible);
  clearInterval(poll);
});
</script>

<style scoped>
.animate-float {
  animation: float 4s ease-in-out infinite;
}

@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
}

@media (prefers-reduced-motion: reduce) {
  .animate-float { animation: none; }
}

.no-scrollbar::-webkit-scrollbar {
  display: none;
}

.pvp-result-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 2.5rem;
  box-shadow: 0 0 100px rgba(59, 130, 246, 0.2);
}
</style>
