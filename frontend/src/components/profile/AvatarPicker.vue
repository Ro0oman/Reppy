<template>
  <OsSheet :title="i18n.t('ui_select_class')" size="lg" :dismissible="!saving" @close="emit('close')">
    <button type="button" class="os-command os-command--secondary w-full" :disabled="saving" @click="input.click()"><Camera class="h-4 w-4" />{{ i18n.t('ui_upload_custom') }}</button>
    <input ref="input" type="file" accept="image/*" hidden @change="upload" />
    <ul class="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
      <li v-for="avatar in AVATARS" :key="avatar.url">
        <button type="button" class="block w-full text-center" :aria-pressed="current === avatar.url" :disabled="saving" @click="save({ avatar_url: avatar.url })">
          <img :src="avatar.url" alt="" width="160" height="160" loading="lazy" class="aspect-square w-full rounded-lg object-cover" :class="current === avatar.url ? 'ring-2 ring-[var(--os-blue)] ring-offset-2 ring-offset-[var(--os-panel)]' : ''" />
          <span class="mt-1 block truncate text-sm" :class="current === avatar.url ? 'text-foreground' : 'text-muted'">{{ avatar.name }}</span>
        </button>
      </li>
    </ul>
  </OsSheet>
</template>

<script setup>
import { ref } from 'vue';
import axios from 'axios';
import { Camera } from 'lucide-vue-next';
import OsSheet from '@/components/os/OsSheet.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { shrinkImage } from '@/utils/shrinkImage';

// Foto de perfil: una subida o uno de los personajes.
defineProps({ current: { type: String, default: '' } });
const emit = defineEmits(['close', 'changed']);
const auth = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const input = ref(null);
const saving = ref(false);

const AVATARS = Object.entries({
  1: 'Artorias', 2: 'Solaire', 3: 'Scorpion', 4: 'Subzero', 5: 'Steve', 7: 'Kratos', 8: 'Atreus', 9: 'Melina', 10: 'Malenia', 11: 'Hunter',
  14: 'Geralt', 16: 'Chief', 17: 'Doom', 27: 'Arthur', 28: 'Ellie', 29: 'Mario', 31: 'Warrior', 32: 'Mage', 33: 'Rogue', 34: 'Paladin',
  35: 'Ranger', 36: 'Necro', 37: 'Barbarian', 38: 'Monk', 39: 'Druid', 40: 'Valkyrie',
}).map(([n, name]) => ({ url: `/img/avatars/avatar_${n}.webp`, name }));

const save = async (body) => {
  saving.value = true;
  try {
    const { data } = await axios.post('/api/users/avatar', body);
    auth.user.avatar_url = data.user?.avatar_url || body.avatar_url;
    notifications.notify(i18n.t('profile_updated'), 'success');
    emit('changed', auth.user.avatar_url);
    emit('close');
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('profile_avatar_failed'), 'error');
  } finally {
    saving.value = false;
  }
};

const upload = async (event) => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  try {
    await save({ avatar_url: await shrinkImage(file, 512), is_custom: true });
  } catch {
    notifications.notify(i18n.t('profile_avatar_failed'), 'error');
  }
};
</script>
