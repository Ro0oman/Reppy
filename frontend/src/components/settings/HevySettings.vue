<template>
  <div v-if="connected">
    <p class="flex items-center gap-2 font-medium text-foreground"><Link2 class="h-5 w-5 text-[var(--os-success)]" />{{ i18n.t('hevy_connected') }}</p>
    <p class="mt-1 text-sm text-muted">{{ [volumeKg ? i18n.t('hevy_volume', { kg: i18n.n(volumeKg, 0) }) : i18n.t('x_hevy_novolume'), lastSync && i18n.t('hevy_last_sync', { date: syncedOn })].filter(Boolean).join(' · ') }}</p>
    <div class="mt-3 flex gap-2">
      <button type="button" class="os-command os-command--secondary flex-1" :disabled="busy" @click="sync">{{ i18n.t('x_hevy_sync') }}</button>
      <button type="button" class="os-command os-command--secondary flex-1" :disabled="busy" @click="disconnect">{{ i18n.t('hevy_disconnect') }}</button>
    </div>
  </div>

  <form v-else class="space-y-3" @submit.prevent="connect">
    <p class="text-sm text-muted">{{ i18n.t('hevy_intro') }}</p>
    <label class="block">
      <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('hevy_api_key') }}</span>
      <input v-model.trim="apiKey" type="password" autocomplete="off" class="os-field" placeholder="xxxxxxxx-xxxx-xxxx-…" />
    </label>
    <button type="submit" :disabled="busy || !apiKey" class="os-command os-command--secondary w-full">{{ i18n.t(busy ? 'profile_loading' : 'hevy_connect') }}</button>
    <p class="text-sm text-muted">
      {{ i18n.t('hevy_need_pro') }}
      <a href="https://hevy.com/settings?developer" target="_blank" rel="noopener noreferrer" class="text-[var(--os-blue)] underline">hevy.com/settings</a>.
    </p>
  </form>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import { Link2 } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

const emit = defineEmits(['imported']);

const i18n = useI18nStore();
const notificationStore = useNotificationStore();

const connected = ref(false);
const lastSync = ref(null);
const volumeKg = ref(0);
const apiKey = ref('');
const busy = ref(false);
const syncedOn = computed(() => new Date(lastSync.value).toLocaleDateString(i18n.locale === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short' }));

const loadStatus = async () => {
  try {
    const { data } = await axios.get('/api/hevy/status');
    connected.value = Boolean(data.connected);
    lastSync.value = data.lastSync;
    volumeKg.value = Number(data.volumeKg || 0);
  } catch { /* es una integración opcional */ }
};
onMounted(loadStatus);

const run = async (action) => {
  busy.value = true;
  try {
    await action();
    await loadStatus();
  } catch (error) {
    notificationStore.notify(error.response?.data?.message || i18n.t('ERR_SERVER'), 'error');
  } finally {
    busy.value = false;
  }
};

const connect = () => run(async () => {
  const { data } = await axios.post('/api/hevy/connect', { apiKey: apiKey.value });
  apiKey.value = '';
  const n = data.sync?.importedCount || 0;
  notificationStore.notify(n > 0 ? i18n.t('hevy_connected_imported', { n }) : i18n.t('hevy_connected'), 'success');
  if (n > 0) emit('imported');
});

const sync = () => run(async () => {
  const { data } = await axios.post('/api/hevy/sync-today');
  if (data.importedCount > 0) {
    notificationStore.notify(i18n.t('hevy_imported', { n: data.importedCount, reps: data.totalReps }), 'success');
    emit('imported');
  } else {
    notificationStore.notify(i18n.t(data.found > 0 ? 'x_hevy_already' : 'x_hevy_none'), 'info');
  }
});

const disconnect = () => run(async () => {
  await axios.post('/api/hevy/disconnect');
  notificationStore.notify(i18n.t('hevy_disconnected'), 'success');
});
</script>
