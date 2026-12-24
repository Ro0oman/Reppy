<template>
  <EmptyState v-if="failed" :icon="CloudOff" :title="i18n.t('adm_load_failed')">
    <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
  </EmptyState>
  <div v-else-if="!data" class="grid grid-cols-2 gap-3 lg:grid-cols-4" role="status" :aria-label="i18n.t('profile_loading')">
    <div v-for="n in 4" :key="n" class="os-card h-28 animate-pulse"></div>
  </div>

  <template v-else>
    <section>
      <h2 class="os-section">{{ i18n.t('adm_recent') }}</h2>
      <p class="text-sm text-muted">{{ i18n.t('adm_recent_hint') }}</p>
      <dl class="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div v-for="figure in recent" :key="figure.key" class="os-card p-4">
          <dt class="text-sm text-muted">{{ i18n.t(`adm_recent_${figure.key}`) }}</dt>
          <dd class="mt-1 text-2xl font-semibold text-foreground">{{ i18n.n(figure.now, 0) }}</dd>
          <dd class="mt-1 flex items-center gap-1 text-sm text-muted">
            <component :is="figure.icon" class="h-4 w-4 shrink-0" :class="figure.color" />{{ figure.change }}
          </dd>
        </div>
      </dl>
    </section>

    <div class="grid gap-3 lg:grid-cols-2">
      <DailyBars :title="i18n.t('adm_daily_active')" :days="data.daily" field="active" />
      <DailyBars :title="i18n.t('adm_daily_signups')" :days="data.daily" field="signups" />
    </div>

    <section class="os-card p-4 sm:p-5">
      <h2 class="os-section">{{ i18n.t('adm_funnel') }}</h2>
      <ol class="mt-4 space-y-4">
        <li v-for="step in funnel" :key="step.key">
          <p class="flex items-baseline justify-between gap-3">
            <span class="text-foreground">{{ i18n.t(`adm_funnel_${step.key}`) }}</span>
            <span class="shrink-0 tabular-nums text-muted"><b class="font-semibold text-foreground">{{ i18n.n(step.value, 0) }}</b> · {{ i18n.pct(step.percent, 0) }}</span>
          </p>
          <div class="os-minibar mt-2"><i :style="{ width: `${step.percent}%` }"></i></div>
        </li>
      </ol>
    </section>

    <section class="os-card p-4 sm:p-5">
      <h2 class="os-section">{{ i18n.t('adm_retention') }}</h2>
      <dl class="mt-3 grid gap-4 sm:grid-cols-2">
        <div v-for="period in ['d1', 'd7']" :key="period">
          <dt class="text-foreground">{{ i18n.t(`adm_retention_${period}`) }}</dt>
          <dd class="mt-1 text-3xl font-semibold text-foreground">{{ i18n.pct(data.retention[`${period}_rate`], 0) }}</dd>
          <dd class="text-sm text-muted">{{ i18n.t('adm_retention_of', { n: i18n.n(data.retention[`${period}_retained`], 0), total: i18n.n(data.retention[`${period}_cohort`], 0) }) }}</dd>
        </div>
      </dl>
    </section>

    <details class="os-card">
      <summary class="cursor-pointer p-4 font-medium text-foreground">{{ i18n.t('adm_table') }}</summary>
      <table class="w-full text-sm tabular-nums">
        <thead><tr class="text-left text-muted">
          <th scope="col" class="px-4 py-2 font-normal">{{ i18n.t('adm_day') }}</th>
          <th scope="col" class="px-4 py-2 text-right font-normal">{{ i18n.t('adm_daily_active') }}</th>
          <th scope="col" class="px-4 py-2 text-right font-normal">{{ i18n.t('adm_recent_signups') }}</th>
        </tr></thead>
        <tbody class="os-rows">
          <tr v-for="day in [...data.daily].reverse()" :key="day.day" class="border-t border-[var(--os-line)] text-foreground">
            <th scope="row" class="px-4 py-2 text-left font-normal">{{ dayLabel(day.day, i18n.locale) }}</th>
            <td class="px-4 py-2 text-right">{{ i18n.n(day.active, 0) }}</td>
            <td class="px-4 py-2 text-right">{{ i18n.n(day.signups, 0) }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </template>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import { ArrowDown, ArrowUp, CloudOff, Minus } from 'lucide-vue-next';
import DailyBars, { dayLabel } from '@/components/admin/DailyBars.vue';
import EmptyState from '@/components/os/EmptyState.vue';
import { useI18nStore } from '@/stores/i18n';

// Cómo va la app: lo último, día a día, y hasta dónde llega quien se apunta.
const i18n = useI18nStore();
const data = ref(null);
const failed = ref(false);

const load = async () => {
  failed.value = false;
  try {
    data.value = (await axios.get('/api/admin/analytics')).data;
  } catch {
    failed.value = true;
  }
};
onMounted(load);

const recent = computed(() => ['active', 'reps', 'signups', 'missions'].map((key) => {
  const [now, previous] = [data.value.recent.now[key], data.value.recent.previous[key]];
  const diff = now - previous;
  const change = previous ? `${diff > 0 ? '+' : ''}${i18n.pct((diff / previous) * 100, 0)}` : i18n.t('adm_no_previous');
  if (!diff) return { key, now, change: i18n.t('adm_same'), icon: Minus, color: '' };
  return { key, now, change, icon: diff > 0 ? ArrowUp : ArrowDown, color: diff > 0 ? 'text-[var(--os-success)]' : 'text-[var(--os-danger)]' };
}));

const funnel = computed(() => {
  const { signups, activated, mission_claimed: missions, d1_returned: returned } = data.value.funnel;
  return [['signups', signups], ['first', activated], ['mission', missions], ['return', returned]]
    .map(([key, value]) => ({ key, value, percent: signups ? (value / signups) * 100 : 0 }));
});
</script>
