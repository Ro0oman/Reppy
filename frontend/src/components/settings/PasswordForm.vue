<template>
  <button v-if="!open" type="button" class="flex w-full items-center justify-between rounded-2xl border border-border bg-surface/40 p-4 text-left transition-colors hover:bg-surface/60" @click="open = true">
    <span class="flex items-center gap-4 text-sm font-semibold text-foreground"><KeyRound class="h-4 w-4 text-muted" /> {{ i18n.t('set_password') }}</span>
    <ChevronRight class="h-4 w-4 text-muted" />
  </button>

  <form v-else class="space-y-4 rounded-2xl border border-border bg-surface/40 p-5" @submit.prevent="change">
    <p class="text-sm font-semibold text-foreground">{{ i18n.t('set_password') }}</p>
    <label v-for="field in FIELDS" :key="field.key" class="block space-y-2">
      <span class="block px-1 text-sm font-semibold text-muted">{{ i18n.t(field.label) }}</span>
      <input v-model="form[field.key]" type="password" required :minlength="field.min" maxlength="200" :autocomplete="field.autocomplete" class="input-tactical h-12 w-full" />
    </label>
    <p class="px-1 text-xs text-muted">{{ i18n.t('set_password_hint') }}</p>
    <div class="flex gap-3">
      <button type="button" class="flex-1 rounded-xl border border-border px-4 py-3 text-xs font-bold text-muted transition-colors hover:text-foreground" @click="close">{{ i18n.t('btn_cancel') }}</button>
      <button type="submit" :disabled="saving" class="btn-reppy flex-1 !py-3 !text-xs disabled:opacity-50">{{ i18n.t(saving ? 'profile_loading' : 'set_password_change') }}</button>
    </div>
  </form>
</template>

<script setup>
import { ref } from 'vue';
import { ChevronRight, KeyRound } from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

const authStore = useAuthStore();
const i18n = useI18nStore();
const notificationStore = useNotificationStore();

const FIELDS = [
  { key: 'current', label: 'set_password_current', autocomplete: 'current-password' },
  { key: 'next', label: 'set_password_new', autocomplete: 'new-password', min: 8 },
];

const open = ref(false);
const saving = ref(false);
const form = ref({ current: '', next: '' });

const close = () => {
  open.value = false;
  form.value = { current: '', next: '' };
};

const change = async () => {
  saving.value = true;
  try {
    await authStore.changePassword(form.value.current, form.value.next);
    notificationStore.notify(i18n.t('set_password_changed'), 'success');
    close();
  } catch (error) {
    notificationStore.notify(i18n.t(error.response?.data?.code || 'ERR_SERVER'), 'error');
  } finally {
    saving.value = false;
  }
};
</script>
