<template>
  <div class="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
    
    <!-- Loading -->
    <div v-if="loading" class="py-20 flex flex-col items-center justify-center gap-4">
      <div class="w-10 h-10 border-4 border-primary-500/20 border-t-primary-500 animate-spin rounded-full"></div>
      <p class="text-[10px] font-black text-muted uppercase tracking-[0.4em]">{{ i18n.t('pvp_scanning') }}</p>
    </div>

    <div v-else-if="loadFailed" class="py-16 text-center space-y-4 bg-white/[0.02] border border-dashed border-white/5 rounded-3xl">
      <p class="text-xs font-black text-muted uppercase tracking-widest">{{ i18n.t('pvp_load_failed') }}</p>
      <button @click="fetchMyFights" class="px-6 py-3 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all">
        {{ i18n.t('pvp_retry') }}
      </button>
    </div>

    <template v-else>
      <!-- Pending Challenges (waiting for me to accept) -->
      <section v-if="pending.length > 0" class="space-y-4">
        <div class="flex items-center gap-2">
          <div class="w-2 h-2 rounded-full bg-amber-500 animate-pulse shadow-[0_0_8px_rgba(245,158,11,0.8)]"></div>
          <h3 class="text-[10px] font-black text-amber-500 uppercase tracking-[0.4em]">{{ i18n.t('pvp_incoming_challenges') }}</h3>
          <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-xs font-black text-amber-500 border border-amber-500/30">{{ pending.length }}</span>
        </div>
        <div v-for="fight in pending" :key="fight.id" 
          class="bg-amber-500/5 border border-amber-500/20 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-amber-500/10 transition-all">
          <div class="flex items-center gap-4 min-w-0">
            <UserAvatar :src="fight.challenger_avatar" :name="fight.challenger_name" class="shrink-0 w-12 h-12 rounded-2xl border border-amber-500/30" />
            <div class="min-w-0">
              <p class="text-sm font-black text-white uppercase italic tracking-tighter">{{ fight.challenger_name }}</p>
              <p class="text-xs text-muted uppercase tracking-widest font-bold">{{ i18n.t('pvp_challenge_received') }}</p>
              <div class="flex flex-wrap items-center gap-2 mt-1.5">
                <span class="px-2 py-0.5 bg-white/5 border border-white/10 rounded text-[10px] text-muted font-black uppercase">{{ arenaName(fight) }}</span>
                <span class="px-2 py-0.5 bg-white/5 border border-white/10 rounded text-[10px] text-muted font-black uppercase">{{ fight.max_hp }} HP</span>
                <span class="px-2 py-0.5 bg-white/5 border border-white/10 rounded text-[10px] text-muted font-black uppercase">{{ formatClock(fight.time_limit) }}</span>
                <span v-if="fight.anticheat_enabled === false" class="px-2 py-0.5 bg-amber-500/10 border border-amber-500/30 rounded text-[10px] text-amber-500 font-black uppercase">{{ i18n.t('pvp_no_anticheat') }}</span>
              </div>
            </div>
          </div>
          <div class="shrink-0 flex items-center gap-2">
            <button @click="closeChallenge(fight.id)" :disabled="acting === fight.id"
              class="px-4 py-3 text-muted hover:text-red-400 border border-white/10 hover:border-red-500/30 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-40">
              {{ i18n.t('pvp_decline') }}
            </button>
            <button @click="goToBattle(fight.id)"
              class="flex-1 px-6 py-3 bg-amber-500 hover:bg-amber-600 text-black rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-amber-500/20 active:scale-95">
              {{ i18n.t('pvp_accept') }}
            </button>
          </div>
        </div>
      </section>

      <!-- Active Fights (Combatting now) -->
      <section v-if="active.length > 0" class="space-y-4">
        <div class="flex items-center gap-2">
          <div class="w-2 h-2 rounded-full bg-primary-500 animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.8)]"></div>
          <h3 class="text-[10px] font-black text-primary-500 uppercase tracking-[0.4em]">{{ i18n.t('pvp_active_fights') }}</h3>
          <span class="px-2 py-0.5 rounded-full bg-primary-500/20 text-xs font-black text-primary-500 border border-primary-500/30">{{ active.length }}</span>
        </div>
        <div v-for="fight in active" :key="fight.id"
          @click="goToBattle(fight.id)"
          class="bg-primary-500/5 border border-primary-500/20 rounded-3xl p-6 flex items-center justify-between gap-4 hover:bg-primary-500/10 transition-all cursor-pointer group">
          <div class="flex items-center gap-4">
            <div class="w-12 h-12 rounded-2xl bg-primary-500/20 border border-primary-500/30 flex items-center justify-center">
              <Swords class="w-5 h-5 text-primary-500 group-hover:animate-pulse" />
            </div>
            <div>
              <p class="text-sm font-black text-white uppercase italic tracking-tighter">
                {{ fight.challenger_name }} <span class="text-primary-500/60">vs</span> {{ fight.challenged_name }}
              </p>
              <p class="text-xs text-muted uppercase tracking-widest font-bold mt-0.5">{{ arenaName(fight) }}</p>
              <div class="flex items-center gap-3 mt-2">
                <div class="space-y-0.5">
                  <p class="text-[10px] text-muted uppercase tracking-widest">{{ fight.challenger_name }}</p>
                  <div class="w-24 h-2 bg-black/40 rounded-full overflow-hidden">
                    <div class="h-full bg-emerald-500 rounded-full transition-all" :style="{ width: (fight.hp1 / fight.max_hp * 100) + '%' }"></div>
                  </div>
                </div>
                <div class="space-y-0.5">
                  <p class="text-[10px] text-muted uppercase tracking-widest">{{ fight.challenged_name }}</p>
                  <div class="w-24 h-2 bg-black/40 rounded-full overflow-hidden">
                    <div class="h-full bg-emerald-500 rounded-full transition-all" :style="{ width: (fight.hp2 / fight.max_hp * 100) + '%' }"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="flex flex-col items-end gap-2">
            <span class="px-3 py-1 bg-primary-500/20 border border-primary-500/40 rounded-full text-xs font-black text-primary-500 uppercase tracking-widest">{{ i18n.t('pvp_live') }}</span>
            <ChevronRight class="w-4 h-4 text-muted/30 group-hover:text-primary-500 transition-colors" />
          </div>
        </div>
      </section>

      <!-- Sent Pending Challenges -->
      <section v-if="sent.length > 0" class="space-y-4">
        <div class="flex items-center gap-2">
          <div class="w-2 h-2 rounded-full bg-white/20"></div>
          <h3 class="text-[10px] font-black text-muted uppercase tracking-[0.4em]">{{ i18n.t('pvp_sent_challenges') }}</h3>
          <span class="px-2 py-0.5 rounded-full bg-white/5 text-xs font-black text-muted border border-white/10">{{ sent.length }}</span>
        </div>
        <div v-for="fight in sent" :key="fight.id"
          @click="goToBattle(fight.id)"
          class="bg-white/[0.02] border border-white/5 rounded-3xl p-5 sm:p-6 flex items-center justify-between gap-4 hover:bg-white/[0.04] transition-all cursor-pointer group">
          <div class="flex items-center gap-4 min-w-0">
            <UserAvatar :src="fight.challenged_avatar" :name="fight.challenged_name" class="shrink-0 w-12 h-12 rounded-2xl border border-white/10" />
            <div class="min-w-0">
              <p class="text-sm font-black text-white/60 uppercase italic tracking-tighter truncate">
                {{ fight.challenged_name }}
              </p>
              <p class="text-xs text-muted/40 uppercase tracking-widest font-bold mt-0.5">{{ arenaName(fight) }}</p>
            </div>
          </div>
          <div class="flex flex-col items-end gap-2">
            <span class="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-xs font-black text-muted uppercase tracking-widest">{{ i18n.t('pvp_pending') }}</span>
            <button @click.stop="closeChallenge(fight.id)" :disabled="acting === fight.id"
              class="px-3 py-1 text-[10px] font-black text-muted hover:text-red-400 uppercase tracking-widest transition-colors disabled:opacity-40">
              {{ i18n.t('pvp_cancel') }}
            </button>
          </div>
        </div>
      </section>

      <!-- Empty State: no current fights -->
      <div v-if="pending.length === 0 && active.length === 0 && sent.length === 0"
        class="py-16 text-center space-y-4 bg-white/[0.02] border border-dashed border-white/5 rounded-3xl">
        <Swords class="w-10 h-10 text-muted/20 mx-auto" />
        <p class="text-xs font-black text-muted uppercase tracking-widest">{{ i18n.t('pvp_no_fights') }}</p>
        <p class="text-xs text-muted/50">{{ i18n.t('pvp_no_fights_desc') }}</p>
      </div>

      <!-- History -->
      <section v-if="history.length > 0" class="space-y-4">
        <div class="flex items-center gap-2">
          <History class="w-3.5 h-3.5 text-muted/50" />
          <h3 class="text-[10px] font-black text-muted uppercase tracking-[0.4em]">{{ i18n.t('pvp_history') }}</h3>
        </div>
        <div v-for="fight in history" :key="fight.id"
          @click="goToBattle(fight.id)"
          class="bg-white/[0.02] border border-white/5 rounded-2xl p-5 flex items-center justify-between gap-4 hover:bg-white/[0.04] transition-all cursor-pointer group opacity-70 hover:opacity-100">
          <div class="flex items-center gap-4">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center"
              :class="fight.winner_id === authStore.user?.id ? 'bg-amber-500/20 border border-amber-500/30' : 'bg-white/5 border border-white/10'">
              <Trophy v-if="fight.winner_id === authStore.user?.id" class="w-4 h-4 text-amber-500" />
              <Swords v-else class="w-4 h-4 text-muted/40" />
            </div>
            <div>
              <p class="text-xs font-black text-white uppercase italic tracking-tighter">
                {{ fight.challenger_name }} <span class="text-muted/50">vs</span> {{ fight.challenged_name }}
              </p>
              <p class="text-xs text-muted uppercase tracking-widest font-bold mt-0.5">{{ arenaName(fight) }}</p>
            </div>
          </div>
          <div class="text-right">
            <p class="text-xs font-black uppercase tracking-widest"
              :class="fight.winner_id === authStore.user?.id ? 'text-amber-500' : (fight.winner_id === null ? 'text-muted' : 'text-red-400')">
              {{ fight.winner_id === authStore.user?.id ? i18n.t('pvp_victory') : (fight.winner_id === null ? i18n.t('pvp_draw') : i18n.t('pvp_defeat')) }}
            </p>
            <p class="text-[10px] text-muted/40 uppercase tracking-widest mt-1">{{ fight.damage1 }} / {{ fight.damage2 }} {{ i18n.t('pvp_damage') }}</p>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import axios from 'axios';
import { Swords, Trophy, ChevronRight, History } from 'lucide-vue-next';
import UserAvatar from '@/components/ui/UserAvatar.vue';
import { useI18nStore } from '@/stores/i18n';
import { useAuthStore } from '@/stores/auth';
import { useNotificationStore } from '@/stores/notification';
import { formatClock } from '@/utils/duration';
import { isCustomArena } from '@/utils/pvpArenas';

const i18n = useI18nStore();
const authStore = useAuthStore();
const notificationStore = useNotificationStore();
const router = useRouter();

const loading = ref(true);
const loadFailed = ref(false);
const acting = ref(null); // id del reto que se está rechazando o cancelando
const pending = ref([]);  // challenges I need to accept
const active = ref([]);   // strictly active fights
const sent = ref([]);     // challenges I sent but are still pending
const history = ref([]);  // completed

const arenaName = (fight) => isCustomArena(fight.battlefield) ? i18n.t('pvp_custom_bg') : fight.battlefield;

const fetchMyFights = async () => {
  try {
    const res = await axios.get('/api/pvp/my-fights');
    const fights = res.data;
    pending.value = fights.filter(f => f.status === 'pending' && f.challenged_id === authStore.user?.id);
    active.value = fights.filter(f => f.status === 'active');
    sent.value = fights.filter(f => f.status === 'pending' && f.challenger_id === authStore.user?.id);
    history.value = fights.filter(f => f.status === 'completed');
    loadFailed.value = false;
  } catch (e) {
    console.error('Error fetching fights:', e);
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
};

/** Rechaza un reto recibido o cancela uno enviado. */
const closeChallenge = async (id) => {
  acting.value = id;
  try {
    await axios.post(`/api/pvp/${id}/decline`);
  } catch (e) {
    notificationStore.notify(e.response?.data?.message || i18n.t('pvp_action_failed'), 'error');
  } finally {
    await fetchMyFights();
    acting.value = null;
  }
};

const goToBattle = (id) => router.push({ name: 'pvp', params: { id } });

onMounted(fetchMyFights);
</script>
