<template>
  <div class="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col gap-5 px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(12px,env(safe-area-inset-top))]">
    <header class="flex items-center gap-1">
      <button type="button" class="os-iconbtn -ml-2.5" :aria-label="i18n.t('page_back')" @click="leave"><ChevronLeft class="h-6 w-6" /></button>
      <h1 class="min-w-0 flex-1 truncate text-xl text-foreground">{{ i18n.t('pvp_page_title') }}</h1>
      <button v-if="isActive && isParticipant" type="button" class="os-iconbtn" :disabled="confettiCooldown" :aria-label="i18n.t('pvp_confetti')" :title="i18n.t('pvp_confetti')" @click="sendConfetti"><PartyPopper class="h-5 w-5" /></button>
    </header>

    <!-- Cargando, o no se puede enseñar -->
    <EmptyState v-if="loadError" :icon="Swords" :title="i18n.t(loadError === 'not_found' ? 'pvp_not_found' : 'pvp_load_failed')">
      <button v-if="loadError !== 'not_found'" type="button" class="os-command" @click="refresh">{{ i18n.t('x_retry') }}</button>
      <button type="button" class="os-command os-command--secondary" @click="leave">{{ i18n.t('pvp_return') }}</button>
    </EmptyState>
    <div v-else-if="!fight" class="h-80 animate-pulse rounded-xl bg-[var(--os-panel)]" :aria-label="i18n.t('x_loading')"></div>

    <template v-else>
      <!-- La arena: quién lucha, la vida de cada uno y el reloj -->
      <section class="os-arena arena">
        <img :src="arenaImage(fight.battlefield)" alt="" class="arena__image" @error="showDefaultArena" />
        <p v-if="fight.status === 'pending' || isActive" class="arena__clock os-num" :class="{ 'arena__clock--last': isActive && secondsLeft <= 10 }" role="timer" :aria-label="i18n.t('pvp_time')">{{ formatClock(isActive ? secondsLeft : fight.time_limit) }}</p>
        <div class="arena__fighters">
          <div v-for="(fighter, i) in fighters" :key="fighter.id" ref="corners" class="arena__fighter" :class="{ 'arena__fighter--right': i, 'arena__fighter--down': fighter.down }">
            <UserAvatar :src="fighter.avatar" :name="fighter.name" class="h-20 w-20 rounded-full border-2 border-white/80 !bg-[#2a2a2d] text-3xl !text-white sm:h-24 sm:w-24" />
            <p class="mt-2 flex max-w-full items-center gap-1.5 font-semibold text-white"><span class="truncate">{{ fighter.name }}</span><Trophy v-if="fighter.won" class="h-4 w-4 shrink-0 text-amber-400" :aria-label="i18n.t('pvp_card_winner')" /></p>
            <span class="arena__life" :class="`arena__life--${fighter.tone}`" role="progressbar" :aria-label="fighter.name" :aria-valuenow="Math.round(fighter.percent)" aria-valuemin="0" aria-valuemax="100"><i :style="{ width: `${fighter.percent}%` }"></i></span>
            <p class="text-sm tabular-nums text-white/80"><b class="os-num font-semibold text-white">{{ fighter.value }}</b> {{ fighter.unit }}</p>
          </div>
        </div>
      </section>

      <!-- Terminado -->
      <section v-if="result" class="os-card p-5">
        <h2 class="text-2xl font-semibold text-foreground">{{ result.title }}</h2>
        <p class="mt-1 text-sm text-muted">{{ result.text }}</p>
        <dl class="os-rows mt-4 border-t border-[var(--os-line)]">
          <div v-for="fighter in fighters" :key="fighter.id" class="flex items-baseline justify-between gap-3 py-3">
            <dt class="min-w-0 truncate text-foreground">{{ fighter.name }}</dt>
            <dd class="shrink-0 text-sm text-muted"><b class="os-num text-base font-semibold text-foreground">{{ i18n.n(fighter.damage, 0) }}</b> {{ i18n.t('pvp_damage') }}</dd>
          </div>
        </dl>
        <button type="button" class="os-command mt-3 w-full" @click="leave">{{ i18n.t('pvp_return') }}</button>
      </section>

      <!-- Se acabó el tiempo: el servidor está haciendo las cuentas -->
      <p v-else-if="isActive && secondsLeft === 0" role="status" class="flex items-center justify-center gap-2 py-6 text-muted"><Loader2 class="h-4 w-4 animate-spin" />{{ i18n.t('pvp_closing') }}</p>

      <!-- En marcha: apuntar series -->
      <form v-else-if="isActive && isParticipant" class="space-y-4" @submit.prevent="logSet(reps)">
        <div class="os-tabs" role="group" :aria-label="i18n.t('pvp_exercise')">
          <button v-for="slug in fight.allowed_exercises" :key="slug" type="button" class="os-tabs__tab" :aria-pressed="slug === exercise" @click="exercise = slug">{{ i18n.t(slug) }}</button>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <button v-for="amount in QUICK_REPS[exercise] || [5, 10]" :key="amount" type="button" class="quick os-num" :disabled="blocked" :aria-label="i18n.t('pvp_log_n', { n: amount, exercise: i18n.t(exercise) })" @click="logSet(amount)">+{{ amount }}</button>
          <input v-model.number="reps" type="number" inputmode="numeric" min="1" max="500" class="os-field os-num !min-h-[64px] text-center !text-2xl font-semibold" :aria-label="i18n.t('pvp_reps')" :placeholder="i18n.t('pvp_other')" />
        </div>
        <button type="submit" class="os-command w-full" :disabled="blocked || !reps">{{ i18n.t(resting ? 'pvp_rest' : 'pvp_log_reps') }}</button>
        <p class="text-center text-sm text-muted">{{ i18n.t('pvp_rest_text') }}</p>
      </form>
      <p v-else-if="isActive" class="py-6 text-center text-muted">{{ i18n.t('pvp_watching') }}</p>

      <!-- Sin aceptar -->
      <section v-else-if="fight.status === 'pending'" class="os-card p-5">
        <h2 class="text-xl font-semibold text-foreground">{{ i18n.t(isChallenged ? 'pvp_received_from' : 'pvp_waiting_for', { name: rival.name }) }}</h2>
        <p class="mt-1 text-sm text-muted">{{ i18n.t(isChallenged ? 'pvp_request_desc' : 'pvp_waiting_desc') }}</p>
        <dl class="os-rows mt-4 border-t border-[var(--os-line)] text-sm">
          <div v-for="term in terms" :key="term.label" class="flex items-baseline justify-between gap-4 py-2.5"><dt class="text-muted">{{ term.label }}</dt><dd class="text-right text-foreground">{{ term.value }}</dd></div>
        </dl>
        <div class="mt-4 flex gap-2 [&>*]:flex-1">
          <template v-if="isChallenged">
            <button type="button" class="os-command !flex-[2]" :disabled="answering" @click="answer('accept')">{{ i18n.t('pvp_accept_challenge') }}</button>
            <button type="button" class="os-command os-command--secondary" :disabled="answering" @click="answer('decline')">{{ i18n.t('pvp_decline') }}</button>
          </template>
          <button v-else type="button" class="os-command os-command--secondary" :disabled="answering" @click="answer('decline')">{{ i18n.t('pvp_cancel') }}</button>
        </div>
      </section>

      <EmptyState v-else :icon="Swords" :title="i18n.t(`pvp_${fight.status}`)">
        <button type="button" class="os-command os-command--secondary" @click="leave">{{ i18n.t('pvp_return') }}</button>
      </EmptyState>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import { ChevronLeft, Loader2, PartyPopper, Swords, Trophy } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import UserAvatar from '@/components/ui/UserAvatar.vue';
import { useCountdown } from '@/composables/useCountdown';
import { useAuthStore } from '@/stores/auth';
import { useDamageStore } from '@/stores/damage';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useSocketStore } from '@/stores/socket';
import { celebrate } from '@/utils/celebrate';
import { formatClock, formatDuration } from '@/utils/duration';
import { arenaImage, arenaNameKey, showDefaultArena } from '@/utils/pvpArenas';
import { duelSides } from '@/utils/versus';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const damageStore = useDamageStore();
const socketStore = useSocketStore();

// Repeticiones de los botones rápidos de cada ejercicio: un toque y a seguir.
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
const exercise = ref('');
const reps = ref(null);
const corners = ref([]);

let mounted = true;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const myId = computed(() => auth.user?.id);
const isChallenged = computed(() => fight.value?.challenged_id === myId.value);
const isParticipant = computed(() => isChallenged.value || fight.value?.challenger_id === myId.value);
const isActive = computed(() => fight.value?.status === 'active');
const blocked = computed(() => logging.value || resting.value);

const fighters = computed(() => duelSides(fight.value, i18n, myId.value).map((side) => ({
  ...side, down: side.percent === 0 || (Boolean(fight.value.winner_id) && !side.won),
})));
const rival = computed(() => fighters.value.find((fighter) => fighter.id !== myId.value) || fighters.value[1]);

const terms = computed(() => [
  { label: i18n.t('pvp_allowed_exercises'), value: i18n.list(fight.value.allowed_exercises.map((slug) => i18n.t(slug))) },
  { label: i18n.t('pvp_time_limit'), value: formatDuration(fight.value.time_limit) },
  { label: i18n.t('pvp_target_hp'), value: i18n.n(fight.value.max_hp, 0) },
  { label: i18n.t('pvp_select_battlefield'), value: i18n.t(arenaNameKey(fight.value.battlefield)) },
  { label: i18n.t('pvp_cap'), value: i18n.t(fight.value.anticheat_enabled === false ? 'pvp_cap_off' : 'pvp_cap_on') },
]);

const result = computed(() => {
  if (fight.value?.status !== 'completed') return null;
  const winner = fighters.value.find((fighter) => fighter.won);
  if (!winner) return { title: i18n.t('match_draw'), text: i18n.t('pvp_result_draw') };
  const byLife = fighters.value.some((fighter) => fighter.percent === 0);
  const text = i18n.t(byLife ? 'pvp_result_life' : 'pvp_result_time');
  if (!isParticipant.value) return { title: i18n.t('pvp_won_by', { name: winner.name }), text };
  const won = winner.id === myId.value;
  return { won, title: i18n.t(won ? 'match_won' : 'match_lost'), text };
});

const refresh = async () => {
  const id = fightId.value;
  try {
    const { data } = await axios.get(`/api/pvp/${id}`);
    if (!mounted || id !== fightId.value) return;
    const wasActive = isActive.value;
    fight.value = data;
    loadError.value = null;
    if (!data.allowed_exercises.includes(exercise.value)) exercise.value = data.allowed_exercises[0];

    if (data.status === 'active') {
      if (data.seconds_left > 0) startClock(data.seconds_left);
      else closeFight();
    } else {
      stopClock();
      if (wasActive && result.value?.won) celebrate({ particleCount: 200, spread: 100 });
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

/** El número sale sobre la foto de quien recibe el golpe. */
const showHit = (attackerId, { damage, exercise: slug, isCrit }) => {
  const target = attackerId === fighters.value[0].id ? 1 : 0;
  const box = corners.value[target]?.firstElementChild?.getBoundingClientRect();
  const x = box ? ((box.left + box.width / 2) / window.innerWidth) * 100 : target ? 75 : 25;
  const y = box ? ((box.top + box.height / 2) / window.innerHeight) * 100 : 30;
  damageStore.addDamage(damage, slug, x, y, isCrit);
  navigator.vibrate?.(isCrit ? 50 : 20);
};

const onRealtimeEvent = (event) => {
  // Los golpes y el confeti propios ya se han pintado al enviarlos.
  const isMine = event.userId === myId.value;
  if (event.type === 'set') {
    applyScore(event);
    if (!isMine) showHit(event.userId, event);
  } else if (event.type === 'confetti') {
    if (!isMine) celebrate();
  } else {
    refresh(); // start, finish, declined, cancelled
  }
};

const logSet = async (amount) => {
  if (!amount || blocked.value || secondsLeft.value === 0) return;
  logging.value = true;
  const slug = exercise.value;
  try {
    const { data } = await axios.post(`/api/pvp/${fightId.value}/log-set`, { exercise: slug, reps: amount });
    applyScore(data);
    showHit(myId.value, { ...data, exercise: slug });
    reps.value = null;
    resting.value = true;
    setTimeout(() => { resting.value = false; }, REST_MS);
    if (data.opponentHp <= 0) await refresh();
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('pvp_log_failed'), 'error');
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
    notifications.notify(error.response?.data?.message || i18n.t('pvp_action_failed'), 'error');
  } finally {
    await refresh();
    answering.value = false;
  }
};

const sendConfetti = async () => {
  confettiCooldown.value = true;
  setTimeout(() => { confettiCooldown.value = false; }, CONFETTI_MS);
  celebrate();
  // Que no llegue al rival no merece un aviso en mitad del duelo.
  await axios.post(`/api/pvp/${fightId.value}/confetti`).catch(() => {});
};

const leave = () => router.push({ name: 'social', params: { lang: i18n.locale }, query: { tab: 'battles' } });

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
.arena { position: relative; isolation: isolate; display: flex; flex-direction: column; min-height: 300px; overflow: hidden; border: 1px solid var(--os-line); border-radius: var(--os-radius-card); background: #0c0c0e; }
.arena__image { position: absolute; inset: 0; z-index: -1; height: 100%; width: 100%; object-fit: cover; }
/* El velo que deja leer los nombres y la vida */
.arena::after { content: ''; position: absolute; inset: 35% 0 0; z-index: -1; background: linear-gradient(to top, rgba(0, 0, 0, 0.9) 45%, transparent); }
.arena__clock { align-self: center; min-width: 96px; margin-top: 14px; padding: 6px 14px; border-radius: 9999px; background: rgba(12, 12, 14, 0.78); color: #fff; font-size: 1.5rem; font-weight: 600; line-height: 1.2; text-align: center; }
.arena__clock--last { color: #ff6b5e; }
.arena__fighters { display: grid; margin-top: auto; grid-template-columns: 1fr 1fr; gap: 20px; padding: 16px; }
.arena__fighter { display: flex; min-width: 0; flex-direction: column; align-items: flex-start; }
.arena__fighter--right { align-items: flex-end; text-align: right; }
.arena__fighter--down > :first-child { filter: grayscale(1); opacity: 0.55; }
/* Cada barra se vacía hacia su lado, como en un juego de lucha */
.arena__life { display: flex; width: 100%; height: 12px; margin-block: 8px 4px; overflow: hidden; border-radius: 4px; background: rgba(255, 255, 255, 0.22); }
.arena__life > i { height: 100%; background: #3fae68; transition: width 0.5s var(--os-ease); }
.arena__life--warn > i { background: #e5a13a; }
.arena__life--danger > i { background: #e0392b; }
.arena__fighter--right .arena__life { justify-content: flex-end; }

.quick { min-height: 64px; border: 1px solid var(--os-line-strong); border-radius: var(--os-radius); background: var(--os-panel-raised); color: var(--os-text); font-size: 1.5rem; font-weight: 600; transition: background-color var(--os-dur-fast) var(--os-ease); }
.quick:active:not(:disabled) { background: color-mix(in srgb, var(--os-blue) 24%, var(--os-panel-raised)); }
.quick:disabled { color: var(--os-muted); }
@media (prefers-reduced-motion: reduce) { .arena__life > i { transition: none; } }
</style>
