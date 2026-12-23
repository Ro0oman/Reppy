<template>
  <div class="max-w-5xl mx-auto w-full px-4 pb-24 space-y-2 relative">
    <div class="space-y-4 relative z-10">
      <!-- Community header: the daily "lobby" — see who trained, then go log -->
      <div class="flex flex-col gap-2 sm:gap-3 pt-1 sm:pt-2 relative">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <span class="os-label hidden sm:block">{{ i18n.t('community_label') }}</span>
              <h1 class="os-display sm:mt-1 text-2xl sm:text-4xl">{{ i18n.t('community') }}</h1>
              <p class="hidden sm:block text-sm text-muted mt-1.5">{{ i18n.t('community_subtitle') }}</p>
            </div>
            <router-link
              v-if="authStore.isAuthenticated"
              :to="{ name: 'dashboard', params: { lang: i18n.locale }, query: { log: 1 } }"
              class="shrink-0 inline-flex items-center gap-2 rounded-xl bg-primary-500 hover:bg-primary-600 text-white px-4 py-2.5 text-xs font-bold tracking-tight transition-all active:scale-95 shadow-lg shadow-primary-500/20"
            >
              <Plus class="w-4 h-4" />
              <span class="hidden xs:inline">{{ i18n.t('community_log') }}</span>
            </router-link>
          </div>
          <LivePresence />
          <div
            v-if="authStore.isAuthenticated && streakStatus"
            class="flex-col gap-2 rounded-2xl border p-2 sm:p-3 sm:flex-row sm:items-center sm:justify-between"
            :class="[streakStatus.isAtRisk ? 'flex' : 'hidden sm:flex', streakStatus.showRisk ? 'border-amber-500/30 bg-amber-500/10' : 'border-primary-500/20 bg-primary-500/10']"
          >
            <div class="flex items-center gap-3 min-w-0">
              <Flame
                class="h-4 w-4 shrink-0"
                :class="streakStatus.showRisk ? 'text-amber-400' : 'text-primary-500'"
              />
              <div class="min-w-0">
                <p class="text-xs font-bold text-foreground">
                  {{ i18n.t('community_streak', { n: streakStatus.streak }) }}
                </p>
                <p class="text-[11px] font-medium" :class="streakStatus.showRisk ? 'text-amber-300' : 'text-muted/70'">
                  {{ socialStreakLabel }}
                </p>
              </div>
            </div>
            <router-link
              v-if="streakStatus.isAtRisk"
              :to="{ name: 'dashboard', params: { lang: i18n.locale }, query: { log: 1 } }"
              class="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-500 px-3 py-2 text-xs font-bold text-white transition hover:bg-primary-600 active:scale-95"
            >
              <Plus class="h-3.5 w-3.5" />
              {{ i18n.t('streak_save_today') }}
            </router-link>
          </div>
      </div>


      <!-- FOMO rivalry banner -->
      <transition name="fade">
        <div
          v-if="fomoMessage"
          class="items-center justify-between gap-3 rounded-2xl border px-3 py-2 sm:px-4 sm:py-3"
          :class="[fomoMessage.cta ? 'flex' : 'hidden sm:flex', fomoMessage.type === 'leading'
            ? 'border-primary-500/20 bg-primary-500/10'
            : 'border-amber-500/25 bg-amber-500/10']"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <Trophy
              class="w-4 h-4 shrink-0"
              :class="fomoMessage.type === 'leading' ? 'text-primary-500' : 'text-amber-400'"
            />
            <p class="text-sm font-semibold text-foreground truncate">{{ fomoMessage.text }}</p>
          </div>
          <router-link
            v-if="fomoMessage.cta"
            :to="{ name: 'dashboard', params: { lang: i18n.locale }, query: { log: 1 } }"
            class="shrink-0 rounded-xl bg-amber-500 hover:bg-amber-400 text-white px-3 py-1.5 text-xs font-bold transition-all active:scale-95"
          >
            {{ fomoMessage.cta }}
          </router-link>
        </div>
      </transition>

      <!-- Tab Navigation -->
      <div class="flex items-center gap-1 p-1 bg-foreground/[0.04] border border-border rounded-2xl w-full sm:w-fit backdrop-blur-xl relative overflow-x-auto whitespace-nowrap no-scrollbar">
        <button 
          @click="activeTab = 'feed'"
          class="flex-none px-4 sm:px-6 py-3 rounded-xl text-xs sm:text-[11px] font-black uppercase tracking-[0.15em] transition-all flex items-center justify-center gap-2.5 relative group overflow-hidden whitespace-nowrap"
          :class="activeTab === 'feed' ? 'text-primary-400' : 'text-muted hover:text-foreground hover:bg-white/5'"
        >
          <Activity class="w-3.5 h-3.5" />
          <span>{{ i18n.t('social_wall') }}</span>
          
          <!-- Tactical Highlight Bar (Neon Precision) -->
          <div v-if="activeTab === 'feed'" class="absolute bottom-0 inset-x-4 h-[2px] bg-primary-500 tab-indicator-neon transition-all duration-300"></div>
        </button>

        <div class="h-4 w-px bg-foreground/10 hidden sm:block"></div>

        <button 
          @click="activeTab = 'rankings'"
          class="flex-none px-4 sm:px-6 py-3 rounded-xl text-xs sm:text-[11px] font-black uppercase tracking-[0.15em] transition-all flex items-center justify-center gap-2.5 relative group overflow-hidden whitespace-nowrap"
          :class="activeTab === 'rankings' ? 'text-primary-400' : 'text-muted hover:text-foreground hover:bg-white/5'"
        >
          <Trophy class="w-3.5 h-3.5" />
          <span>{{ i18n.t('rankings') }}</span>
          
          <!-- Tactical Highlight Bar (Neon Precision) -->
          <div v-if="activeTab === 'rankings'" class="absolute bottom-0 inset-x-4 h-[2px] bg-primary-500 tab-indicator-neon transition-all duration-300"></div>
        </button>

        <div class="h-4 w-px bg-foreground/10 hidden sm:block"></div>

        <button
          v-if="authStore.isAuthenticated"
          @click="activeTab = 'battles'"
          class="flex-none px-4 sm:px-6 py-3 rounded-xl text-xs sm:text-[11px] font-black uppercase tracking-[0.15em] transition-all flex items-center justify-center gap-2.5 relative group overflow-hidden whitespace-nowrap"
          :class="activeTab === 'battles' ? 'text-primary-400' : 'text-muted hover:text-foreground hover:bg-white/5'"
        >
          <Swords class="w-3.5 h-3.5" />
          <span>{{ i18n.t('pvp_tab') }}</span>
          <div v-if="activeTab === 'battles'" class="absolute bottom-0 inset-x-4 h-[2px] bg-primary-500 tab-indicator-neon transition-all duration-300"></div>
        </button>

        <div class="h-4 w-px bg-foreground/10 hidden sm:block"></div>

        <button
          v-if="authStore.isAuthenticated"
          @click="activeTab = 'challenges'"
          class="flex-none px-4 sm:px-6 py-3 rounded-xl text-xs sm:text-[11px] font-black uppercase tracking-[0.15em] transition-all flex items-center justify-center gap-2.5 relative group overflow-hidden whitespace-nowrap"
          :class="activeTab === 'challenges' ? 'text-primary-400' : 'text-muted hover:text-foreground hover:bg-white/5'"
        >
          <Target class="w-3.5 h-3.5" />
          <span>{{ i18n.locale === 'es' ? 'Retos' : 'Challenges' }}</span>
          <div v-if="activeTab === 'challenges'" class="absolute bottom-0 inset-x-4 h-[2px] bg-primary-500 tab-indicator-neon transition-all duration-300"></div>
        </button>
      </div>
    </div>

    <!-- Feed Tab -->
    <div v-if="activeTab === 'feed'" class="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <SocialFeed class="min-w-0" @viewProfile="$emit('viewProfile', $event)" />
      <FeedSidebar class="no-scrollbar hidden lg:sticky lg:top-4 lg:block lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto" @viewProfile="$emit('viewProfile', $event)" />
    </div>

    <!-- Battles Tab -->
    <PvpBattlesTab v-else-if="activeTab === 'battles'" />

    <!-- Challenges Tab -->
    <AsyncChallengesTab v-else-if="activeTab === 'challenges'" />

    <!-- Rankings Tab (Combined Search + Leaderboard) -->
    <div v-else class="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <!-- Rankings Section -->
      <div class="space-y-4">
        <div class="card-stats !p-0 overflow-hidden border-border bg-surface/20 backdrop-blur-sm">
          <div class="p-4 border-b border-border bg-foreground/[0.02]">
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <BarChart3 class="w-4 h-4 text-primary-500" />
                <div>
                  <h3 class="text-sm font-black text-industrial uppercase text-foreground tracking-tight leading-none">
                    {{ activeExerciseLabel }} <span class="text-muted/80 text-[10px]">{{ i18n.t('protocol_label') }}</span>
                  </h3>
                  <p class="text-[10px] font-black text-muted uppercase tracking-[0.2em] mt-1 opacity-50">{{ i18n.t('live_sync') }}</p>
                </div>
              </div>
              <button @click="showFilter = !showFilter" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/60 bg-foreground/[0.03] hover:bg-foreground/[0.07] transition-all active:scale-95">
                <SlidersHorizontal class="w-3 h-3 text-muted" />
                <span class="text-xs font-black uppercase tracking-widest text-muted">{{ i18n.t('community_filter') }}</span>
                <ChevronDown class="w-3 h-3 text-muted transition-transform duration-200" :class="showFilter ? 'rotate-180' : ''" />
              </button>
            </div>
            <div v-if="showFilter" class="mt-3 pt-3 border-t border-border/40">
              <ExerciseSelector v-model="activeExercise" class="!bg-transparent !p-0 w-full md:w-auto scale-90 md:origin-left" />
            </div>
          </div>
          <Leaderboard 
            :exercise-type="activeExercise"
            @viewProfile="$emit('viewProfile', $event)"
            class="min-h-[300px]"
          />
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <!-- Search Users -->
        <section class="space-y-6">
          <div class="flex items-center gap-2">
            <Search class="w-4 h-4 text-primary-500" />
            <h3 class="text-xs font-black uppercase tracking-[0.4em] text-muted">{{ i18n.t('find_operatives') }}</h3>
          </div>

          <div class="relative group">
            <input v-model="searchQuery" @input="searchUsers" type="text" :placeholder="i18n.t('search_placeholder')"
              class="w-full bg-foreground/[0.04] border border-border rounded-2xl px-8 py-5 focus:outline-none focus:border-primary-500/50 focus:ring-4 focus:ring-primary-500/10 shadow-2xl transition-all placeholder:text-muted/50 font-black text-foreground uppercase tracking-[0.2em] text-[10px]" />
            <div
              class="absolute inset-0 bg-gradient-to-r from-primary-500/10 to-transparent rounded-2xl opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-700">
            </div>
          </div>

          <div class="space-y-4">
            <TransitionGroup name="list">
              <div v-for="user in searchResults" :key="user.id"
                @click="$emit('viewProfile', user.id)"
                :title="i18n.t('ui_view_profile', { name: user.name })"
                class="tap-card w-full text-left bg-foreground/[0.02] border border-border p-4 rounded-2xl flex items-center justify-between group outline-none">
                <div class="flex items-center gap-4">
                  <AvatarFrame :src="user.avatar_url" :border-css="user.border_css" :avatar-css="user.avatar_css" :size="48" />
                  <div>
                    <div class="flex items-center gap-2">
                      <p class="font-black text-foreground uppercase tracking-tight group-hover:text-primary-500 transition-colors text-sm">{{ user.name }}</p>
                      <div class="flex items-center gap-1 bg-foreground/5 px-1.5 py-0.5 rounded border border-border/30">
                        <span class="text-[6px] font-black text-primary-500/80 tracking-widest uppercase">{{ i18n.t('ui_lvl') }}</span>
                        <span class="text-[10px] font-black text-foreground italic">{{ user.current_level }}</span>
                      </div>
                    </div>
                    <p class="text-xs text-muted font-black uppercase tracking-[0.2em] mt-1.5 opacity-70">{{ user.total_reps }} {{ i18n.t('reps_collected') }}</p>
                  </div>
                </div>
                <button @click.stop="addFriend(user.id)"
                  v-if="authStore.isAuthenticated"
                  class="flex items-center gap-3 px-5 py-2.5 bg-primary-500 hover:bg-primary-600 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-primary-500/20 text-foreground-inverse">
                  <UserPlus class="w-3.5 h-3.5" />
                  {{ i18n.t('btn_add_friend') }}
                </button>
                <router-link v-else @click.stop :to="{ name: 'login', params: { lang: i18n.locale } }"
                  class="flex items-center gap-3 px-5 py-2.5 bg-foreground/5 hover:bg-foreground/10 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all text-muted">
                  <UserPlus class="w-3.5 h-3.5" />
                  {{ i18n.t('login') }}
                </router-link>
              </div>
            </TransitionGroup>

            <div v-if="searchQuery && !loadingSearch && searchResults.length === 0"
              class="p-12 text-center bg-surface/10 border border-dashed border-border rounded-2xl">
              <SearchX class="w-8 h-8 text-muted/30 mx-auto mb-2" />
              <p class="text-sm text-muted italic">{{ i18n.t('no_results') }}</p>
            </div>
          </div>
        </section>

        <!-- Friends List -->
        <section v-if="authStore.isAuthenticated" class="space-y-6">
          <div class="flex items-center gap-2">
            <Heart class="w-4 h-4 text-primary-500 fill-primary-500/20" />
            <h3 class="text-xs font-black uppercase tracking-[0.4em] text-muted">{{ i18n.t('inner_circle') }}</h3>
          </div>

          <div class="grid grid-cols-1 gap-4">
            <TransitionGroup name="list">
              <div v-for="friend in friends" :key="friend.id"
                @click="$emit('viewProfile', friend.id)"
                :title="i18n.t('ui_view_profile', { name: friend.name })"
                class="tap-card w-full text-left bg-foreground/[0.02] border border-border group p-4 rounded-2xl flex items-center justify-between outline-none">
                <div class="flex items-center gap-5">
                  <div class="relative">
                    <AvatarFrame :src="friend.avatar_url" :border-css="friend.border_css" :avatar-css="friend.avatar_css" :size="64" class="transition-transform" />
                    <div
                      class="absolute -bottom-1 -right-1 w-6 h-6 bg-primary-500 rounded-full flex items-center justify-center border-4 border-background shadow-xl">
                      <Check class="w-3 h-3 text-foreground-inverse" />
                    </div>
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 min-w-0 flex-1">
                      <p class="text-lg sm:text-xl font-black text-foreground tracking-tight group-hover:text-primary-500 transition-colors   font-industrial truncate">{{ friend.name }}</p>
                      <div class="flex items-center gap-1.5 bg-primary-500/10 px-2 py-0.5 rounded-lg border border-primary-500/30 shrink-0">
                        <span class="text-[10px] font-black text-primary-500 uppercase tracking-widest">{{ i18n.t('ui_lvl') }}</span>
                        <span class="text-[10px] font-black text-foreground italic">{{ friend.current_level }}</span>
                      </div>
                    </div>
                    <div class="flex items-center gap-3 mt-1.5">
                      <Trophy class="w-3 h-3 text-primary-500 drop-shadow-[0_0_5px_hsl(var(--primary) / 0.5)]" />
                      <p class="text-[10px] font-black uppercase text-muted tracking-[0.2em] opacity-80">{{ friend.total_reps }} {{ i18n.t('reps_scaled') }}</p>
                    </div>
                  </div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <button type="button" @click.stop="confirmRemoveFriend(friend)"
                    :aria-label="i18n.t('friend_remove')" :title="i18n.t('friend_remove')"
                    class="h-10 w-10 bg-foreground/5 hover:bg-red-500/10 rounded-2xl flex items-center justify-center text-muted hover:text-red-500 transition-all">
                    <UserMinus class="w-4 h-4" />
                  </button>
                  <div
                    class="h-10 w-10 bg-foreground/5 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
                    <ChevronRight class="w-5 h-5 text-primary-500" />
                  </div>
                </div>
              </div>
            </TransitionGroup>

            <div v-if="friends.length === 0"
              class="p-16 text-center bg-surface/10 border border-dashed border-border rounded-2xl">
              <Users2 class="w-10 h-10 text-muted/30 mx-auto mb-3" />
              <p class="text-sm font-medium text-muted">{{ i18n.t('solo_journey') }}</p>
              <p class="text-xs text-muted/80 mt-1">{{ i18n.t('solo_desc') }}</p>
            </div>
          </div>
        </section>
        <section v-else class="space-y-6">
          <div class="p-10 text-center bg-surface/10 border border-dashed border-border rounded-2xl">
            <Users2 class="w-10 h-10 text-muted/30 mx-auto mb-3" />
            <p class="text-sm font-black text-foreground uppercase tracking-tight">{{ i18n.t('nav_social') }}</p>
            <p class="text-xs text-muted/80 mt-1">{{ i18n.t('community_subtitle') }}</p>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import {
  Users, Search, SearchX, UserPlus, Heart, Check,
  Trophy, ChevronRight, UserMinus, Users2, BarChart3, Activity, Plus, Flame, ChevronDown, SlidersHorizontal
} from 'lucide-vue-next';
import { Swords, Target } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { useAuthStore } from '@/stores/auth';
import { useBossStore } from '@/stores/boss';
import { useNotificationStore } from '@/stores/notification';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import Leaderboard from '@/components/social/Leaderboard.vue';
import ExerciseSelector from '@/components/training/ExerciseSelector.vue';
import SocialFeed from '@/components/social/SocialFeed.vue';
import FeedSidebar from '@/components/social/FeedSidebar.vue';
import PvpBattlesTab from '@/components/social/PvpBattlesTab.vue';
import AsyncChallengesTab from '@/components/social/AsyncChallengesTab.vue';
import LivePresence from '@/components/ui/LivePresence.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';

const emit = defineEmits(['viewProfile', 'start']);

const i18n = useI18nStore();
const authStore = useAuthStore();
const bossStore = useBossStore();
const notificationStore = useNotificationStore();
const searchQuery = ref('');
const searchResults = ref([]);
const friends = ref([]);
const loadingSearch = ref(false);
const activeExercise = ref('all');
const { nameOf } = useExerciseUnits();
const route = useRoute();
const router = useRouter();
const VALID_TABS = ['feed', 'rankings', 'battles', 'challenges'];
// La pestaña vive en la dirección: un aviso o un enlace la abren aunque ya se esté aquí.
const activeTab = computed({
  get: () => (VALID_TABS.includes(route.query.tab) ? route.query.tab : 'feed'),
  set: (tab) => router.replace({ query: tab === 'feed' ? {} : { tab } }),
});
const showFilter = ref(false);
const streakStatus = ref(null);

const activeExerciseLabel = computed(() => (activeExercise.value === 'all' ? i18n.t('community_all') : nameOf(activeExercise.value)));

const activeBoss = computed(() => bossStore.activeBoss?.boss || null);
const bossHealthPercent = computed(() => {
  if (!activeBoss.value || !activeBoss.value.total_hp) return 0;
  return (activeBoss.value.current_hp / activeBoss.value.total_hp) * 100;
});

const fetchActiveBoss = () => bossStore.fetchActiveBoss();

// Se busca al dejar de escribir, y solo vale la respuesta a lo último que se escribió.
let searchTimer = null;
const searchUsers = () => {
  clearTimeout(searchTimer);
  loadingSearch.value = true;
  searchTimer = setTimeout(async () => {
    const typed = searchQuery.value.trim();
    const isLast = () => typed === searchQuery.value.trim();
    try {
      const results = typed ? (await axios.get('/api/social/search', { params: { q: typed } })).data : [];
      if (isLast()) searchResults.value = results;
    } catch (error) {
      console.error('Error searching users:', error);
    } finally {
      if (isLast()) loadingSearch.value = false;
    }
  }, 250);
};
onUnmounted(() => clearTimeout(searchTimer));

const addFriend = async (friendId) => {
  if (!authStore.isAuthenticated) return;
  try {
    await axios.post('/api/social/add', { friendId });
    fetchFriends();
    searchResults.value = searchResults.value.filter(u => u.id !== friendId);
    notificationStore.notify(i18n.t('friend_added'), 'success');
  } catch (error) {
    console.error('Error adding friend:', error);
    notificationStore.notify(error.response?.data?.message || i18n.t('friend_add_failed'), 'error');
  }
};

const confirmRemoveFriend = (friend) => {
  notificationStore.confirm(
    i18n.t('friend_remove'),
    i18n.t('friend_remove_confirm', { name: friend.name }),
    async () => {
      try {
        await axios.delete(`/api/social/remove/${encodeURIComponent(friend.id)}`);
        friends.value = friends.value.filter(f => f.id !== friend.id);
        notificationStore.notify(i18n.t('friend_removed'), 'success');
      } catch (error) {
        console.error('Error removing friend:', error);
        notificationStore.notify(i18n.t('friend_remove_failed'), 'error');
      }
    }
  );
};

const fetchFriends = async () => {
  if (!authStore.isAuthenticated) return;
  try {
    const response = await axios.get('/api/social/list');
    friends.value = response.data;
  } catch (error) {
    console.error('Error fetching friends:', error);
  }
};

const socialStats = ref({ activeUsers: 0, raidStatus: 'IDLE', rivalry: null });

const fetchSocialStats = async () => {
  try {
    const res = await axios.get('/api/social-feed/stats');
    socialStats.value = res.data;
  } catch (e) {
    console.error('Error fetching social stats:', e);
  }
};

// FOMO banner: show when someone is just ahead in the weekly ranking
const fomoMessage = computed(() => {
  const r = socialStats.value?.rivalry;
  if (!r || !authStore.isAuthenticated) return null;
  if (r.myRank === 1) return { type: 'leading', text: i18n.t('rival_leading'), cta: null };
  if (r.rivalName && r.repsDiff !== null && r.repsDiff <= 150) {
    return { type: 'rival', text: i18n.t('rival_ahead', { name: r.rivalName, reps: r.repsDiff }), cta: i18n.t('rival_catch') };
  }
  return null;
});

const fetchStreakStatus = async () => {
  if (!authStore.isAuthenticated) return;
  try {
    const res = await axios.get('/api/streak/status', { params: { t: Date.now() } });
    streakStatus.value = res.data;
  } catch (error) {
    console.error('Error fetching streak status:', error);
  }
};

const socialStreakLabel = computed(() => {
  const status = streakStatus.value;
  if (!status) return '';
  if (status.trainedToday) return i18n.t('streak_protected_trained');
  if (status.frozenToday) return i18n.t('streak_protected_frozen');
  if (status.isAtRisk) return i18n.t('streak_at_risk', { hours: status.hoursLeftToday });
  return i18n.t('streak_start_hint');
});

onMounted(() => {
  if (authStore.isAuthenticated) fetchFriends();
  fetchStreakStatus();
  fetchSocialStats();
  fetchActiveBoss();
});
</script>

<style scoped>
.list-enter-active,
.list-leave-active {
  transition: all 0.5s ease;
}

.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateY(10px);
}
</style>
