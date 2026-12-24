<template>
  <button v-if="!open" type="button" class="flex min-h-[56px] w-full items-center gap-3 text-left font-medium text-foreground" @click="open = true">
    <KeyRound class="h-5 w-5 text-muted" /><span class="flex-1">{{ i18n.t('set_password') }}</span><ChevronRight class="h-4 w-4 text-muted" />
  </button>

  <form v-else class="space-y-3 py-4" @submit.prevent="change">
    <p class="font-medium text-foreground">{{ i18n.t('set_password') }}</p>
    <label v-for="field in FIELDS" :key="field.key" class="block">
      <span class="mb-1.5 block text-sm text-muted">{{ i18n.t(field.label) }}</span>
      <input v-model="form[field.key]" type="password" required :minlength="field.min" maxlength="200" :autocomplete="field.autocomplete" class="os-field" />
    </label>
    <p class="text-sm text-muted">{{ i18n.t('set_password_hint') }}</p>
    <div class="flex gap-2">
      <button type="button" class="os-command os-command--secondary flex-1" @click="close">{{ i18n.t('btn_cancel') }}</button>
      <button type="submit" :disabled="saving" class="os-command flex-1">{{ i18n.t('set_password_change') }}</button>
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
    // Equivocarse de contraseña no es un fallo de la app: ahí no se ofrecen los registros.
    const code = error.response?.data?.code;
    notificationStore.notify(i18n.t(code || 'ERR_SERVER'), 'error', 5000, !code);
  } finally {
    saving.value = false;
  }
};
</script>
