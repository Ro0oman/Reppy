<template>
  <section class="panel overflow-hidden">
    <!-- Con fotos publicadas, la cabecera es su carrusel; sin ellas, la portada. -->
    <PhotoStrip v-if="photos.length" :photos="photos" />
    <div v-else class="banner relative h-36 sm:h-52" :style="user.banner_url ? { backgroundImage: `url(${user.banner_url})` } : null">
      <div v-if="isOwn" class="absolute right-3 top-3 flex gap-2">
        <button type="button" class="banner-btn" :disabled="saving" :aria-label="i18n.t('profile_banner')" @click="input.click()">
          <Camera class="h-4 w-4" /> <span class="hidden sm:inline">{{ i18n.t('profile_banner') }}</span>
        </button>
        <button v-if="user.banner_url" type="button" class="banner-btn" :disabled="saving" :aria-label="i18n.t('profile_banner_remove')" :title="i18n.t('profile_banner_remove')" @click="save(null)">
          <Trash2 class="h-4 w-4" />
        </button>
        <input ref="input" type="file" accept="image/*" hidden @change="pick" />
      </div>
    </div>

    <div class="px-4 pb-5 sm:px-6">
      <div class="relative z-10 -mt-14 w-fit">
        <button type="button" @click="$emit('zoom')">
          <AvatarFrame :src="user.avatar_url" :border-css="user.border_css" :avatar-css="user.avatar_css" :size="112" :prestige="prestigeShown" />
        </button>
        <button v-if="isOwn" type="button" class="banner-btn absolute -bottom-1 -right-1 !px-2" aria-label="Avatar" title="Avatar" @click="$emit('change-avatar')">
          <UserIcon class="h-4 w-4" />
        </button>
      </div>

      <div class="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="break-words text-3xl font-bold leading-tight text-foreground">{{ user.name }}</h1>
          <p v-if="user.username" class="text-sm text-muted">@{{ user.username }}</p>
          <PrestigeBadge v-if="prestigeShown > 0" :level="prestigeShown" class="mt-1" />
          <button type="button" class="soft-btn mt-2" aria-haspopup="dialog" @click="$emit('level')">
            <span style="color: var(--os-gold)">{{ user.title_name || i18n.t('title_dynamic_' + user.title_dynamic) }} · {{ i18n.t('comp_level_short') }} {{ user.current_level || 1 }}</span>
            <span class="font-normal text-muted">{{ i18n.t('profile_rpg_open') }}</span>
            <ChevronRight class="h-4 w-4 text-muted" />
          </button>
        </div>
        <div v-if="isOwn" class="flex flex-wrap gap-2">
          <button type="button" class="soft-btn" @click="$emit('customize')"><Palette class="h-4 w-4" /> {{ i18n.t('custom_open') }}</button>
          <button type="button" class="soft-btn" @click="$emit('edit')"><Pencil class="h-4 w-4" /> {{ i18n.t('profile_edit') }}</button>
          <button type="button" class="soft-btn !px-3" :aria-label="i18n.t('sign_out')" :title="i18n.t('sign_out')" @click="$emit('logout')"><LogOut class="h-4 w-4" /></button>
        </div>
      </div>

      <dl class="mt-4 flex gap-8">
        <div v-for="item in counters" :key="item.label">
          <dt class="text-xs text-muted">{{ item.label }}</dt>
          <dd class="text-lg font-semibold tabular-nums text-foreground">{{ item.value }}</dd>
        </div>
      </dl>

      <p v-if="user.bio" class="mt-4 whitespace-pre-line break-words text-sm text-foreground">{{ user.bio }}</p>
      <a v-if="safeLink" :href="safeLink" target="_blank" rel="noopener noreferrer nofollow ugc" class="mt-1 block truncate text-sm text-primary-500 hover:underline">{{ safeLink }}</a>

      <button type="button" class="mt-4 flex min-h-[32px] w-full items-center gap-3" :aria-label="i18n.t('profile_rpg_title')" @click="$emit('level')">
        <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10">
          <div class="h-full bg-primary-500" :style="{ width: xpPct + '%' }"></div>
        </div>
        <span class="shrink-0 text-xs tabular-nums text-muted">{{ user.xp_into_level || 0 }} / {{ user.xp_for_next_level || 1000 }} XP</span>
      </button>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import PhotoStrip from '@/components/profile/PhotoStrip.vue';
import axios from 'axios';
import { Camera, ChevronRight, LogOut, Palette, Pencil, Trash2, User as UserIcon } from 'lucide-vue-next';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import PrestigeBadge from '@/components/ui/PrestigeBadge.vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

const props = defineProps({
  user: { type: Object, required: true },
  social: { type: Object, required: true },
  isOwn: { type: Boolean, default: false },
});
const emit = defineEmits(['edit', 'logout', 'zoom', 'change-avatar', 'banner', 'level', 'customize']);

const i18n = useI18nStore();
const route = useRoute();
const authStore = useAuthStore();

// Vista previa solo para administradores: /perfil/…?prestige=5 pinta el fuego y el número
// de esa vuelta sin tocar datos. Para el resto de usuarios manda el prestigio real.
const prestigeShown = computed(() => {
  const preview = Number(route.query?.prestige);
  if (preview > 0 && authStore.user?.is_admin) return Math.min(Math.floor(preview), 99);
  return props.user.prestige_level || 0;
});
const notifications = useNotificationStore();
const input = ref(null);
const saving = ref(false);
const photos = ref([]);

const loadPhotos = async () => {
  const id = props.user.id;
  if (!id) return;
  try {
    const res = await axios.get(`/api/photos/user/${id}`);
    if (id === props.user.id) photos.value = Array.isArray(res.data) ? res.data : [];
  } catch (error) {
    console.error('Error loading profile photos:', error);
  }
};
watch(() => props.user.id, () => { photos.value = []; loadPhotos(); });
onMounted(() => { loadPhotos(); window.addEventListener('reppy:photos-changed', loadPhotos); });
onUnmounted(() => window.removeEventListener('reppy:photos-changed', loadPhotos));

const counters = computed(() => [
  { label: i18n.t('side_workouts'), value: props.social.workouts },
  { label: i18n.t('side_followers'), value: props.social.followers },
  { label: i18n.t('side_following'), value: props.social.following },
]);
const safeLink = computed(() => /^https?:\/\//i.test(props.user.profile_link || '') ? props.user.profile_link : '');
const xpPct = computed(() => Math.min(100, ((props.user.xp_into_level || 0) / (props.user.xp_for_next_level || 1000)) * 100));

const save = async (banner) => {
  saving.value = true;
  try {
    const res = await axios.post('/api/users/banner', { banner });
    emit('banner', res.data.banner_url);
    notifications.notify(i18n.t('profile_banner_saved'), 'success');
  } catch (error) {
    notifications.notify(i18n.t('profile_banner_error'), 'error');
  } finally {
    saving.value = false;
  }
};

// Se reduce en el cliente para no subir fotos de varios MB; el servidor recorta.
const pick = async (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / bitmap.width);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width * scale;
    canvas.height = bitmap.height * scale;
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    await save(canvas.toDataURL('image/webp', 0.8));
  } catch (error) {
    notifications.notify(i18n.t('profile_banner_error'), 'error');
  }
};
</script>

<style scoped>
.panel { border-radius: var(--os-radius-card); border: 1px solid hsl(var(--border)); background: hsl(var(--surface)); }
.banner {
  background-color: var(--os-panel-raised);
  background-image: linear-gradient(120deg, hsl(var(--primary) / 0.35), transparent 65%);
  background-size: cover;
  background-position: center;
}
.banner-btn, .soft-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem;
  min-height: 40px; border-radius: var(--os-radius); padding: 0 0.9rem;
  font-size: 0.875rem; font-weight: 600;
}
.banner-btn { background: rgba(0, 0, 0, 0.65); color: #fff; }
.soft-btn { background: var(--os-panel-raised); color: hsl(var(--foreground)); }
</style>
