<template>
  <button v-if="!open" type="button" class="flex w-full items-center justify-between rounded-2xl border border-red-500/20 bg-red-500/5 p-4 text-left transition-colors hover:bg-red-500/10" @click="open = true">
    <span class="flex items-center gap-4 text-sm font-semibold text-red-500"><Trash2 class="h-4 w-4" /> {{ i18n.t('btn_delete') }}</span>
    <span class="text-xs text-red-500/70">{{ i18n.t('delete_subtitle') }}</span>
  </button>

  <form v-else class="space-y-4 rounded-2xl border border-red-500/30 bg-red-500/5 p-5" @submit.prevent="remove">
    <p class="text-sm font-semibold text-red-500">{{ i18n.t('delete_confirm_title') }}</p>
    <p class="text-sm text-foreground/80">{{ i18n.t('delete_confirm') }}</p>
    <label class="block space-y-2">
      <span class="block text-sm font-semibold text-muted">{{ i18n.t('delete_type', { word }) }}</span>
      <input v-model="typed" type="text" autocomplete="off" autocapitalize="characters" class="input-tactical h-12 w-full" />
    </label>
    <div class="flex gap-3">
      <button type="button" class="flex-1 rounded-xl border border-border px-4 py-3 text-xs font-bold text-muted transition-colors hover:text-foreground" @click="close">{{ i18n.t('btn_cancel') }}</button>
      <button type="submit" :disabled="!confirmed || deleting" class="flex-1 rounded-xl bg-red-600 px-4 py-3 text-xs font-bold text-white transition-colors hover:bg-red-700 disabled:opacity-40">{{ i18n.t(deleting ? 'profile_loading' : 'btn_delete') }}</button>
    </div>
  </form>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Trash2 } from 'lucide-vue-next';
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
