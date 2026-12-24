<template>
  <button v-if="!open" type="button" class="flex min-h-[56px] w-full items-center gap-3 text-left font-medium text-[var(--os-danger)]" @click="open = true">
    <Trash2 class="h-5 w-5" /><span class="flex-1">{{ i18n.t('btn_delete') }}</span><ChevronRight class="h-4 w-4 text-muted" />
  </button>

  <form v-else class="space-y-3 py-4" @submit.prevent="remove">
    <p class="font-medium text-[var(--os-danger)]">{{ i18n.t('delete_confirm_title') }}</p>
    <p class="text-sm text-foreground">{{ i18n.t('delete_confirm') }}</p>
    <label class="block">
      <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('delete_type', { word }) }}</span>
      <input v-model="typed" type="text" autocomplete="off" autocapitalize="characters" class="os-field" />
    </label>
    <div class="flex gap-2">
      <button type="button" class="os-command os-command--secondary flex-1" @click="close">{{ i18n.t('btn_cancel') }}</button>
      <button type="submit" :disabled="!confirmed || deleting" class="os-command os-command--destructive flex-1">{{ i18n.t('btn_delete') }}</button>
    </div>
  </form>
</template>

<script setup>
import { computed, ref } from 'vue';
import { ChevronRight, Trash2 } from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

const authStore = useAuthStore();
const i18n = useI18nStore();
const notificationStore = useNotificationStore();

const open = ref(false);
const deleting = ref(false);
const typed = ref('');
const word = computed(() => i18n.t('delete_word'));
const confirmed = computed(() => typed.value.trim().toUpperCase() === word.value);

const close = () => {
  open.value = false;
  typed.value = '';
};

const remove = async () => {
  if (!confirmed.value) return;
  deleting.value = true;
  try {
    await authStore.deleteAccount();
  } catch (error) {
    console.error('Delete account failed:', error);
    notificationStore.notify(error.response?.data?.message || i18n.t('ERR_SERVER'), 'error');
    deleting.value = false;
  }
};
</script>
