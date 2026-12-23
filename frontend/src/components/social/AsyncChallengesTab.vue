<template>
  <div class="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">

    <!-- Header + New Challenge button -->
    <div class="flex items-center justify-between gap-3">
      <div>
        <h2 class="text-lg font-black uppercase italic tracking-tight text-foreground">{{ i18n.t('ch24_title') }}</h2>
        <p class="text-[10px] text-muted uppercase tracking-widest mt-0.5">{{ i18n.t('ch24_subtitle') }}</p>
      </div>
      <button
        @click="showNewModal = true"
        class="shrink-0 flex items-center gap-2 px-4 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 shadow-lg shadow-primary-500/20"
      >
        <Plus class="w-3.5 h-3.5" />
        {{ i18n.t('ch24_new') }}
      </button>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="py-16 flex flex-col items-center gap-4">
      <div class="w-10 h-10 border-4 border-primary-500/20 border-t-primary-500 animate-spin rounded-full"></div>
      <p class="text-[10px] font-black text-muted uppercase tracking-[0.4em]">{{ i18n.t('ch24_loading') }}</p>
    </div>

    <div v-else-if="loadFailed" class="py-16 flex flex-col items-center gap-4 text-center">
      <p class="text-xs font-black text-muted uppercase tracking-widest">{{ i18n.t('pvp_load_failed') }}</p>
      <button @click="fetchChallenges" class="px-5 py-2.5 bg-primary-500 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all hover:bg-primary-600 active:scale-95">
        {{ i18n.t('pvp_retry') }}
      </button>
    </div>

    <template v-else>
      <!-- Pending (waiting for me to accept) -->
      <section v-if="received.length" class="space-y-3">
        <div class="flex items-center gap-2">
          <div class="w-2 h-2 rounded-full bg-amber-500 animate-pulse shadow-[0_0_8px_rgba(245,158,11,0.8)]"></div>
          <h3 class="text-[10px] font-black text-amber-500 uppercase tracking-[0.4em]">{{ i18n.t('pvp_incoming_challenges') }}</h3>
          <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-xs font-black text-amber-500 border border-amber-500/30">{{ received.length }}</span>
        </div>
        <div v-for="c in received" :key="c.id" class="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div class="flex items-center gap-3 min-w-0">
            <UserAvatar :src="c.challenger_avatar" :name="c.challenger_name" class="shrink-0 w-10 h-10 rounded-xl border border-amber-500/30" />
            <div class="min-w-0">
              <p class="text-sm font-black text-foreground uppercase italic tracking-tight truncate">{{ c.challenger_name }}</p>
              <p class="text-[10px] text-muted uppercase tracking-widest mt-0.5">{{ goalText(c) }} · {{ prizeText(c) }}</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button @click="closeChallenge(c.id)" :disabled="acting === c.id" class="px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border border-border text-muted hover:border-red-500/30 hover:text-red-400 transition-all active:scale-95 disabled:opacity-40">
              {{ i18n.t('pvp_decline') }}
            </button>
            <button @click="acceptChallenge(c.id)" :disabled="acting === c.id" class="px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest bg-amber-500 hover:bg-amber-600 text-black transition-all active:scale-95 shadow-lg shadow-amber-500/20 disabled:opacity-40">
              {{ i18n.t('pvp_accept') }}
            </button>
          </div>
        </div>
      </section>

      <!-- Active -->
      <section v-if="active.length" class="space-y-3">
        <div class="flex items-center gap-2">
          <div class="w-2 h-2 rounded-full bg-primary-500 animate-pulse shadow-[0_0_8px_rgba(99,102,241,0.8)]"></div>
          <h3 class="text-[10px] font-black text-primary-500 uppercase tracking-[0.4em]">{{ i18n.t('ch24_active') }}</h3>
        </div>
        <div v-for="c in active" :key="c.id" class="bg-primary-500/5 border border-primary-500/20 rounded-2xl p-5 space-y-4">
          <!-- VS header -->
          <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div class="text-center min-w-0">
              <p class="text-[10px] font-black text-muted uppercase tracking-widest truncate">{{ c.mine.name }}</p>
              <p class="text-3xl font-black text-foreground italic tracking-tighter tabular-nums">{{ number(c.mine.score) }}</p>
            </div>
            <div class="flex flex-col items-center gap-1 text-center">
              <Swords class="w-5 h-5 text-primary-500" />
              <span class="text-xs font-black text-muted uppercase tracking-widest">{{ goalText(c) }}</span>
              <span class="text-[10px] font-black text-primary-500 font-mono tabular-nums">{{ countdown(c) }}</span>
            </div>
            <div class="text-center min-w-0">
              <p class="text-[10px] font-black text-muted uppercase tracking-widest truncate">{{ c.rival.name }}</p>
              <p class="text-3xl font-black text-foreground italic tracking-tighter tabular-nums">{{ number(c.rival.score) }}</p>
            </div>
          </div>
          <!-- Lo que lleva cada uno hacia la meta -->
          <div class="flex items-center gap-2">
            <div class="h-2 flex-1 bg-foreground/10 rounded-full overflow-hidden">
              <div class="h-full bg-primary-500 rounded-full transition-all duration-700" :style="{ width: goalPercent(c, c.mine) + '%' }"></div>
            </div>
            <div class="h-2 flex-1 bg-foreground/10 rounded-full overflow-hidden rotate-180">
              <div class="h-full bg-amber-500 rounded-full transition-all duration-700" :style="{ width: goalPercent(c, c.rival) + '%' }"></div>
            </div>
          </div>
          <p class="text-[10px] text-center text-muted">{{ i18n.t('ch24_prize', { prize: prizeText(c) }) }}</p>
        </div>
      </section>

      <!-- Enviados, sin contestar -->
      <section v-if="sent.length" class="space-y-3">
        <h3 class="text-[10px] font-black text-muted uppercase tracking-[0.4em]">{{ i18n.t('pvp_sent_challenges') }}</h3>
        <div v-for="c in sent" :key="c.id" class="bg-foreground/[0.02] border border-border rounded-2xl p-4 flex items-center justify-between gap-4">
          <div class="flex items-center gap-3 min-w-0">
            <UserAvatar :src="c.challenged_avatar" :name="c.challenged_name" class="shrink-0 w-8 h-8 rounded-xl border border-border text-xs" />
            <div class="min-w-0">
              <p class="text-xs font-black text-foreground uppercase italic truncate">{{ c.challenged_name }}</p>
              <p class="text-[10px] text-muted">{{ goalText(c) }} · {{ i18n.t('pvp_pending') }}</p>
            </div>
          </div>
          <button @click="closeChallenge(c.id)" :disabled="acting === c.id" class="shrink-0 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border border-border text-muted hover:border-red-500/30 hover:text-red-400 transition-all active:scale-95 disabled:opacity-40">
            {{ i18n.t('btn_cancel') }}
          </button>
        </div>
      </section>

      <!-- Finished -->
      <section v-if="finished.length" class="space-y-3">
        <h3 class="text-[10px] font-black text-muted uppercase tracking-[0.4em]">{{ i18n.t('pvp_history') }}</h3>
        <div v-for="c in finished" :key="c.id" class="bg-foreground/[0.02] border border-border rounded-2xl p-4 flex items-center justify-between gap-4 opacity-70">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              :class="c.won ? 'bg-emerald-500/20 border border-emerald-500/30' : 'bg-foreground/10 border border-border'">
              <Trophy v-if="c.won" class="w-4 h-4 text-emerald-500" />
              <Swords v-else class="w-4 h-4 text-muted" />
            </div>
            <div class="min-w-0">
              <p class="text-xs font-black text-foreground uppercase italic truncate">{{ c.rival.name }}</p>
              <p class="text-[10px] text-muted">{{ number(c.mine.score) }} – {{ number(c.rival.score) }} · {{ goalText(c) }}</p>
            </div>
          </div>
          <span class="shrink-0 text-[10px] font-black uppercase tracking-widest"
            :class="c.won ? 'text-emerald-500' : c.winner_id ? 'text-muted' : 'text-amber-400'">
            {{ i18n.t(c.won ? 'ch24_won' : c.winner_id ? 'ch24_lost' : 'pvp_draw') }}
          </span>
        </div>
      </section>

      <!-- Empty state -->
      <div v-if="!received.length && !active.length && !sent.length && !finished.length" class="py-16 flex flex-col items-center gap-4 text-center">
        <div class="w-16 h-16 rounded-2xl bg-foreground/5 border border-border flex items-center justify-center">
          <Swords class="w-7 h-7 text-muted/40" />
        </div>
        <div>
          <p class="text-sm font-black text-foreground uppercase italic">{{ i18n.t('ch24_empty') }}</p>
          <p class="text-[10px] text-muted mt-1">{{ i18n.t('ch24_empty_desc') }}</p>
        </div>
        <button @click="showNewModal = true" class="px-5 py-2.5 bg-primary-500 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all hover:bg-primary-600 active:scale-95">
          {{ i18n.t('ch24_first') }}
        </button>
      </div>
    </template>

    <!-- New Challenge Modal -->
    <Teleport to="body">
      <div v-if="showNewModal" class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm" @click.self="showNewModal = false">
        <div role="dialog" aria-modal="true" :aria-label="i18n.t('ch24_new_title')" class="w-full max-w-md bg-surface border border-border rounded-3xl p-6 space-y-6 shadow-2xl animate-in slide-in-from-bottom-4 duration-300">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-black text-foreground uppercase italic tracking-tight">{{ i18n.t('ch24_new_title') }}</h3>
            <button @click="showNewModal = false" :aria-label="i18n.t('btn_cancel')" class="w-8 h-8 rounded-lg border border-border flex items-center justify-center text-muted hover:text-foreground transition-colors">
              <X class="w-4 h-4" />
            </button>
          </div>

          <!-- Opponent search -->
          <div class="space-y-2">
            <label for="ch24-rival" class="text-[10px] font-black text-muted uppercase tracking-widest">{{ i18n.t('ch24_rival') }}</label>
            <input
              id="ch24-rival"
              v-model="search"
              @input="searchUsers"
              type="text"
              autocomplete="off"
              :placeholder="i18n.t('ch24_search')"
              class="w-full bg-foreground/[0.04] border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary-500/50 transition-colors"
            />
            <div v-if="searchResults.length" class="border border-border rounded-xl overflow-hidden divide-y divide-border">
              <button
                v-for="u in searchResults"
                :key="u.id"
                @click="selectOpponent(u)"
                class="w-full flex items-center gap-3 px-4 py-3 hover:bg-foreground/[0.04] transition-colors text-left"
              >
                <UserAvatar :src="u.avatar_url" :name="u.name" class="w-8 h-8 rounded-full text-xs" />
                <span class="text-sm font-semibold text-foreground truncate">{{ u.name }}</span>
              </button>
            </div>
            <p v-if="form.opponentName" class="text-xs text-primary-400 font-semibold">
              ✓ {{ form.opponentName }}
            </p>
          </div>

          <!-- Goal type -->
          <div class="space-y-2">
            <p class="text-[10px] font-black text-muted uppercase tracking-widest">{{ i18n.t('ch24_goal') }}</p>
            <div class="grid grid-cols-2 gap-2">
              <button
                v-for="(goal, type) in GOALS"
                :key="type"
                @click="selectGoal(type)"
                :aria-pressed="form.goalType === type"
                class="px-3 py-2.5 rounded-xl border text-xs font-black uppercase tracking-wider transition-all"
                :class="form.goalType === type ? 'bg-primary-500/20 border-primary-500/50 text-primary-400' : 'border-border text-muted hover:border-border/80 hover:text-foreground'"
              >
                {{ i18n.t(goal.label) }}
              </button>
            </div>
          </div>

          <!-- Goal value -->
          <div class="space-y-2">
            <label for="ch24-target" class="text-[10px] font-black text-muted uppercase tracking-widest flex items-center justify-between">
              <span>{{ i18n.t('ch24_target') }} <span class="text-primary-500 ml-1">{{ goalText({ goal_type: form.goalType, goal_value: form.goalValue }) }}</span></span>
              <span class="text-amber-400">{{ prizeText(reward) }}</span>
            </label>
            <input
              id="ch24-target"
              v-model.number="form.goalValue"
              type="range"
              :min="goalRange.min"
              :max="goalRange.max"
              :step="goalRange.step"
              class="w-full accent-primary-500"
            />
            <div class="flex justify-between text-[10px] text-muted">
              <span>{{ number(goalRange.min) }}</span>
              <span>{{ number(goalRange.max) }}</span>
            </div>
          </div>

          <button
            @click="createChallenge"
            :disabled="!form.challengedId || creating"
            class="w-full py-3.5 bg-primary-500 hover:bg-primary-600 disabled:opacity-40 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 shadow-lg shadow-primary-500/20"
          >
            {{ i18n.t(creating ? 'ch24_sending' : 'ch24_send') }}
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useNow } from '@vueuse/core';
import { Swords, Plus, Trophy, X } from 'lucide-vue-next';
import axios from 'axios';
import UserAvatar from '@/components/ui/UserAvatar.vue';
import { useI18nStore } from '@/stores/i18n';
import { useAuthStore } from '@/stores/auth';
import { useNotificationStore } from '@/stores/notification';
import { formatClock } from '@/utils/duration';

const i18n = useI18nStore();
const authStore = useAuthStore();
const notifStore = useNotificationStore();

const challenges = ref([]);
const loading = ref(true);
const loadFailed = ref(false);
const acting = ref(null);
const showNewModal = ref(false);
const creating = ref(false);
const search = ref('');
const searchResults = ref([]);
let searchTimer = null;

// El premio lo decide el servidor (calcReward en backend/async_challenges.js); aquí se adelanta.
const GOALS = {
  reps: { label: 'ch24_goal_reps', unit: 'pvp_reps', min: 50, max: 1000, step: 50, start: 100, coinRate: 2, gemEvery: 100 },
  damage: { label: 'x_boss_damage', unit: 'pvp_damage', min: 500, max: 50000, step: 500, start: 5000, coinRate: 0.04, gemEvery: 5000 },
};
const emptyForm = () => ({ challengedId: null, opponentName: '', goalType: 'reps', goalValue: GOALS.reps.start });
const form = ref(emptyForm());
const goalRange = computed(() => GOALS[form.value.goalType]);
const reward = computed(() => {
  const { coinRate, gemEvery } = goalRange.value;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  return {
    reward_coins: clamp(Math.round(form.value.goalValue * coinRate), 50, 2000),
    reward_gems: clamp(Math.floor(form.value.goalValue / gemEvery), 1, 10),
  };
});
const selectGoal = (type) => { Object.assign(form.value, { goalType: type, goalValue: GOALS[type].start }); };

const number = (value) => Number(value || 0).toLocaleString(i18n.locale === 'es' ? 'es-ES' : 'en-GB');
const goalText = (c) => `${number(c.goal_value)} ${i18n.t(GOALS[c.goal_type]?.unit || c.goal_type)}`;
const prizeText = (c) => `🏆 ${number(c.reward_coins)} RC + ${c.reward_gems} 💎`;
const goalPercent = (c, side) => Math.min(100, Math.round((side.score / c.goal_value) * 100));

/** Cada reto visto desde quien mira: lo suyo y lo de su rival. */
const mine = computed(() => {
  const me = authStore.user?.id;
  return challenges.value.map((c) => {
    const sides = [
      { id: c.challenger_id, name: c.challenger_name, score: c.challenger_score },
      { id: c.challenged_id, name: c.challenged_name, score: c.challenged_score },
    ];
    if (c.challenged_id === me) sides.reverse();
    return { ...c, mine: sides[0], rival: sides[1], isMine: c.challenger_id === me, won: Boolean(c.winner_id) && c.winner_id === me };
  });
});
const received = computed(() => mine.value.filter(c => c.status === 'pending' && !c.isMine));
const sent = computed(() => mine.value.filter(c => c.status === 'pending' && c.isMine));
const active = computed(() => mine.value.filter(c => c.status === 'active'));
const finished = computed(() => mine.value.filter(c => c.status === 'finished'));

const now = useNow({ interval: 1000 });
const secondsLeft = (c) => Math.max(0, (new Date(c.expires_at) - now.value) / 1000);
const countdown = (c) => formatClock(secondsLeft(c));

const fetchChallenges = async () => {
  try {
    const { data } = await axios.get('/api/challenges');
    challenges.value = data;
    loadFailed.value = false;
  } catch (e) {
    console.error(e);
    loadFailed.value = challenges.value.length === 0;
  } finally {
    loading.value = false;
  }
};

// Al acabarse el tiempo de uno, el servidor decide quién gana: se vuelve a pedir la lista.
watch(() => active.value.filter(c => secondsLeft(c) === 0).length, (over, before) => { if (over > before) fetchChallenges(); });

const answer = async (id, action, message = '') => {
  acting.value = id;
  try {
    await axios.post(`/api/challenges/${id}/${action}`);
    if (message) notifStore.notify(message, 'success');
  } catch (e) {
    notifStore.notify(e.response?.data?.message || i18n.t('pvp_action_failed'), 'error');
  } finally {
    await fetchChallenges();
    acting.value = null;
  }
};
const acceptChallenge = (id) => answer(id, 'accept', i18n.t('ch24_accepted'));
/** Rechaza un reto recibido o cancela uno enviado. */
const closeChallenge = (id) => answer(id, 'decline');

const searchUsers = () => {
  clearTimeout(searchTimer);
  // Al cambiar el texto, quien estaba elegido deja de estarlo.
  form.value.challengedId = null;
  form.value.opponentName = '';
  if (search.value.trim().length < 2) { searchResults.value = []; return; }
  searchTimer = setTimeout(async () => {
    const wanted = search.value;
    try {
      const { data } = await axios.get(`/api/social/search?q=${encodeURIComponent(wanted)}`);
      if (wanted === search.value) searchResults.value = data.filter(u => u.id !== authStore.user?.id).slice(0, 5);
    } catch (e) {
      console.error(e);
    }
  }, 300);
};

const selectOpponent = (u) => {
  clearTimeout(searchTimer);
  form.value.challengedId = u.id;
  form.value.opponentName = u.name;
  search.value = u.name;
  searchResults.value = [];
};

const createChallenge = async () => {
  if (!form.value.challengedId) return;
  creating.value = true;
  try {
    const { challengedId, goalType, goalValue } = form.value;
    await axios.post('/api/challenges', { challengedId, goalType, goalValue });
    notifStore.notify(i18n.t('ch24_sent'), 'success');
    showNewModal.value = false;
    form.value = emptyForm();
    search.value = '';
    await fetchChallenges();
  } catch (e) {
    notifStore.notify(e.response?.data?.message || i18n.t('pvp_challenge_failed'), 'error');
  } finally {
    creating.value = false;
  }
};

onMounted(fetchChallenges);
</script>
