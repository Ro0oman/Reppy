<template>
  <SettingsSwitch :model-value="enabled" :label="i18n.t('push_switch')" :description="i18n.t(hint)"
    :disabled="busy || status === 'unsupported' || status === 'denied'" @update:model-value="change" />
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import SettingsSwitch from '@/components/settings/SettingsSwitch.vue';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import {
  getPushPreferences, getPushStatus, isSubscribedToPush, pushErrorKey, rememberPushChoice, subscribeToPush, updatePushPreferences,
} from '@/utils/pushService';

const i18n = useI18nStore();
const notificationStore = useNotificationStore();

const status = ref('prompt');
const enabled = ref(false);
const busy = ref(true);

const hint = computed(() => ({ unsupported: 'push_unsupported', denied: 'push_blocked' })[status.value] || 'push_switch_desc');

onMounted(async () => {
  status.value = getPushStatus();
  try {
    const { push_disabled: off } = await getPushPreferences();
    enabled.value = !off && status.value === 'granted' && await isSubscribedToPush();
  } catch (error) {
    console.warn('[PUSH_SWITCH] Could not read the current state:', error);
  } finally {
    busy.value = false;
  }
});

const change = async (on) => {
  busy.value = true;
  try {
    // Al darse de alta el servidor vuelve a activarlos; apagarlos vale para todos sus dispositivos.
    if (on) await subscribeToPush();
    else await updatePushPreferences(true);
    rememberPushChoice(on ? 'true' : 'never');
    enabled.value = on;
  } catch (error) {
    notificationStore.notify(i18n.t(on ? pushErrorKey(error) : 'ERR_SERVER'), 'error', 9000);
  } finally {
    status.value = getPushStatus();
    busy.value = false;
  }
};
</script>
