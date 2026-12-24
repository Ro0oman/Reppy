<template>
  <div class="os-page" :class="{ 'os-page--wide': activeTab === 'feed' && auth.isAuthenticated }">
    <PageHead :title="i18n.t('community')" :subtitle="i18n.t('community_subtitle')">
      <button type="button" class="os-iconbtn os-iconbtn--filled" :aria-label="peopleLabel" :title="peopleLabel" @click="showPeople = true"><UserSearch class="h-5 w-5" /></button>
      <router-link v-if="auth.isAuthenticated" :to="logRoute" class="os-command os-command--sm"><Plus class="h-4 w-4" />{{ i18n.t('community_log') }}</router-link>
    </PageHead>
    <LivePresence />

    <OsTabs v-if="auth.isAuthenticated" v-model="activeTab" :tabs="tabs" :label="i18n.t('community')" />
    <OsTabs v-else v-model="activeTab" :tabs="tabs.slice(0, 2)" :label="i18n.t('community')" />

    <component :is="notice.action ? 'router-link' : 'div'" v-if="notice" v-bind="notice.action ? { to: logRoute } : {}" class="os-card flex items-center gap-3 px-4 py-3" :class="{ 'os-card--warn': notice.warn }">
      <component :is="notice.icon" class="h-5 w-5 shrink-0" :class="notice.warn ? 'text-[var(--os-orange)]' : 'text-muted'" />
      <span class="min-w-0 flex-1 text-sm text-foreground">{{ notice.text }}</span>
      <span v-if="notice.action" class="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-foreground">{{ notice.action }}<ChevronRight class="h-4 w-4" /></span>
    </component>

    <div v-if="activeTab === 'feed'" class="grid items-start gap-5" :class="{ 'lg:grid-cols-[minmax(0,1fr)_300px]': auth.isAuthenticated }">
      <SocialFeed class="min-w-0" @view-profile="emit('viewProfile', $event)" @find-people="showPeople = true" />
      <FeedSidebar v-if="auth.isAuthenticated" class="hidden lg:sticky lg:top-4 lg:block lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto" @view-profile="emit('viewProfile', $event)" />
    </div>
    <Leaderboard v-else-if="activeTab === 'rankings'" @view-profile="emit('viewProfile', $event)" />
    <PvpBattlesTab v-else-if="activeTab === 'battles'" />
    <AsyncChallengesTab v-else />

    <FriendsSheet v-if="showPeople" @close="showPeople = false" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import { ChevronRight, Flame, Plus, Trophy, UserSearch } from 'lucide-vue-next';
import OsTabs from '@/components/os/OsTabs.vue';
import PageHead from '@/components/os/PageHead.vue';
import AsyncChallengesTab from '@/components/social/AsyncChallengesTab.vue';
import FeedSidebar from '@/components/social/FeedSidebar.vue';
import FriendsSheet from '@/components/social/FriendsSheet.vue';
import Leaderboard from '@/components/social/Leaderboard.vue';
import PvpBattlesTab from '@/components/social/PvpBattlesTab.vue';
import SocialFeed from '@/components/social/SocialFeed.vue';
import LivePresence from '@/components/ui/LivePresence.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';

const emit = defineEmits(['viewProfile', 'start']);
const auth = useAuthStore();
const i18n = useI18nStore();
const route = useRoute();
const router = useRouter();

const tabs = computed(() => [
  { id: 'feed', label: i18n.t('social_wall') },
  { id: 'rankings', label: i18n.t('rankings') },
  { id: 'battles', label: i18n.t('pvp_tab') },
  { id: 'challenges', label: i18n.t('ch24_tab') },
]);
// La pestaña vive en la dirección: un aviso o un enlace la abren aunque ya se esté aquí. Duelos y
// retos son de cada persona: sin sesión no hay nada que enseñar.
const activeTab = computed({
  get: () => (tabs.value.slice(0, auth.isAuthenticated ? 4 : 2).find((tab) => tab.id === route.query.tab)?.id || 'feed'),
  set: (tab) => router.replace({ query: tab === 'feed' ? {} : { tab } }),
});
const showPeople = ref(false);
const peopleLabel = computed(() => i18n.t(auth.isAuthenticated ? 'people_title' : 'people_find'));
const logRoute = computed(() => ({ name: 'dashboard', params: { lang: i18n.locale }, query: { log: 1 } }));

// ── Lo que pide entrenar hoy ─────────────────────────────────
const streak = ref(null);
const rivalry = ref(null);
const CLOSE_RIVAL = 150; // repeticiones que aún se pueden recortar esta semana

// Una sola línea: la racha a punto de perderse, un rival a tiro, la racha por salvar o ir en cabeza.
const notice = computed(() => {
  if (activeTab.value !== 'feed' && activeTab.value !== 'rankings') return null;
  const { isAtRisk, showRisk, hoursLeftToday: hours, streak: days } = streak.value || {};
  const { myRank, rivalName, repsDiff } = rivalry.value || {};
  const saveStreak = { icon: Flame, text: i18n.t('community_risk', { days: i18n.tn('community_days', days), time: i18n.tn('community_hours', hours) }), action: i18n.t('community_train') };
  if (isAtRisk && showRisk) return { ...saveStreak, warn: true };
  if (rivalName && repsDiff !== null && repsDiff <= CLOSE_RIVAL && myRank !== 1) return { icon: Trophy, text: i18n.tn('rival_ahead', repsDiff, { name: rivalName }), action: i18n.t('community_train') };
  if (isAtRisk) return saveStreak;
  return myRank === 1 ? { icon: Trophy, text: i18n.t('rival_leading') } : null;
});

onMounted(async () => {
  if (!auth.isAuthenticated) return;
  const [status, stats] = await Promise.allSettled([axios.get('/api/streak/status', { params: { t: Date.now() } }), axios.get('/api/social-feed/stats')]);
  if (status.status === 'fulfilled') streak.value = status.value.data;
  if (stats.status === 'fulfilled') rivalry.value = stats.value.data.rivalry;
});
</script>
