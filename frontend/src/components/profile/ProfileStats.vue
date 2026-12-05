<template>
  <div class="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
    <section class="panel p-4 sm:p-5">
      <h2 class="text-base font-semibold text-foreground">{{ i18n.t('profile_stats') }}</h2>
      <div class="mt-3 flex gap-4 border-b border-border">
        <button v-for="tab in tabs" :key="tab.id" type="button" :aria-pressed="metric === tab.id"
          class="-mb-px min-h-[40px] border-b-2 text-sm font-semibold"
          :class="metric === tab.id ? 'border-primary-500 text-primary-500' : 'border-transparent text-muted'"
          @click="metric = tab.id">{{ tab.label }}</button>
      </div>
      <p class="mt-4">
        <span class="text-2xl font-bold tabular-nums text-foreground">{{ format(weeks[11].value) }}</span>
        <span class="ml-2 text-sm text-muted">{{ i18n.t('profile_this_week') }}</span>
      </p>
      <div class="mt-4 flex h-36 items-end gap-1.5">
        <div v-for="week in weeks" :key="week.key" class="flex h-full flex-1 items-end" :title="`${week.label}: ${format(week.value)}`">
          <div class="w-full rounded-t bg-primary-500" :style="{ height: week.value ? Math.max(4, (week.value / max) * 100) + '%' : '2px', opacity: week.value ? 1 : 0.25 }"></div>
        </div>
      </div>
      <div class="mt-2 flex justify-between text-xs text-muted">
        <span>{{ weeks[0].label }}</span><span>{{ weeks[6].label }}</span><span>{{ weeks[11].label }}</span>
      </div>
      <p v-if="metric === 'minutes' && !durations.length" class="mt-3 text-xs text-muted">{{ i18n.t('profile_no_duration') }}</p>
    </section>

    <section class="panel p-4 sm:p-5">
      <h2 class="text-base font-semibold text-foreground">{{ i18n.t('profile_calendar') }}</h2>
      <div class="mt-3 flex items-center justify-between">
        <button type="button" class="nav-btn" :aria-label="i18n.t('profile_prev_month')" @click="offset--"><ChevronLeft class="h-4 w-4" /></button>
        <span class="text-sm text-foreground">{{ monthLabel }}</span>
        <button type="button" class="nav-btn" :aria-label="i18n.t('profile_next_month')" :disabled="offset >= 0" @click="offset++"><ChevronRight class="h-4 w-4" /></button>
      </div>
      <div class="mt-3 grid grid-cols-7 gap-y-1 text-center text-sm">
        <span v-for="(name, i) in weekdays" :key="'w' + i" class="pb-1 text-xs text-muted">{{ name }}</span>
        <span v-for="day in days" :key="day.key" class="mx-auto grid h-8 w-8 place-items-center rounded-full tabular-nums"
          :class="[day.trained ? 'bg-primary-500 font-semibold text-white' : day.inMonth ? 'text-foreground' : 'text-muted opacity-50', day.today && !day.trained ? 'ring-1 ring-primary-500' : '']">
          {{ day.number }}
        </span>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';

const props = defineProps({
  heatmap: { type: Array, default: () => [] },
  durations: { type: Array, default: () => [] },
});

const i18n = useI18nStore();
const locale = computed(() => i18n.locale === 'es' ? 'es-ES' : 'en-GB');
const metric = ref('reps');
const offset = ref(0);
const tabs = computed(() => [
  { id: 'reps', label: i18n.t('session_reps') },
  { id: 'minutes', label: i18n.t('feed_duration') },
]);

// Ejercicios por tiempo: sus segundos no son repeticiones.
const TIMED = new Set(['plank', 'dead_hang']);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));

const totals = computed(() => {
  const map = new Map();
  const rows = metric.value === 'reps'
    ? props.heatmap.filter(r => !TIMED.has(r.exercise_type)).map(r => [r.date, Number(r.count)])
    : props.durations.map(r => [r.date, Number(r.minutes)]);
  for (const [date, value] of rows) map.set(date, (map.get(date) || 0) + value);
  return map;
});

// Últimas 12 semanas, de lunes a domingo; la última es la actual.
const weeks = computed(() => Array.from({ length: 12 }, (_, i) => {
  const start = addDays(monday(new Date()), (i - 11) * 7);
  let value = 0;
  for (let d = 0; d < 7; d++) value += totals.value.get(iso(addDays(start, d))) || 0;
  return { key: iso(start), value, label: start.toLocaleDateString(locale.value, { day: 'numeric', month: 'short' }) };
}));
const max = computed(() => Math.max(1, ...weeks.value.map(w => w.value)));
const format = (v) => {
  if (metric.value === 'reps') return v.toLocaleString(locale.value);
  return v < 60 ? `${v} min` : `${Math.floor(v / 60)} h ${v % 60} min`;
};

const month = computed(() => new Date(new Date().getFullYear(), new Date().getMonth() + offset.value, 1));
const monthLabel = computed(() => month.value.toLocaleDateString(locale.value, { month: 'long', year: 'numeric' }));
const weekdays = computed(() => Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale.value, { weekday: 'narrow' })));
const trainedDates = computed(() => new Set(props.heatmap.map(r => r.date)));
const days = computed(() => {
  const start = monday(month.value);
  const end = new Date(month.value.getFullYear(), month.value.getMonth() + 1, 0);
  const count = Math.ceil((((month.value.getDay() + 6) % 7) + end.getDate()) / 7) * 7;
  return Array.from({ length: count }, (_, i) => {
    const d = addDays(start, i);
    const key = iso(d);
    const inMonth = d.getMonth() === month.value.getMonth();
    return { key, number: d.getDate(), inMonth, trained: inMonth && trainedDates.value.has(key), today: key === iso(new Date()) };
  });
});
</script>

<style scoped>
.panel { border-radius: var(--os-radius-card); border: 1px solid hsl(var(--border)); background: hsl(var(--surface)); }
.nav-btn { display: grid; height: 36px; width: 36px; place-items: center; border-radius: 9999px; background: var(--os-panel-raised); color: hsl(var(--foreground)); }
.nav-btn:disabled { opacity: 0.35; }
</style>
