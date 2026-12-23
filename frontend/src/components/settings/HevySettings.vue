<template>
  <!-- Connected state -->
  <div v-if="connected" class="bg-surface/40 border border-border rounded-2xl p-5 space-y-4">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-3">
        <div class="p-2 bg-emerald-500/10 rounded-xl"><Link2 class="w-4 h-4 text-emerald-400" /></div>
        <div>
          <p class="text-sm font-semibold text-foreground">{{ i18n.t('hevy_connected') }}</p>
          <p class="text-xs text-muted mt-0.5">
            {{ volumeKg ? i18n.t('hevy_volume', { kg: volumeKg.toLocaleString() }) : i18n.t('x_hevy_novolume') }}
            <span v-if="lastSync"> · {{ i18n.t('hevy_last_sync', { date: new Date(lastSync).toLocaleDateString() }) }}</span>
          </p>
        </div>
      </div>
      <div class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
    </div>
    <div class="flex gap-3">
      <button type="button" @click="sync" :disabled="busy" class="flex-1 px-4 py-3 bg-primary-500/10 hover:bg-primary-500/20 border border-primary-500/20 rounded-xl text-xs font-bold text-primary-400 transition-all disabled:opacity-50">
        {{ busy ? '...' : i18n.t('x_hevy_sync') }}
      </button>
      <button type="button" @click="disconnect" :disabled="busy" class="flex-1 px-4 py-3 bg-red-500/5 hover:bg-red-500/10 border border-red-500/20 rounded-xl text-xs font-bold text-red-500 transition-all disabled:opacity-50">
        {{ i18n.t('hevy_disconnect') }}
      </button>
    </div>
  </div>

  <!-- Disconnected state -->
  <form v-else class="space-y-3" @submit.prevent="connect">
    <p class="text-xs text-muted leading-relaxed">{{ i18n.t('hevy_intro') }}</p>
    <label class="block space-y-2">
      <span class="block px-1 text-sm font-semibold text-muted">{{ i18n.t('hevy_api_key') }}</span>
      <input v-model.trim="apiKey" type="password" autocomplete="off" class="input-tactical w-full h-12 font-mono text-sm" placeholder="xxxxxxxx-xxxx-xxxx-…" />
    </label>
    <button type="submit" :disabled="busy || !apiKey" class="btn-reppy w-full !py-4 !text-xs disabled:opacity-50">
      {{ i18n.t(busy ? 'profile_loading' : 'hevy_connect') }}
    </button>
    <p class="text-xs text-muted leading-relaxed">
      {{ i18n.t('hevy_need_pro') }}
      <a href="https://hevy.com/settings?developer" target="_blank" rel="noopener noreferrer" class="text-primary-400 hover:underline">hevy.com/settings?developer</a>.
    </p>
  </form>
</template>

<script setup>
import { onMounted, ref } from 'vue';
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
