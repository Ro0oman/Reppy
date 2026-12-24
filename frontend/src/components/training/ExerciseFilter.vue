<template>
  <div class="os-filters" role="group" :aria-label="i18n.t('battle_exercise')">
    <button v-for="slug in shown" :key="slug" type="button" class="os-filter" :aria-pressed="slug === modelValue" @click="emit('update:modelValue', slug)">
      {{ slug === 'all' ? i18n.t('community_all') : nameOf(slug) }}
    </button>
    <button type="button" class="os-filter" @click="editing = true"><Star class="h-4 w-4" />{{ i18n.t('picker_favorites') }}</button>
    <FavoritesModal :is-open="editing" @close="editing = false" @saved="loadFavorites" />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Star } from 'lucide-vue-next';
import FavoritesModal from '@/components/modals/FavoritesModal.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useFavoriteExercises } from '@/composables/useFavoriteExercises';
import { useI18nStore } from '@/stores/i18n';

// Para ver una gráfica o una clasificación de un solo ejercicio, o de todos ('all').
const props = defineProps({ modelValue: { type: String, required: true } });
const emit = defineEmits(['update:modelValue']);
const i18n = useI18nStore();
const { nameOf } = useExerciseUnits();
const { offered, loadFavorites } = useFavoriteExercises();
const shown = computed(() => [...new Set(['all', ...offered.value, props.modelValue])]);
const editing = ref(false);
</script>
