<template>
  <div class="os-page os-page--wide">
    <EmptyState v-if="problem" :icon="problem === 'missing' ? UserX : CloudOff" :title="i18n.t(problem === 'missing' ? 'profile_not_found' : 'profile_load_failed')" :text="problem === 'missing' ? i18n.t('profile_not_found_desc') : ''">
      <button v-if="problem === 'failed'" type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
    </EmptyState>
    <div v-else-if="!user" class="space-y-4" :aria-label="i18n.t('x_loading')">
      <div class="h-96 animate-pulse rounded-xl bg-[var(--os-panel)]"></div>
      <div class="h-64 animate-pulse rounded-xl bg-[var(--os-panel)]"></div>
    </div>

    <template v-else>
      <ProfileHeader :user="user" :social="social" :is-own="isOwn"
        @edit="sheet = 'settings'" @logout="auth.logout()" @zoom="user.avatar_url && (sheet = 'photo')"
        @change-avatar="sheet = 'avatar'" @banner="user.banner_url = $event" @level="sheet = 'attributes'" @customize="sheet = 'customize'" />

      <div v-if="!isOwn && auth.isAuthenticated" class="flex flex-wrap gap-2">
        <button type="button" class="os-command flex-1" @click="sheet = 'duel'"><Swords class="h-4 w-4" />{{ i18n.t('pvp_challenge_btn') }}</button>
        <p v-if="social.is_friend" class="flex flex-1 items-center justify-center gap-2 text-sm text-muted"><UserCheck class="h-4 w-4" />{{ i18n.t('friend_already') }}</p>
        <button v-else type="button" class="os-command os-command--secondary flex-1" :disabled="adding" @click="addFriend"><UserPlus class="h-4 w-4" />{{ i18n.t('btn_add_friend') }}</button>
      </div>
      <PrestigeProgress v-if="isOwn" />

      <nav class="flex gap-2.5">
        <component :is="link.to ? 'router-link' : 'button'" v-for="link in shortcuts" :key="link.label" v-bind="link.to ? { to: link.to } : { type: 'button' }"
          class="os-card flex min-h-[56px] flex-1 items-center justify-center gap-2 px-3 py-3 font-medium text-foreground transition-colors hover:border-[var(--os-line-strong)] max-sm:flex-col" @click="link.sheet && (sheet = link.sheet)">
          <component :is="link.icon" class="h-5 w-5 shrink-0 text-muted" />{{ i18n.t(link.label) }}
        </component>
      </nav>

      <ProfileStats :heatmap="heatmap" />
      <InviteCard v-if="isOwn" />
      <ProfilePosts :key="user.id" :user-id="user.id" @view-profile="emit('viewProfile', $event)" />

      <RpgModal v-if="sheet === 'attributes'" :user="user" :stats="stats" :own="isOwn" @close="close" />
      <ExerciseTotals v-if="sheet === 'exercises'" :heatmap="heatmap" :breakdown="stats.breakdown" :titles="titles" @close="close" />
      <ActivityHistory v-if="sheet === 'history'" @changed="changed = true" @close="close" />
      <CustomizeModal v-if="sheet === 'customize'" @close="close" @changed="load" />
      <AvatarPicker v-if="sheet === 'avatar'" :current="user.avatar_url" @close="close" @changed="user.avatar_url = $event" />
      <SettingsModal v-if="sheet === 'settings'" :initial-data="settings" @close="close" @updated="user = { ...user, ...$event }" @imported="load" />
      <PvpConfigModal v-if="sheet === 'duel'" :target="user" @close="close" />
      <UserCompareModal v-if="sheet === 'compare'" :target="user" @close="close" />
      <OsSheet v-if="sheet === 'photo'" :title="user.name" @close="close"><img :src="user.avatar_url" :alt="user.name" class="mx-auto w-full rounded-xl object-contain" /></OsSheet>
    </template>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import axios from 'axios';
import { CloudOff, Dumbbell, History, Scale, Swords, Trophy, UserCheck, UserPlus, UserX } from 'lucide-vue-next';
import PvpConfigModal from '@/components/modals/PvpConfigModal.vue';
import SettingsModal from '@/components/modals/SettingsModal.vue';
import UserCompareModal from '@/components/modals/UserCompareModal.vue';
import EmptyState from '@/components/os/EmptyState.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import AvatarPicker from '@/components/profile/AvatarPicker.vue';
import CustomizeModal from '@/components/profile/CustomizeModal.vue';
import ExerciseTotals from '@/components/profile/ExerciseTotals.vue';
import InviteCard from '@/components/profile/InviteCard.vue';
import ProfileHeader from '@/components/profile/ProfileHeader.vue';
import ProfilePosts from '@/components/profile/ProfilePosts.vue';
import ProfileStats from '@/components/profile/ProfileStats.vue';
import RpgModal from '@/components/profile/RpgModal.vue';
import ActivityHistory from '@/components/training/ActivityHistory.vue';
import PrestigeProgress from '@/components/ui/PrestigeProgress.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useRouter } from 'vue-router';

// Perfil propio (sin `userId`) o de otra persona. Los detalles se abren en hojas para que lo
// último, sus entrenos, quede cerca.
const props = defineProps({ userId: { type: String, default: null } });
const emit = defineEmits(['viewProfile']);
const auth = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const router = useRouter();

const user = ref(null);
const stats = ref({});
const heatmap = ref([]);
const titles = ref({}); // slug → nombre de los ejercicios de este perfil
const social = ref({});
const problem = ref(''); // missing | failed
const sheet = ref('');
const adding = ref(false);
const changed = ref(false); // se ha corregido el historial: hay que volver a pedir los totales
const isOwn = computed(() => !!auth.user?.id && (!props.userId || props.userId === auth.user.id));

const shortcuts = computed(() => [
  isOwn.value && { label: 'ach_title', icon: Trophy, to: { name: 'achievements', params: { lang: i18n.locale } } },
  { label: 'x_exercises', icon: Dumbbell, sheet: 'exercises' },
  isOwn.value && { label: 'hist_title', icon: History, sheet: 'history' },
  !isOwn.value && auth.isAuthenticated && { label: 'ui_compare', icon: Scale, sheet: 'compare' },
].filter(Boolean));

/** Lo que se edita en Ajustes. */
const settings = computed(() => {
  const { name, daily_goal, bio, profile_link, is_private } = user.value;
  return { name, daily_goal, bio: bio || '', profile_link: profile_link || '', is_private: is_private === true };
});

const load = async () => {
  const id = props.userId || auth.user?.id;
  if (!id) return router.push({ name: 'login', params: { lang: i18n.locale } });
  try {
    const { data } = await axios.get(`/api/profile/${id}`, { params: { type: 'all' } });
    if (id !== (props.userId || auth.user?.id)) return; // ya se está viendo a otra persona
    user.value = data.user;
    stats.value = data.stats;
    titles.value = data.titles || {};
    heatmap.value = data.heatmap.map((row) => ({ ...row, title_key: titles.value[row.exercise_type] }));
    social.value = data.social || {};
    problem.value = '';
    if (isOwn.value) auth.fetchProfile().catch(() => {});
  } catch (error) {
    if (error.response?.status === 404) problem.value = 'missing';
    else if (!user.value) problem.value = 'failed';
    else notifications.notify(i18n.t('profile_load_failed'), 'error');
  }
};
watch(() => props.userId, () => { user.value = null; sheet.value = ''; load(); }, { immediate: true });

const close = () => {
  sheet.value = '';
  if (changed.value) load();
  changed.value = false;
};

const addFriend = async () => {
  adding.value = true;
  try {
    await axios.post('/api/social/add', { friendId: user.value.id });
    social.value.is_friend = true;
    notifications.notify(i18n.t('friend_added'), 'success');
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('friend_add_failed'), 'error');
  } finally {
    adding.value = false;
  }
};
</script>
