<template>
  <OsSheet :title="i18n.t(plan ? 'routine_edit' : 'routine_new')" :dismissible="!saving" @close="close">
    <div v-if="loading" class="space-y-3" aria-hidden="true"><div v-for="n in 4" :key="n" class="h-20 animate-pulse rounded-lg bg-[var(--os-panel-raised)]"></div></div>
    <div v-else class="space-y-3">
      <input v-model="title" maxlength="120" :autofocus="!plan" class="os-field" :placeholder="i18n.t('routine_title_placeholder')" :aria-label="i18n.t('routine_title_placeholder')" />
      <input v-model="description" maxlength="120" class="os-field" :placeholder="i18n.t('routine_description_placeholder')" :aria-label="i18n.t('routine_description_placeholder')" />

      <ol v-if="blocks.length" class="space-y-2">
        <li v-for="(block, i) in blocks" :key="block.key" class="rounded-xl border border-[var(--os-line)] bg-[var(--os-panel-raised)] p-3">
          <div class="flex items-center gap-1">
            <ExerciseSigil :exercise="block.exerciseType" :size="36" />
            <span class="ml-2 min-w-0 flex-1 font-medium text-foreground">{{ nameOf(block.exerciseType) }}</span>
            <button type="button" class="os-iconbtn" :disabled="i === 0" :aria-label="i18n.t('routine_move_up')" @click="move(i, -1)"><ArrowUp class="h-4 w-4" /></button>
            <button type="button" class="os-iconbtn" :disabled="i === blocks.length - 1" :aria-label="i18n.t('routine_move_down')" @click="move(i, 1)"><ArrowDown class="h-4 w-4" /></button>
            <button type="button" class="os-iconbtn" :aria-label="i18n.t('dash_delete_entry')" @click="blocks.splice(i, 1)"><Trash2 class="h-4 w-4" /></button>
          </div>
          <div class="mt-2 grid grid-cols-2 gap-2">
            <label class="block text-sm text-muted">{{ i18n.t('session_sets') }}<input v-model.number="block.targetSets" type="number" min="1" max="20" inputmode="numeric" class="os-field mt-1 text-center tabular-nums" /></label>
            <label v-if="!isTimed(block.exerciseType)" class="block text-sm text-muted">{{ i18n.t('session_reps') }}<input v-model.number="block.targetReps" type="number" min="1" max="1000" inputmode="numeric" class="os-field mt-1 text-center tabular-nums" /></label>
            <DurationInput v-else v-model="block.targetReps" compact :label="nameOf(block.exerciseType)" class="col-span-2" />
          </div>
          <div class="mt-2 flex items-center justify-between gap-3 text-sm text-muted">
            {{ i18n.t('session_rest') }}
            <OsSelect :model-value="String(block.restSeconds)" :options="restsFor(block)" :label="i18n.t('session_rest')" @update:model-value="block.restSeconds = Number($event)" />
          </div>
        </li>
      </ol>

      <ExerciseSearch v-if="picking" @pick="add" />
      <button v-else type="button" class="os-command os-command--secondary w-full" @click="picking = true"><Plus class="h-4 w-4" />{{ i18n.t('routine_add_exercise') }}</button>
      <p v-if="error" class="text-sm text-[var(--os-danger)]" role="alert">{{ error }}</p>
    </div>

    <template #footer><button type="button" class="os-command w-full" :disabled="saving || loading" @click="save">{{ i18n.t('dash_save') }}</button></template>
  </OsSheet>
</template>

<script setup>
// Crear o cambiar una rutina propia.
import { onMounted, ref } from 'vue';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-vue-next';
import OsSelect from '@/components/os/OsSelect.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import DurationInput from '@/components/training/DurationInput.vue';
import ExerciseSearch from '@/components/training/ExerciseSearch.vue';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useTrainingStore } from '@/stores/training';
import { formatDuration } from '@/utils/duration';

const props = defineProps({ plan: { type: Object, default: null } }); // rutina propia a editar
const emit = defineEmits(['close', 'saved']);

const i18n = useI18nStore();
const notifications = useNotificationStore();
const training = useTrainingStore();
const { isTimed, nameOf } = useExerciseUnits();

const RESTS = [0, 30, 45, 60, 90, 120, 180];
const title = ref(props.plan?.title || '');
const description = ref(props.plan?.description || '');
const blocks = ref([]);
const loading = ref(!!props.plan);
const saving = ref(false);
const error = ref('');
const picking = ref(!props.plan);
let seq = 0;

const restsFor = ({ restSeconds }) => [...new Set([...RESTS, restSeconds])].sort((a, b) => a - b)
  .map((s) => ({ value: String(s), label: s ? formatDuration(s) : i18n.t('routine_no_rest') }));

const add = (slug) => {
  blocks.value.push({ key: ++seq, exerciseType: slug, targetSets: 3, targetReps: isTimed(slug) ? 60 : 10, restSeconds: 60 });
  picking.value = false;
};
const move = (i, d) => { const [block] = blocks.value.splice(i, 1); blocks.value.splice(i + d, 0, block); };

const routine = () => ({
  title: title.value.trim(),
  description: description.value.trim(),
  blocks: blocks.value.map(({ exerciseType, targetSets, targetReps, restSeconds }) => ({ exerciseType, targetSets, targetReps, restSeconds })),
});
let saved = JSON.stringify(routine());
const close = () => {
  if (loading.value || JSON.stringify(routine()) === saved) return emit('close');
  notifications.confirm(i18n.t('routine_discard_title'), i18n.t('routine_discard_text'), () => emit('close'), { label: i18n.t('session_discard_action'), danger: true });
};

const save = async () => {
  const payload = routine();
  error.value = '';
  if (!payload.title) { error.value = i18n.t('routine_need_title'); return; }
  if (!payload.blocks.length) { error.value = i18n.t('routine_need_exercise'); return; }
  saving.value = true;
  try {
    if (props.plan) await training.updateCustomPlan(props.plan.id, payload);
    else await training.createCustomPlan(payload);
    emit('saved');
    emit('close');
  } catch (e) {
    error.value = i18n.t('routine_save_failed');
  } finally {
    saving.value = false;
  }
};

onMounted(async () => {
  if (!props.plan) return;
  try {
    const detail = await training.fetchCustomPlanDetail(props.plan.id);
    blocks.value = detail.blocks.map(({ exerciseType, targetSets, targetReps, restSeconds }) => ({ key: ++seq, exerciseType, targetSets, targetReps, restSeconds }));
    saved = JSON.stringify(routine());
    loading.value = false;
  } catch (e) {
    notifications.notify(i18n.t('routines_load_failed'), 'error');
    emit('close');
  }
});
</script>
