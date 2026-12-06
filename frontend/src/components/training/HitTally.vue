<template>
  <div class="flex min-h-[28px] items-center gap-3">
    <template v-if="hits.length">
      <span class="shrink-0 text-xs text-muted">{{ i18n.t('hits_today', { n: hits.length }) }}</span>
      <!-- Marcas de tiza: de cinco en cinco -->
      <div class="no-scrollbar flex flex-1 items-center gap-3 overflow-x-auto" :aria-label="summary" role="img">
        <svg v-for="(group, g) in groups" :key="g" viewBox="0 0 34 24" class="h-6 w-8 shrink-0 text-primary-500">
          <line v-for="(hit, i) in group.slice(0, 4)" :key="i" :x1="5 + i * 7" y1="3" :x2="4 + i * 7" y2="21" class="stroke">
            <title>{{ describe(hit) }}</title>
          </line>
          <line v-if="group.length === 5" x1="1" y1="17" x2="33" y2="6" class="stroke"><title>{{ describe(group[4]) }}</title></line>
        </svg>
      </div>
      <span v-if="damage" class="shrink-0 text-xs font-bold tabular-nums" style="color: #ff6b57">−{{ number(damage) }}</span>
    </template>
    <span v-else-if="firstPending" class="text-xs font-semibold text-emerald-500">{{ i18n.t('hits_first_pending') }}</span>
    <span v-else class="text-xs text-muted">{{ i18n.t('hits_none_here') }}</span>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { getTodayHits, lastLogVersion } from '@/utils/lastLog';
import { formatDuration } from '@/utils/duration';

// firstPending: hoy todavía no hay nada registrado (en ningún dispositivo).
defineProps({ firstPending: { type: Boolean, default: false } });

const authStore = useAuthStore();
const i18n = useI18nStore();
const { isTimed, nameOf } = useExerciseUnits();

const hits = computed(() => {
  lastLogVersion.value; // localStorage no es reactivo
  return getTodayHits(authStore.user?.id);
});
const groups = computed(() => Array.from({ length: Math.ceil(hits.value.length / 5) }, (_, i) => hits.value.slice(i * 5, i * 5 + 5)));
const damage = computed(() => hits.value.reduce((sum, h) => sum + (h.damage || 0), 0));
const number = (v) => Math.round(v).toLocaleString(i18n.locale === 'es' ? 'es-ES' : 'en-GB');
const describe = (h) => `${isTimed(h.exerciseType) ? formatDuration(h.count) : h.count} ${nameOf(h.exerciseType)}`;
const summary = computed(() => hits.value.map(describe).join(', '));
</script>

<style scoped>
.stroke { stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; }
</style>
