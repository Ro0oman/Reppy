<template>
  <Transition name="toast">
    <div v-if="store.visible" class="toast" :role="store.type === 'error' ? 'alert' : 'status'">
      <component :is="ICONS[store.type] || Info" class="mt-2.5 h-5 w-5 shrink-0" :class="COLORS[store.type]" />
      <div class="min-w-0 flex-1 py-2.5">
        <p class="text-[0.9375rem] font-medium leading-5">{{ store.message }}</p>
        <div v-if="store.showCopyLogs" class="-ml-2 mt-1 flex flex-wrap">
          <button type="button" class="toast__action" @click="handleCopyLogs">{{ copyLabel }}</button>
          <button type="button" class="toast__action" @click="sendLogsViaEmail">{{ i18n.t('notif_email_logs') }}</button>
        </div>
      </div>
      <button type="button" class="os-iconbtn" :aria-label="i18n.t('notif_close')" @click="store.hide"><X class="h-4 w-4" /></button>
    </div>
  </Transition>
</template>

<script setup>
import { computed, ref } from 'vue';
import { AlertCircle, CheckCircle, Info, X } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { copyLogsToClipboard, sendLogsViaEmail } from '@/utils/logger';

const ICONS = { error: AlertCircle, success: CheckCircle, info: Info };
const COLORS = { error: 'text-[var(--os-danger)]', success: 'text-[var(--os-success)]', info: 'text-primary-500' };

const store = useNotificationStore();
const i18n = useI18nStore();
const copyState = ref('idle'); // idle | done | failed

const copyLabel = computed(() => i18n.t({ idle: 'notif_copy_logs', done: 'notif_logs_copied', failed: 'notif_logs_copy_failed' }[copyState.value]));

const handleCopyLogs = async () => {
  // El portapapeles puede fallar (iPhone fuera de HTTPS): hay que decirlo.
  copyState.value = await copyLogsToClipboard() ? 'done' : 'failed';
  setTimeout(() => { copyState.value = 'idle'; }, 2000);
};
</script>

<style scoped>
.toast {
  --rest: translateX(-50%);
  --from: translateY(-16px);
  position: fixed;
  top: calc(12px + env(safe-area-inset-top));
  left: 50%;
  z-index: 10000;
  display: flex;
  gap: 12px;
  width: min(26rem, calc(100vw - 24px));
  padding: 8px 8px 8px 16px;
  transform: var(--rest);
  border: 1px solid var(--os-line-strong);
  border-radius: var(--os-radius-card);
  background: var(--os-panel-raised);
  color: var(--os-text);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
}
.toast__action {
  min-height: 36px;
  padding: 0 8px;
  border-radius: var(--os-radius);
  color: var(--os-blue);
  font-size: 0.875rem;
  font-weight: 500;
}
.toast-enter-active, .toast-leave-active { transition: opacity 200ms var(--os-ease), transform 260ms var(--os-ease); }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: var(--rest) var(--from); }
/* Con sitio de sobra, en la esquina: arriba en el centro tapaba el título de las ventanas. */
@media (min-width: 1024px) {
  .toast { --rest: translateX(0); --from: translateY(16px); top: auto; right: 24px; bottom: 24px; left: auto; width: 22rem; }
}
</style>
