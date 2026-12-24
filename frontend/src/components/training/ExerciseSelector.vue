<template>
  <div class="min-w-0 space-y-2">
    <div class="flex items-center justify-between gap-2">
      <span :id="labelId" class="text-sm text-muted">{{ i18n.t('battle_exercise') }}</span>
      <span class="-mr-2 flex">
        <button type="button" class="os-command os-command--sm os-command--quiet" :aria-expanded="searching" @click="searching = !searching"><Search class="h-4 w-4" />{{ i18n.t('picker_search') }}</button>
        <button type="button" class="os-command os-command--sm os-command--quiet" @click="editing = true"><Star class="h-4 w-4" />{{ i18n.t('picker_favorites') }}</button>
      </span>
    </div>
    <ExerciseSearch v-if="searching" @pick="choose" />
    <div class="grid grid-cols-4 gap-2" role="group" :aria-labelledby="labelId">
      <button v-for="slug in shown" :key="slug" type="button" class="exercise" :aria-pressed="slug === modelValue" @click="choose(slug)">
        <ExerciseSigil :exercise="slug" :size="36" />
        <span class="line-clamp-2 w-full">{{ nameOf(slug) }}</span>
      </button>
    </div>
    <FavoritesModal :is-open="editing" @close="editing = false" @saved="loadFavorites" />
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { Search, Star } from 'lucide-vue-next';
import FavoritesModal from '@/components/modals/FavoritesModal.vue';
import ExerciseSearch from '@/components/training/ExerciseSearch.vue';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useFavoriteExercises } from '@/composables/useFavoriteExercises';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { getRecentExercises, lastLogVersion } from '@/utils/lastLog';

// Qué ejercicio se va a registrar: primero los últimos que ha usado y luego sus favoritos.
const props = defineProps({
  modelValue: { type: String, required: true },
  max: { type: Number, default: 8 }, // en filas de cuatro
});
const emit = defineEmits(['update:modelValue', 'favorites']);

const labelId = 'exercise-selector-label';
const i18n = useI18nStore();
const auth = useAuthStore();
const { nameOf } = useExerciseUnits();
const { favorites, offered, loadFavorites } = useFavoriteExercises();
watch(favorites, (slugs) => emit('favorites', slugs));

const shown = computed(() => {
  lastLogVersion.value; // localStorage no es reactivo
  const slugs = [...new Set([...getRecentExercises(auth.user?.id), ...offered.value])].slice(0, props.max);
  // El elegido se ve siempre.
  if (slugs.includes(props.modelValue)) return slugs;
  return [...slugs.slice(0, props.max - 1), props.modelValue];
});

const searching = ref(false);
const editing = ref(false);
const choose = (slug) => {
  searching.value = false;
  emit('update:modelValue', slug);
};
</script>

<style scoped>
.exercise {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px 4px;
  border: 1px solid var(--os-line);
  border-radius: var(--os-radius);
  background: var(--os-panel-raised);
  color: var(--os-text);
  font: 500 0.75rem / 1.2 var(--os-font-body);
  overflow-wrap: anywhere;
  touch-action: manipulation;
  transition: background-color var(--os-dur-fast) var(--os-ease), border-color var(--os-dur-fast) var(--os-ease);
}
.exercise:hover { border-color: var(--os-line-strong); }
.exercise[aria-pressed='true'] { border-color: var(--os-blue); background: color-mix(in srgb, var(--os-blue) 16%, var(--os-panel)); }
</style>
