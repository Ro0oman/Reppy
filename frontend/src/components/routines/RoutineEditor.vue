<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[95] flex items-end justify-center bg-black/70 sm:items-center sm:p-4" @click.self="$emit('close')" @keydown.esc="$emit('close')">
      <div class="sheet flex max-h-[94vh] w-full max-w-xl flex-col" role="dialog" aria-modal="true" :aria-label="plan ? i18n.t('routine_edit') : i18n.t('routine_new')">
        <header class="flex items-center justify-between gap-3 p-5 pb-3">
          <h2 class="text-xl font-bold text-foreground">{{ plan ? i18n.t('routine_edit') : i18n.t('routine_new') }}</h2>
          <button type="button" class="icon" :aria-label="i18n.t('inv_close')" @click="$emit('close')"><X class="h-5 w-5" /></button>
        </header>

        <div v-if="loading" class="p-10 text-center text-sm text-muted">{{ i18n.t('x_loading') }}</div>
        <div v-else class="flex-1 space-y-3 overflow-y-auto px-5 pb-3">
          <input ref="titleInput" v-model="title" maxlength="120" class="field" :placeholder="i18n.t('routine_title_placeholder')" :aria-label="i18n.t('routine_title_placeholder')" />
          <input v-model="description" maxlength="120" class="field" :placeholder="i18n.t('routine_description_placeholder')" :aria-label="i18n.t('routine_description_placeholder')" />

          <ol class="space-y-2">
            <li v-for="(block, i) in blocks" :key="block.key" class="block-card">
              <div class="flex items-center gap-2">
                <ExerciseSigil :exercise="{ exercise_type: block.exerciseType }" :size="40" />
                <span class="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{{ nameOf(block.exerciseType) }}</span>
                <button type="button" class="icon !h-9 !w-9" :disabled="i === 0" :aria-label="i18n.t('routine_move_up')" @click="move(i, -1)"><ArrowUp class="h-4 w-4" /></button>
                <button type="button" class="icon !h-9 !w-9" :disabled="i === blocks.length - 1" :aria-label="i18n.t('routine_move_down')" @click="move(i, 1)"><ArrowDown class="h-4 w-4" /></button>
                <button type="button" class="icon !h-9 !w-9" :aria-label="i18n.t('dash_delete_entry')" @click="blocks.splice(i, 1)"><Trash2 class="h-4 w-4" /></button>
              </div>
              <div class="mt-2 grid grid-cols-[5rem_1fr] items-end gap-2">
                <label class="block text-center">
                  <input v-model.number="block.targetSets" type="number" min="1" max="20" inputmode="numeric" class="field text-center" />
                  <span class="mt-0.5 block text-xs text-muted">{{ i18n.t('session_sets') }}</span>
                </label>
                <div v-if="isTimed(block.exerciseType)">
                  <DurationInput v-model="block.targetReps" compact :label="nameOf(block.exerciseType)" />
                </div>
                <label v-else class="block text-center">
                  <input v-model.number="block.targetReps" type="number" min="1" max="1000" inputmode="numeric" class="field text-center" />
                  <span class="mt-0.5 block text-xs text-muted">{{ i18n.t('session_reps') }}</span>
                </label>
              </div>
              <label class="mt-2 flex items-center justify-between gap-3 text-xs text-muted">
                {{ i18n.t('session_rest') }}
                <select v-model.number="block.restSeconds" class="field !w-auto">
                  <option v-for="s in [0, 30, 45, 60, 90, 120, 180]" :key="s" :value="s">{{ s ? formatDuration(s) : i18n.t('routine_no_rest') }}</option>
                </select>
              </label>
            </li>
          </ol>

          <button type="button" class="add" :aria-expanded="picking" @click="picking = !picking"><Plus class="h-4 w-4" /> {{ i18n.t('routine_add_exercise') }}</button>
          <div v-if="picking" class="rounded-lg border border-border p-2">
            <input v-model="query" type="search" class="field" :placeholder="i18n.t('picker_search_placeholder')" :aria-label="i18n.t('picker_search_placeholder')" />
            <ul class="mt-1 max-h-48 overflow-y-auto">
              <li v-for="r in results" :key="r.slug">
                <button type="button" class="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-md px-2 text-left text-sm text-foreground hover:bg-foreground/[0.07]" @click="add(r.slug)">
                  <span class="truncate">{{ r.name }}</span>
                  <span class="shrink-0 text-xs text-muted">{{ isTimed(r.slug) ? i18n.t('feed_duration') : i18n.t('session_reps') }}</span>
                </button>
              </li>
              <li v-if="!results.length" class="px-2 py-3 text-sm text-muted">{{ i18n.t('picker_no_results') }}</li>
            </ul>
          </div>
          <p v-if="error" class="text-sm font-semibold text-red-400" role="alert">{{ error }}</p>
        </div>

        <footer class="p-5 pt-3">
          <button type="button" class="os-command w-full" :disabled="saving || loading" @click="save">{{ i18n.t('dash_save') }}</button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-vue-next';
import DurationInput from '@/components/training/DurationInput.vue';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useI18nStore } from '@/stores/i18n';
import { useTrainingStore } from '@/stores/training';
import { formatDuration } from '@/utils/duration';

const props = defineProps({ plan: { type: Object, default: null } }); // rutina propia a editar
const emit = defineEmits(['close', 'saved']);

const i18n = useI18nStore();
const training = useTrainingStore();
const { units, isTimed, nameOf } = useExerciseUnits();

const title = ref(props.plan ? props.plan.title : '');
const description = ref(props.plan?.description || '');
const blocks = ref([]);
const loading = ref(!!props.plan);
const saving = ref(false);
const error = ref('');
const picking = ref(false);
const query = ref('');
const titleInput = ref(null);
let seq = 0;

const plain = (text) => String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const results = computed(() => Object.keys(units.value)
  .map(slug => ({ slug, name: nameOf(slug) }))
  .filter(r => plain(r.name).includes(plain(query.value.trim())))
  .sort((a, b) => a.name.localeCompare(b.name))
  .slice(0, 30));

const add = (slug) => {
  blocks.value.push({ key: ++seq, exerciseType: slug, targetSets: 3, targetReps: isTimed(slug) ? 60 : 10, restSeconds: 60 });
  picking.value = false;
  query.value = '';
};
const move = (i, d) => { const [b] = blocks.value.splice(i, 1); blocks.value.splice(i + d, 0, b); };

const save = async () => {
  error.value = '';
  if (!title.value.trim()) { error.value = i18n.t('routine_need_title'); return; }
  if (!blocks.value.length) { error.value = i18n.t('routine_need_exercise'); return; }
  saving.value = true;
  try {
    const payload = {
      title: title.value.trim(),
      description: description.value.trim(),
      blocks: blocks.value.map(({ exerciseType, targetSets, targetReps, restSeconds }) => ({ exerciseType, targetSets, targetReps, restSeconds })),
    };
    if (props.plan) await training.updateCustomPlan(props.plan.id, payload);
    else await training.createCustomPlan(payload);
    emit('saved');
    emit('close');
  } catch (e) {
    error.value = e.response?.data?.message || i18n.t('dash_update_failed');
  } finally {
    saving.value = false;
  }
};

onMounted(async () => {
  document.body.style.overflow = 'hidden';
  if (props.plan) {
    try {
      const detail = await training.fetchCustomPlanDetail(props.plan.id);
      blocks.value = (detail.blocks || []).map(b => ({ key: ++seq, exerciseType: b.exerciseType, targetSets: b.targetSets, targetReps: b.targetReps, restSeconds: b.restSeconds }));
    } catch (e) {
      error.value = i18n.t('dash_update_failed');
    } finally {
      loading.value = false;
    }
  } else {
    await nextTick();
    titleInput.value?.focus();
  }
});
onUnmounted(() => { document.body.style.overflow = ''; });
</script>

<style scoped>
.sheet { border-radius: var(--os-radius-sheet) var(--os-radius-sheet) 0 0; border: 1px solid hsl(var(--border)); background: hsl(var(--surface)); }
@media (min-width: 640px) { .sheet { border-radius: var(--os-radius-sheet); } }
.icon { display: grid; height: 40px; width: 40px; flex: none; place-items: center; border-radius: var(--os-radius); color: hsl(var(--muted)); }
.icon:hover:not(:disabled) { background: hsla(var(--foreground) / 0.07); color: hsl(var(--foreground)); }
.icon:disabled { opacity: 0.3; }
.field { width: 100%; min-height: 44px; border-radius: var(--os-radius); border: 1px solid var(--os-line-strong); background: var(--os-panel-raised); padding-inline: 0.75rem; font-size: 0.9375rem; color: hsl(var(--foreground)); }
.block-card { border-radius: var(--os-radius-card); border: 1px solid hsl(var(--border)); padding: 0.75rem; }
.add { display: flex; min-height: 48px; width: 100%; align-items: center; justify-content: center; gap: 0.5rem; border-radius: var(--os-radius); border: 1px dashed var(--os-line-strong); font-size: 0.875rem; font-weight: 600; color: hsl(var(--primary)); }
</style>
