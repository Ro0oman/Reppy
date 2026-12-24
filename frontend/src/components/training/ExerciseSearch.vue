<template>
  <div class="os-card p-2">
    <input ref="input" v-model="query" type="search" class="os-field" :placeholder="i18n.t('picker_search_placeholder')" :aria-label="i18n.t('picker_search_placeholder')" />
    <ul class="mt-1 max-h-56 overflow-y-auto overscroll-contain">
      <li v-for="result in results" :key="result.slug">
        <button type="button" class="flex min-h-[48px] w-full items-center gap-3 rounded-lg px-2 text-left text-foreground hover:bg-[var(--os-panel-raised)]" @click="emit('pick', result.slug)">
          <ExerciseSigil :exercise="result.slug" :size="32" />
          <span class="min-w-0 flex-1 truncate">{{ result.name }}</span>
          <span v-if="isTimed(result.slug)" class="shrink-0 text-sm text-muted">{{ i18n.t('feed_duration') }}</span>
        </button>
      </li>
      <li v-if="!results.length" class="px-2 py-3 text-sm text-muted">{{ i18n.t('picker_no_results') }}</li>
    </ul>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useI18nStore } from '@/stores/i18n';

// Buscador sobre todo el catálogo de ejercicios.
const emit = defineEmits(['pick']);
const i18n = useI18nStore();
const { findExercises, isTimed, reload } = useExerciseUnits();

const query = ref('');
const input = ref(null);
const results = computed(() => findExercises(query.value).slice(0, 30));

onMounted(() => {
  reload(); // incluye los recién creados
  input.value?.focus();
});
</script>
