<template>
  <section v-if="insight" class="os-card p-4 sm:p-6">
    <p class="flex items-center gap-1.5 text-sm text-muted"><Lock class="h-3.5 w-3.5" />{{ i18n.t('insight_private') }}</p>
    <h3 class="mt-1 text-lg font-semibold leading-snug text-foreground">{{ i18n.t(`insight_${insight.insightType}`, { exercise: nameOf(insight.exerciseType) }) }}</h3>
    <dl class="mt-3 flex flex-wrap gap-x-8 gap-y-3">
      <div v-for="figure in figures" :key="figure.label">
        <dt class="text-xs text-muted">{{ figure.label }}</dt>
        <dd class="mt-0.5 text-base font-semibold tabular-nums text-foreground">{{ i18n.n(figure.value) }}</dd>
      </div>
    </dl>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import { Lock } from 'lucide-vue-next';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useI18nStore } from '@/stores/i18n';

// Tu último ejercicio comparado con los tuyos anteriores. Solo lo ve su dueño.
const i18n = useI18nStore();
const { nameOf } = useExerciseUnits();
const insight = ref(null);

const figures = computed(() => {
  const { count, date, averageCount, previousBest, historyCount, insightType } = insight.value;
  const [year, month, day] = date.split('-').map(Number);
  const when = new Date(year, month - 1, day).toLocaleDateString(i18n.locale === 'es' ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'long' });
  return [
    { label: when, value: count },
    ...(historyCount ? [
      { label: i18n.t('insight_average'), value: averageCount },
      { label: i18n.t(insightType === 'record' ? 'insight_best_before' : 'insight_best'), value: previousBest },
    ] : []),
  ];
});

onMounted(async () => {
  try {
    insight.value = (await axios.get('/api/social-feed/personal-insight')).data;
  } catch (error) {
    console.error('[insight] load failed', error);
  }
});
</script>
