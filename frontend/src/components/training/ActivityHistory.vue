<template>
  <OsSheet :title="i18n.t('hist_title')" :subtitle="i18n.t('hist_hint')" @close="emit('close')">
    <div v-if="!reps && !failed" class="space-y-2" :aria-label="i18n.t('x_loading')"><div v-for="n in 5" :key="n" class="h-14 animate-pulse rounded-lg bg-[var(--os-panel-raised)]"></div></div>
    <EmptyState v-else-if="failed" :icon="CloudOff" :title="i18n.t('ERR_SERVER')"><button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button></EmptyState>
    <EmptyState v-else-if="!reps.length" :icon="CalendarDays" :title="i18n.t('dash_history_empty_title')" :text="i18n.t('dash_history_empty_desc')">
      <router-link :to="{ name: 'dashboard', params: { lang: i18n.locale } }" class="os-command" @click="emit('close')">{{ i18n.t('dash_log_reps_cta') }}</router-link>
    </EmptyState>

    <template v-else>
      <section v-for="day in days" :key="day.date" class="mb-4">
        <h3 class="text-sm text-muted first-letter:uppercase">{{ dayLabel(day.date) }}</h3>
        <ul class="os-rows">
          <li v-for="rep in day.reps" :key="rep.id" class="flex min-h-[60px] items-center gap-3 py-2">
            <ExerciseSigil :exercise="rep.exercise_type" :size="40" />
            <div class="min-w-0 flex-1">
              <p class="truncate font-medium text-foreground">{{ nameOf(rep.exercise_type) }}</p>
              <p v-if="editing !== rep.id" class="os-num text-sm text-muted">{{ amount(rep) }}</p>
              <form v-else class="mt-2 flex items-start gap-2" @submit.prevent="save(rep)">
                <DurationInput v-if="isTimed(rep.exercise_type)" v-model="value" compact :label="i18n.t('hist_edit_label')" class="flex-1" />
                <input v-else v-model.number="value" type="number" inputmode="numeric" min="0" max="100000" required class="os-field min-w-0 flex-1" :aria-label="i18n.t('hist_edit_label')" />
                <button type="submit" class="os-command os-command--sm !min-h-[44px]" :disabled="busy">{{ i18n.t('dash_save') }}</button>
              </form>
            </div>
            <button v-if="editing === rep.id" type="button" class="os-iconbtn" :aria-label="i18n.t('btn_cancel')" @click="editing = null"><X class="h-4 w-4" /></button>
            <template v-else>
              <button type="button" class="os-iconbtn" :aria-label="i18n.t('dash_edit_entry')" @click="edit(rep)"><Pencil class="h-4 w-4" /></button>
              <button type="button" class="os-iconbtn" :aria-label="i18n.t('dash_delete_entry')" :disabled="busy" @click="askDelete(rep)"><Trash2 class="h-4 w-4" /></button>
            </template>
          </li>
        </ul>
      </section>
      <button v-if="reps.length > shown" type="button" class="os-command os-command--secondary w-full" @click="shown += PAGE">{{ i18n.t('hist_show_more', { n: reps.length - shown }) }}</button>
    </template>
  </OsSheet>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import { CalendarDays, CloudOff, Pencil, Trash2, X } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import DurationInput from '@/components/training/DurationInput.vue';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { formatDuration } from '@/utils/duration';

// Historial propio, día a día. Cada fila es el TOTAL de un ejercicio en un día (no se guardan
// series sueltas), así que equivocarse se arregla corrigiendo ese total o borrándolo.
const emit = defineEmits(['close', 'changed']);
const PAGE = 20;
const auth = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const { isTimed, nameOf } = useExerciseUnits();
const reps = ref(null);
const failed = ref(false);
const shown = ref(PAGE);
const editing = ref(null);
const value = ref(0);
const busy = ref(false);

const amount = (rep) => (isTimed(rep.exercise_type) ? formatDuration(rep.count) : i18n.tn('reps_count', rep.count));
const dayLabel = (date) => new Date(`${date}T00:00`).toLocaleDateString(i18n.locale === 'en' ? 'en-GB' : 'es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const days = computed(() => {
  const list = [];
  for (const rep of reps.value.slice(0, shown.value)) {
    if (list.at(-1)?.date !== rep.date) list.push({ date: rep.date, reps: [] });
    list.at(-1).reps.push(rep);
  }
  return list;
});

const load = async () => {
  failed.value = false;
  try {
    reps.value = (await axios.get('/api/reps', { params: { type: 'all' } })).data;
  } catch (error) {
    console.error('[history] load failed', error);
    failed.value = !reps.value;
  }
};
onMounted(load);

/** Corrige o borra, y pone al día la lista y los totales de quien lo ha hecho. */
const change = async (request, done, problem) => {
  busy.value = true;
  try {
    await request();
    editing.value = null;
    notifications.notify(i18n.t(done), 'success');
    emit('changed');
    await load();
    auth.fetchProfile(true).catch(() => {});
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t(problem), 'error');
  } finally {
    busy.value = false;
  }
};

const edit = (rep) => {
  editing.value = rep.id;
  value.value = rep.count;
};
const save = (rep) => change(() => axios.put(`/api/reps/${rep.id}`, { count: value.value }), 'dash_entry_updated', 'dash_update_failed');
const askDelete = (rep) => notifications.confirm(
  i18n.t('dash_delete_title'),
  i18n.t('hist_delete_confirm', { what: `${nameOf(rep.exercise_type)}, ${amount(rep)}` }),
  () => change(() => axios.delete(`/api/reps/${rep.id}`), 'dash_entry_deleted', 'dash_delete_failed'),
  { label: i18n.t('dash_delete_entry'), danger: true },
);
</script>
