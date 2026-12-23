<template>
  <OsSheet :open="store.confirmVisible" role="alertdialog" size="sm" :title="store.confirmTitle" :close-button="false" :z-index="200"
    @close="store.handleCancel">
    <p class="text-base text-muted">{{ store.confirmMessage }}</p>
    <template #footer>
      <button type="button" class="os-command os-command--secondary" @click="store.handleCancel">{{ i18n.t('x_cancel') }}</button>
      <button type="button" class="os-command" :class="{ 'os-command--destructive': store.confirmDanger }" @click="store.handleConfirm">
        {{ store.confirmLabel || i18n.t('x_confirm') }}
      </button>
    </template>
  </OsSheet>
</template>

<script setup>
import OsSheet from '@/components/os/OsSheet.vue';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

const store = useNotificationStore();
const i18n = useI18nStore();
</script>
