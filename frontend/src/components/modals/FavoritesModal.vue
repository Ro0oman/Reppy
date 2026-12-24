<template>
  <OsSheet :title="i18n.t('x_fav_title')" :subtitle="i18n.t('fav_hint', { max: MAX_FAVORITES, n: favorites.length })" :dismissible="!saving" @close="emit('close')">
    <div v-if="loading" class="space-y-2" aria-hidden="true"><div v-for="n in 6" :key="n" class="h-12 animate-pulse rounded-lg bg-[var(--os-panel)]"></div></div>

    <EmptyState v-else-if="loadFailed" :icon="WifiOff" :title="i18n.t('fav_load_failed')">
      <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('pvp_retry') }}</button>
    </EmptyState>

    <form v-else-if="creating" id="new-exercise" class="space-y-4" @submit.prevent="create">
      <label class="block"><span class="mb-1.5 block text-sm text-muted">{{ i18n.t('fav_name') }}</span><input v-model.trim="form.title" required minlength="2" maxlength="60" autofocus class="os-field" :placeholder="i18n.t('fav_name_example')" /></label>
      <fieldset v-for="field in FIELDS" :key="field.id" class="min-w-0">
        <legend class="mb-1.5 text-sm text-muted">{{ i18n.t(field.label) }}</legend>
        <div class="flex flex-wrap gap-2"><button v-for="option in field.options" :key="option.value" type="button" class="os-filter" :aria-pressed="form[field.id] === option.value" @click="form[field.id] = option.value">{{ i18n.t(option.label) }}</button></div>
      </fieldset>
    </form>

    <template v-else>
      <input v-model="search" type="search" class="os-field" :placeholder="i18n.t('picker_search_placeholder')" :aria-label="i18n.t('picker_search_placeholder')" />
      <ul class="mt-2">
        <li v-for="ex in visible" :key="ex.slug">
          <button type="button" class="flex min-h-[52px] w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-[var(--os-panel-raised)]" :aria-pressed="isFavorite(ex.slug)" @click="toggle(ex.slug)">
            <ExerciseSigil :exercise="ex.slug" :size="36" />
            <span class="min-w-0 flex-1 text-foreground">{{ ex.name }}</span>
            <Star class="h-5 w-5 shrink-0" :class="isFavorite(ex.slug) ? 'fill-current text-primary-500' : 'text-muted'" />
          </button>
        </li>
      </ul>
      <p v-if="!visible.length" class="px-2 py-3 text-sm text-muted">{{ i18n.t('picker_no_results') }}</p>
      <button type="button" class="os-command os-command--quiet mt-2" @click="openForm"><Plus class="h-4 w-4" />{{ i18n.t('x_fav_create') }}</button>
    </template>

    <template v-if="!loading && !loadFailed" #footer>
      <div v-if="creating" class="flex gap-2">
        <button type="button" class="os-command os-command--quiet" :disabled="saving" @click="creating = false">{{ i18n.t('x_cancel') }}</button>
        <button type="submit" form="new-exercise" class="os-command ml-auto min-w-[45%]" :disabled="saving">{{ i18n.t('fav_create') }}</button>
      </div>
      <button v-else type="button" class="os-command w-full" :disabled="saving" @click="save">{{ i18n.t('x_fav_save') }}</button>
    </template>
  </OsSheet>
</template>

<script setup>
// Los ejercicios de acceso rápido, y dar de alta los que falten.
import { computed, ref } from 'vue';
import axios from 'axios';
import { Plus, Star, WifiOff } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

const emit = defineEmits(['close', 'saved']);
const i18n = useI18nStore();
const notifications = useNotificationStore();
const { findExercises, nameOf, reload } = useExerciseUnits();

const MAX_FAVORITES = 7; // el mismo que en backend/exercises.js
const FIELDS = [
  { id: 'unit', label: 'fav_unit', options: [{ value: 'reps', label: 'session_reps' }, { value: 'seconds', label: 'fav_seconds' }] },
  { id: 'difficulty_multiplier', label: 'fav_difficulty', options: [{ value: 0.75, label: 'x_easy' }, { value: 1, label: 'fav_medium' }, { value: 1.5, label: 'x_hard' }] },
];

const favorites = ref([]);
const loading = ref(true);
const loadFailed = ref(false);
const saving = ref(false);
const search = ref('');
const visible = computed(() => findExercises(search.value));

const isFavorite = (slug) => favorites.value.includes(slug);
const toggle = (slug) => {
  if (isFavorite(slug)) favorites.value = favorites.value.filter((s) => s !== slug);
  else if (favorites.value.length < MAX_FAVORITES) favorites.value.push(slug);
  else notifications.notify(i18n.t('fav_full', { max: MAX_FAVORITES }), 'warning');
};

const load = async () => {
  loading.value = true;
  loadFailed.value = false;
  try {
    const [{ data }] = await Promise.all([axios.get('/api/exercises/favorites'), reload()]);
    favorites.value = data.map(({ slug }) => slug);
  } catch (error) {
    // Sin saber cuáles tenía, guardar los borraría.
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
};
load();

const attempt = async (action, errorKey) => {
  saving.value = true;
  try {
    await action();
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t(errorKey), 'error');
  } finally {
    saving.value = false;
  }
};

const creating = ref(false);
const form = ref({});
const openForm = () => {
  form.value = { title: search.value, unit: 'reps', difficulty_multiplier: 1 };
  creating.value = true;
};
const create = () => attempt(async () => {
  // Si ya había uno con ese nombre, el servidor devuelve ese.
  const { data } = await axios.post('/api/exercises', form.value);
  await reload();
  if (!isFavorite(data.slug)) toggle(data.slug);
  search.value = nameOf(data.slug);
  creating.value = false;
}, 'fav_create_failed');

const save = () => attempt(async () => {
  await axios.put('/api/exercises/favorites', { slugs: favorites.value });
  emit('saved');
  emit('close');
}, 'fav_save_failed');
</script>
