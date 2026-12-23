<template>
  <div v-if="isOpen" class="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in-0 duration-200" @keydown.esc="close">
    <div role="dialog" aria-modal="true" :aria-label="i18n.t('x_fav_title')" class="relative w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-deep-abyss/95 p-6 shadow-[0_0_50px_hsl(var(--primary)/0.2)] backdrop-blur-xl flex flex-col max-h-[85vh] z-10">

      <!-- Close Button -->
      <button @click="close" :aria-label="i18n.t('x_cancel')" class="absolute top-4 right-4 text-muted hover:text-foreground transition active:scale-95 z-30">
        <X class="w-5 h-5" />
      </button>

      <div class="flex items-center gap-3 mb-4">
        <div class="p-2.5 rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-500">
          <Star class="w-6 h-6 fill-amber-500" />
        </div>
        <div>
          <h3 class="text-xl font-black text-foreground uppercase tracking-tight">{{ i18n.t('x_fav_title') }}</h3>
          <p class="text-[10px] font-bold text-muted/80 tracking-wide mt-0.5">
            {{ i18n.t('fav_hint', { max: MAX_FAVORITES, n: favorites.length }) }}
          </p>
        </div>
      </div>

      <!-- Loading/Error -->
      <div v-if="loading" class="flex flex-col items-center justify-center py-12 gap-3 min-h-[250px]">
        <Loader2 class="w-8 h-8 animate-spin text-primary-500" />
        <p class="text-xs font-black uppercase tracking-wider text-muted/60">{{ i18n.t('x_fav_loading') }}</p>
      </div>

      <div v-else-if="loadFailed" class="flex flex-col items-center justify-center py-12 gap-4 min-h-[250px]">
        <p class="text-xs font-black uppercase tracking-wider text-muted">{{ i18n.t('fav_load_failed') }}</p>
        <button @click="load" class="btn-reppy !py-2 text-[10px]">{{ i18n.t('pvp_retry') }}</button>
      </div>

      <!-- Catalogue Selection List -->
      <template v-else>
        <input v-model="search" type="search" :placeholder="i18n.t('picker_search_placeholder')" :aria-label="i18n.t('picker_search_placeholder')"
          class="mb-3 h-11 shrink-0 w-full bg-deep-abyss border border-white/10 rounded-xl px-3 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500" />

        <div class="flex flex-col flex-1 gap-2 overflow-y-auto pr-1">
          <button
            v-for="ex in visible"
            :key="ex.slug"
            type="button"
            @click="toggleFavorite(ex.slug)"
            :aria-pressed="isFavorite(ex.slug)"
            class="flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition select-none"
            :class="isFavorite(ex.slug)
              ? 'border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15'
              : 'border-white/5 bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/10'"
          >
            <span class="min-w-0">
              <span class="block text-sm font-black text-foreground uppercase tracking-wide leading-tight">{{ ex.name }}</span>
              <span class="block text-xs font-bold text-muted mt-0.5">{{ exerciseText(i18n.t, ex.description_key) }}</span>
            </span>
            <span
              class="shrink-0 w-5 h-5 rounded-full border flex items-center justify-center"
              :class="isFavorite(ex.slug)
                ? 'border-amber-500 bg-amber-500 text-deep-abyss'
                : 'border-white/20 bg-white/5'"
            >
              <Check v-if="isFavorite(ex.slug)" class="w-3.5 h-3.5 stroke-[3]" />
            </span>
          </button>
          <p v-if="!visible.length" class="px-2 py-3 text-xs font-bold text-muted">{{ i18n.t('picker_no_results') }}</p>

          <!-- New Custom Exercise Form/Btn -->
          <div class="mt-4 p-3 border border-dashed border-white/20 bg-white/[0.01] rounded-xl flex flex-col gap-3">
            <h5 class="text-xs font-black uppercase tracking-wide text-foreground flex items-center justify-between">
              <span>{{ i18n.t('x_fav_create') }}</span>
              <button
                v-if="!showForm"
                @click="openForm"
                class="text-[10px] bg-primary-500/20 text-primary-500 border border-primary-500/30 px-2 py-1 rounded-lg font-black uppercase tracking-widest transition active:scale-95"
              >
                {{ i18n.t('fav_new') }}
              </button>
            </h5>
            <form v-if="showForm" class="space-y-3" @submit.prevent="createExercise">
              <div>
                <label for="fav-name" class="text-xs font-black text-muted uppercase tracking-wider block mb-1">{{ i18n.t('fav_name') }}</label>
                <input
                  id="fav-name"
                  v-model.trim="form.title"
                  type="text"
                  required
                  minlength="2"
                  maxlength="60"
                  :placeholder="i18n.t('fav_name_example')"
                  class="w-full bg-deep-abyss border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500"
                />
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label for="fav-unit" class="text-xs font-black text-muted uppercase tracking-wider block mb-1">{{ i18n.t('fav_unit') }}</label>
                  <select
                    id="fav-unit"
                    v-model="form.unit"
                    class="w-full bg-deep-abyss border border-white/10 rounded-xl px-2 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500"
                  >
                    <option value="reps">{{ i18n.t('session_reps') }}</option>
                    <option value="seconds">{{ i18n.t('fav_seconds') }}</option>
                  </select>
                </div>
                <div>
                  <label for="fav-difficulty" class="text-xs font-black text-muted uppercase tracking-wider block mb-1">{{ i18n.t('fav_difficulty') }}</label>
                  <select
                    id="fav-difficulty"
                    v-model.number="form.difficulty_multiplier"
                    class="w-full bg-deep-abyss border border-white/10 rounded-xl px-2 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500"
                  >
                    <option :value="0.75">{{ i18n.t('x_easy') }}</option>
                    <option :value="1">{{ i18n.t('fav_medium') }}</option>
                    <option :value="1.5">{{ i18n.t('x_hard') }}</option>
                  </select>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  @click="showForm = false"
                  class="flex-1 rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-muted hover:bg-white/10 transition"
                >
                  {{ i18n.t('x_cancel') }}
                </button>
                <button type="submit" class="flex-1 btn-reppy !py-2 text-[10px]" :disabled="creating">
                  <Loader2 v-if="creating" class="w-3.5 h-3.5 animate-spin text-white" />
                  <span v-else>{{ i18n.t('fav_create') }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </template>

      <!-- Actions -->
      <div class="mt-5 shrink-0 flex items-center gap-3">
        <button @click="close" class="rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 px-5 py-3 text-xs font-black uppercase tracking-widest text-foreground transition active:scale-95">
          {{ i18n.t('x_cancel') }}
        </button>
        <button @click="save" :disabled="saving || loading || loadFailed" class="flex-1 btn-reppy !py-3 flex items-center justify-center gap-2 disabled:opacity-50">
          <Loader2 v-if="saving" class="w-4 h-4 animate-spin text-white" />
          <span v-else>{{ i18n.t('x_fav_save') }}</span>
        </button>
      </div>

    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import axios from 'axios';
import { X, Star, Loader2, Check } from 'lucide-vue-next';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { exerciseName, exerciseText } from '@/utils/exerciseName';

const props = defineProps({
  isOpen: { type: Boolean, default: false }
});

const emit = defineEmits(['close', 'saved']);

const i18n = useI18nStore();
const notificationStore = useNotificationStore();
const { reload } = useExerciseUnits();

const MAX_FAVORITES = 7; // el mismo que en backend/exercises.js

const exercises = ref([]);
const favorites = ref([]);
const loading = ref(false);
const loadFailed = ref(false);
const saving = ref(false);

const fail = (error, key) => notificationStore.notify(error.response?.data?.message || i18n.t(key), 'error');

// Buscador, sin tildes ni mayúsculas.
const search = ref('');
const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const catalogue = computed(() => exercises.value
  .map(ex => ({ ...ex, name: exerciseName(i18n.t, ex.title_key, ex.slug) }))
  .sort((a, b) => a.name.localeCompare(b.name)));
const visible = computed(() => catalogue.value.filter(ex => plain(ex.name).includes(plain(search.value.trim()))));

const isFavorite = (slug) => favorites.value.includes(slug);
const toggleFavorite = (slug) => {
  if (isFavorite(slug)) {
    favorites.value = favorites.value.filter(s => s !== slug);
  } else if (favorites.value.length < MAX_FAVORITES) {
    favorites.value.push(slug);
  } else {
    notificationStore.notify(i18n.t('fav_full', { max: MAX_FAVORITES }), 'warning');
  }
};

const showForm = ref(false);
const creating = ref(false);
const form = ref({});
const openForm = () => {
  form.value = { title: '', unit: 'reps', difficulty_multiplier: 1 };
  showForm.value = true;
};
const createExercise = async () => {
  creating.value = true;
  try {
    // Si ya había uno con ese nombre, el servidor devuelve ese.
    const { data } = await axios.post('/api/exercises', form.value);
    if (!exercises.value.some(ex => ex.slug === data.slug)) exercises.value.push(data);
    if (!isFavorite(data.slug)) toggleFavorite(data.slug);
    search.value = exerciseName(i18n.t, data.title_key, data.slug);
    showForm.value = false;
    reload();
  } catch (error) {
    fail(error, 'fav_create_failed');
  } finally {
    creating.value = false;
  }
};

const close = () => emit('close');

const load = async () => {
  loading.value = true;
  loadFailed.value = false;
  try {
    const [all, chosen] = await Promise.all([axios.get('/api/exercises'), axios.get('/api/exercises/favorites')]);
    exercises.value = all.data;
    favorites.value = chosen.data.map(f => f.slug);
  } catch (error) {
    // Sin saber cuáles tenía, guardar los borraría.
    console.error('Error loading catalogue and favorites:', error);
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
};

const save = async () => {
  saving.value = true;
  try {
    await axios.put('/api/exercises/favorites', { slugs: favorites.value });
    emit('saved');
    close();
  } catch (error) {
    fail(error, 'fav_save_failed');
  } finally {
    saving.value = false;
  }
};

watch(() => props.isOpen, (open) => {
  if (!open) return;
  search.value = '';
  showForm.value = false;
  load();
});
</script>

<style scoped>
.bg-deep-abyss\/95 {
  background-color: rgba(5, 5, 10, 0.95);
}
</style>
