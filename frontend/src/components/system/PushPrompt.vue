<template>
  <OsSheet :open="isVisible" size="sm" :title="i18n.t('notif_push_title')" @close="handleDecline">
    <p class="text-base text-muted">{{ i18n.t('notif_push_desc') }}</p>
    <ul class="mt-4 space-y-3 text-sm text-foreground">
      <li v-for="reason in REASONS" :key="reason.key" class="flex items-center gap-3">
        <component :is="reason.icon" class="h-5 w-5 shrink-0 text-primary-500" /> {{ i18n.t(reason.key) }}
      </li>
    </ul>
    <div class="mt-6 grid gap-2">
      <button type="button" class="os-command" @click="handleSubscribe">{{ i18n.t('notif_push_allow') }}</button>
      <button type="button" class="os-command os-command--secondary" @click="handleDecline">{{ i18n.t('notif_push_later') }}</button>
      <button type="button" class="min-h-[44px] text-sm font-medium text-muted hover:text-foreground" @click="handleNever">{{ i18n.t('notif_push_never') }}</button>
    </div>
  </OsSheet>
</template>

<script setup>
import { logInfo } from '@/utils/logger';
import { ref, onMounted, onUnmounted } from 'vue';
import { Flame, MessageSquare, Swords } from 'lucide-vue-next';
import OsSheet from '@/components/os/OsSheet.vue';
import { useI18nStore } from '@/stores/i18n';
import { useAuthStore } from '@/stores/auth';
import { useNotificationStore } from '@/stores/notification';
import {
  getPushPreferences, getPushStatus, NOTIF_VERSION, pushErrorKey, rememberPushChoice, subscribeToPush, updatePushPreferences,
} from '@/utils/pushService';
import { isPushPromptEligible } from '@/utils/pushEligibility.js';

const REASONS = [
  { key: 'notif_push_reason_streak', icon: Flame },
  { key: 'notif_push_reason_social', icon: MessageSquare },
  { key: 'notif_push_reason_duels', icon: Swords },
];

const authStore = useAuthStore();
const notificationStore = useNotificationStore();

const i18n = useI18nStore();
const isVisible = ref(false);

const checkPermission = () => {
  if (!isPushPromptEligible()) return;
  const status = getPushStatus();

  // Show if user has never been asked (prompt)
  // or if they are supported but haven't subscribed yet
  if (status === 'prompt') {
    // Small delay to let the app load
    setTimeout(() => {
      isVisible.value = true;
    }, 2000);
  } else if (status === 'granted') {
    // If already granted, ensure we are subscribed in the backend
    // but only if we haven't successfully synced in this session
    if (!sessionStorage.getItem('reppy_push_synced')) {
      subscribeSilently();
    }
  }
};

const subscribe = async () => {
  await subscribeToPush();
  rememberPushChoice('true');
};

/** Con el permiso ya dado solo se renueva el alta: si falla, no se molesta a nadie. */
const subscribeSilently = () => subscribe().catch(() => {});

const handleSubscribe = async () => {
  try {
    await subscribe();
  } catch (error) {
    notificationStore.notify(i18n.t(pushErrorKey(error)), 'error', 9000);
  } finally {
    isVisible.value = false;
  }
};

const handleDecline = () => {
  isVisible.value = false;
  rememberPushChoice(Date.now());
};

const handleNever = () => {
  isVisible.value = false;
  rememberPushChoice('never');
  updatePushPreferences(true).catch((error) => {
    console.error('Failed to persist push preference:', error);
  });
};

const evaluatePrompt = async () => {
  if (!authStore.isAuthenticated) return;

  try {
    const pref = await getPushPreferences();
    if (pref?.push_disabled) {
      localStorage.setItem('reppy_push_asked', 'never');
      localStorage.setItem('reppy_notif_version', NOTIF_VERSION);
      isVisible.value = false;
      return;
    }
  } catch (error) {
    console.warn('[PUSH_PROMPT] Could not fetch push preferences, using local fallback.', error);
  }

  const status = getPushStatus();
  const lastAsked = localStorage.getItem('reppy_push_asked');
  const lastVersion = localStorage.getItem('reppy_notif_version');
  
  // Force Reset Logic: If version mismatch, clear flags to allow re-prompt or silent re-sync
  if (lastVersion !== NOTIF_VERSION) {
    logInfo('[PUSH_PROMPT] Version mismatch. Resetting notification flags.');
    localStorage.removeItem('reppy_push_asked');
    sessionStorage.removeItem('reppy_push_synced');
    // If we already have permission, we'll re-sync silently via checkPermission -> handleSubscribe
  }

  // If already granted, we always try to sync with backend (silent)
  if (status === 'granted') {
    checkPermission();
    return;
  }

  // If not granted, check if we should show the modal
  const askedDate = parseInt(lastAsked);
  const shouldAsk = lastAsked !== 'never' && (!lastAsked || (!isNaN(askedDate) && Date.now() - askedDate > 3 * 24 * 60 * 60 * 1000));
  
  if (shouldAsk) {
    checkPermission();
  }
};

onMounted(async () => {
  await evaluatePrompt();
  window.addEventListener('reppy-push-eligible', evaluatePrompt);
});

onUnmounted(() => {
  window.removeEventListener('reppy-push-eligible', evaluatePrompt);
});
</script>
