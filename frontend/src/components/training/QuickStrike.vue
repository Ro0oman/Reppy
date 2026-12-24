<template>
  <div v-if="last || undoable" class="flex gap-2">
    <button v-if="last" type="button" class="os-command min-w-0 flex-1" :disabled="loading || undoing" @click="repeat">
      <Repeat class="h-5 w-5 shrink-0" />
      <span class="py-1 text-left leading-tight">{{ i18n.t('strike_repeat', { what: describe(last.count, last.exerciseType) }) }}</span>
    </button>
    <button v-if="undoable" type="button" class="undo" :disabled="loading || undoing"
      :aria-label="i18n.t('strike_undo_what', { what: describe(undoable.added, undoable.exerciseType) })"
      :title="i18n.t('strike_undo_what', { what: describe(undoable.added, undoable.exerciseType) })" @click="undo">
      <Undo2 class="h-5 w-5" />
      <span class="hidden sm:inline">{{ i18n.t('strike_undo') }}</span>
    </button>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import axios from 'axios';
import { Repeat, Undo2 } from 'lucide-vue-next';
import { useRepLogger } from '@/composables/useRepLogger';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { forgetLastHit, getLastLog, lastLogVersion, undoable } from '@/utils/lastLog';
import { formatDuration } from '@/utils/duration';

// `origin`: sobre quién sale el número del golpe, como en RepsInput.
const props = defineProps({ origin: { type: Function, default: () => null } });
const emit = defineEmits(['updated']);
const authStore = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const { loading, logReps } = useRepLogger();
const { isTimed, nameOf } = useExerciseUnits();
const undoing = ref(false);

const last = computed(() => {
  lastLogVersion.value; // localStorage no es reactivo
  return getLastLog(authStore.user?.id);
});

const describe = (count, slug) => isTimed(slug)
  ? `${formatDuration(count)} · ${nameOf(slug)}`
  : `${count} ${nameOf(slug)}`;

const repeat = async () => {
  const { count, exerciseType, addedWeight, timed } = last.value;
  if (await logReps({ count, exerciseType, addedWeight, timed, origin: props.origin() })) emit('updated');
};

// Una fila es el total del día: deshacer resta solo lo recién añadido.
const undo = async () => {
  const entry = undoable.value;
  undoing.value = true;
  try {
    const rows = (await axios.get('/api/reps', { params: { type: entry.exerciseType, t: Date.now() } })).data;
    const row = rows.find(r => r.id === entry.repId);
    if (row) {
      const rest = Number(row.count) - entry.added;
      if (rest > 0) await axios.put(`/api/reps/${row.id}`, { count: rest });
      else await axios.delete(`/api/reps/${row.id}`);
    }
    undoable.value = null;
    forgetLastHit(authStore.user?.id);
    notifications.notify(i18n.t('strike_undone'), 'success');
    await authStore.fetchProfile(true);
    emit('updated');
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('dash_update_failed'), 'error');
  } finally {
    undoing.value = false;
  }
};
</script>

<style scoped>
.undo { display: flex; min-height: 48px; flex: none; align-items: center; gap: 0.4rem; border-radius: var(--os-radius); border: 1px solid var(--os-line-strong); padding: 0 0.9rem; font-size: 0.875rem; font-weight: 600; color: hsl(var(--foreground)); }
.undo:disabled { opacity: 0.5; }
</style>
