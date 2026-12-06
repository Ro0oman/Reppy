<template>
  <div class="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
    <section class="panel min-w-0 p-4 sm:p-5">
      <h2 class="text-base font-semibold text-foreground">{{ i18n.t('profile_stats') }}</h2>
      <div class="no-scrollbar mt-3 flex gap-4 overflow-x-auto border-b border-border">
        <button v-for="tab in tabs" :key="tab.id" type="button" :aria-pressed="metric === tab.id"
          class="min-h-[40px] shrink-0 whitespace-nowrap border-b-2 text-sm font-semibold"
          :class="metric === tab.id ? 'border-primary-500 text-primary-500' : 'border-transparent text-muted'"
          @click="metric = tab.id; active = null">{{ tab.label }}</button>
      </div>

      <!-- Series semanales: repeticiones, duración y daño -->
      <template v-if="isWeekly">
        <p class="mt-4">
          <span class="text-2xl font-bold tabular-nums text-foreground">{{ format(shown.value) }}</span>
          <span class="ml-2 text-sm text-muted">{{ active === null ? i18n.t('profile_this_week') : i18n.t('profile_week_of', { date: shown.label }) }}</span>
        </p>
        <div class="mt-8 flex h-36 items-end gap-1.5" @mouseleave="active = null">
          <button v-for="(week, i) in weeks" :key="week.key" type="button" class="relative flex h-full flex-1 items-end"
            :aria-label="`${week.label}: ${format(week.value)}`"
            @mouseenter="active = i" @focus="active = i" @blur="active = null" @click="active = i">
            <span class="block w-full rounded-t bg-primary-500" :style="{ height: barHeight(week.value), opacity: week.value ? (active === null || active === i ? 1 : 0.45) : 0.25 }"></span>
            <span v-if="active === i" class="tip" :class="tipSide(i, 12)" :style="{ bottom: `calc(${barHeight(week.value)} + 6px)` }">
              <strong>{{ format(week.value) }}</strong>
              <span>{{ week.label }}</span>
            </span>
          </button>
        </div>
        <div class="mt-2 flex justify-between text-xs text-muted">
          <span>{{ weeks[0].label }}</span><span>{{ weeks[6].label }}</span><span>{{ weeks[11].label }}</span>
        </div>
        <p v-if="metric === 'time'" class="mt-3 text-xs text-muted">{{ i18n.t('profile_duration_note') }}</p>
      </template>

      <!-- Repartos del daño en las mismas 12 semanas -->
      <template v-else>
        <p class="mt-4">
          <span class="text-2xl font-bold tabular-nums text-foreground">{{ number(split.total) }}</span>
          <span class="ml-2 text-sm text-muted">{{ i18n.t('profile_damage_12w') }}</span>
        </p>
        <ul v-if="split.rows.length" class="mt-4 space-y-3">
          <li v-for="row in split.rows" :key="row.key" :title="`${row.label}: ${number(row.value)}`">
            <div class="flex items-baseline justify-between gap-3 text-sm">
              <span class="min-w-0 truncate text-foreground">{{ row.label }}</span>
              <span class="shrink-0 tabular-nums text-muted">{{ number(row.value) }} · {{ row.pct }}%</span>
            </div>
            <div class="mt-1 h-2 overflow-hidden rounded-full bg-foreground/10">
              <div class="h-full rounded-full bg-primary-500" :style="{ width: row.pct + '%' }"></div>
            </div>
          </li>
        </ul>
        <p v-else class="mt-4 text-sm text-muted">{{ i18n.t('profile_no_damage') }}</p>
        <template v-if="metric === 'types'">
          <p class="mt-4 text-sm text-foreground">{{ i18n.t('profile_crit_days', { n: critDays }) }}</p>
          <p class="mt-1 text-xs text-muted">{{ i18n.t('profile_types_note') }}</p>
        </template>
      </template>
    </section>

    <section class="panel p-4 sm:p-5">
      <h2 class="text-base font-semibold text-foreground">{{ i18n.t('profile_calendar') }}</h2>
      <div class="mt-3 flex items-center justify-between">
        <button type="button" class="nav-btn" :aria-label="i18n.t('profile_prev_month')" @click="offset--; day = null"><ChevronLeft class="h-4 w-4" /></button>
        <span class="text-sm text-foreground">{{ monthLabel }}</span>
        <button type="button" class="nav-btn" :aria-label="i18n.t('profile_next_month')" :disabled="offset >= 0" @click="offset++; day = null"><ChevronRight class="h-4 w-4" /></button>
      </div>
      <div class="mt-3 grid grid-cols-7 gap-y-1 text-center text-sm" @mouseleave="day = null">
        <span v-for="(name, i) in weekdays" :key="'w' + i" class="pb-1 text-xs text-muted">{{ name }}</span>
        <div v-for="(d, i) in days" :key="d.key" class="relative flex justify-center">
          <button type="button" class="grid h-9 w-9 place-items-center rounded-full tabular-nums"
            :class="[d.trained ? 'bg-primary-500 font-semibold text-white' : d.inMonth ? 'text-foreground' : 'text-muted opacity-50', d.today && !d.trained ? 'ring-1 ring-primary-500' : '']"
            :aria-label="`${d.title}: ${d.lines.join(', ')}`"
            @mouseenter="day = d.key" @focus="day = d.key" @blur="day = null" @click="day = d.key">
            {{ d.number }}
          </button>
          <span v-if="day === d.key" class="tip bottom-full mb-1" :class="tipSide(i % 7, 7)">
            <strong>{{ d.title }}</strong>
            <span v-for="line in d.lines" :key="line">{{ line }}</span>
          </span>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { exerciseSeconds, formatDuration } from '@/utils/duration';

const props = defineProps({
  // Una fila por día y ejercicio: count, unit y el daño registrado.
  heatmap: { type: Array, default: () => [] },
});

const i18n = useI18nStore();
const locale = computed(() => i18n.locale === 'es' ? 'es-ES' : 'en-GB');
const metric = ref('reps');
const active = ref(null);
const day = ref(null);
const offset = ref(0);
const tabs = computed(() => [
  { id: 'reps', label: i18n.t('session_reps') },
  { id: 'time', label: i18n.t('feed_duration') },
  { id: 'damage', label: i18n.t('ui_dmg') },
  { id: 'types', label: i18n.t('profile_tab_types') },
  { id: 'exercises', label: i18n.t('profile_tab_exercises') },
]);
const isWeekly = computed(() => ['reps', 'time', 'damage'].includes(metric.value));

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
const number = (v) => Math.round(v).toLocaleString(locale.value);
const shortDate = (d) => d.toLocaleDateString(locale.value, { day: 'numeric', month: 'short' });

// Los segundos de un ejercicio por tiempo no son repeticiones.
const VALUE = {
  reps: (r) => r.unit === 'seconds' ? 0 : Number(r.count),
  time: (r) => exerciseSeconds(r),
  damage: (r) => Number(r.damage || 0),
};

const byDate = computed(() => {
  const map = new Map();
  for (const row of props.heatmap) {
    if (!map.has(row.date)) map.set(row.date, []);
    map.get(row.date).push(row);
  }
  return map;
});
const sum = (rows, kind) => rows.reduce((total, r) => total + VALUE[kind](r), 0);

// Últimas 12 semanas, de lunes a domingo; la última es la actual.
const firstMonday = () => addDays(monday(new Date()), -77);
const weeks = computed(() => Array.from({ length: 12 }, (_, i) => {
  const start = addDays(firstMonday(), i * 7);
  const rows = Array.from({ length: 7 }, (_, d) => byDate.value.get(iso(addDays(start, d))) || []).flat();
  return { key: iso(start), label: shortDate(start), value: isWeekly.value ? sum(rows, metric.value) : 0 };
}));
const shown = computed(() => weeks.value[active.value ?? 11]);
const max = computed(() => Math.max(1, ...weeks.value.map(w => w.value)));
const barHeight = (value) => value ? `${Math.max(4, (value / max.value) * 100)}%` : '2px';
const format = (v) => metric.value === 'time' ? formatDuration(v) : number(v);
const tipSide = (i, total) => i < total / 4 ? 'left-0' : i >= total * 0.75 ? 'right-0' : 'left-1/2 -translate-x-1/2';

const recent = computed(() => {
  const from = iso(firstMonday());
  return props.heatmap.filter(r => r.date >= from);
});
const critDays = computed(() => new Set(recent.value.filter(r => r.crit).map(r => r.date)).size);

const exerciseName = (r) => {
  const key = r.title_key || r.exercise_type;
  if (/^hevy_/i.test(key)) return i18n.t('ex_imported_generic');
  if (key.startsWith('ex_')) return i18n.t(key);
  return r.title_key ? r.title_key : i18n.t(key);
};

const split = computed(() => {
  let entries;
  if (metric.value === 'types') {
    const add = (field) => recent.value.reduce((t, r) => t + Number(r[field] || 0), 0);
    entries = [
      ['base', i18n.t('profile_dmg_base'), add('base')],
      ['gear', i18n.t('profile_dmg_gear'), add('gear')],
      ['buff', i18n.t('profile_dmg_buff'), add('buff')],
    ];
  } else {
    const map = new Map();
    for (const r of recent.value) {
      const entry = map.get(r.exercise_type) || [r.exercise_type, exerciseName(r), 0];
      entry[2] += VALUE.damage(r);
      map.set(r.exercise_type, entry);
    }
    entries = [...map.values()].sort((a, b) => b[2] - a[2]);
  }
  const total = entries.reduce((t, e) => t + e[2], 0);
  const rows = total
    ? entries.filter(e => e[2] > 0).slice(0, 6).map(([key, label, value]) => ({ key, label, value, pct: Math.round((value / total) * 100) }))
    : [];
  return { total, rows };
});

const month = computed(() => new Date(new Date().getFullYear(), new Date().getMonth() + offset.value, 1));
const monthLabel = computed(() => month.value.toLocaleDateString(locale.value, { month: 'long', year: 'numeric' }));
const weekdays = computed(() => Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale.value, { weekday: 'narrow' })));
const dayLines = (rows) => {
  if (!rows.length) return [i18n.t('profile_rest_day')];
  const reps = sum(rows, 'reps');
  const damage = sum(rows, 'damage');
  return [
    reps ? `${number(reps)} ${i18n.t('session_reps').toLowerCase()}` : null,
    `${i18n.t('feed_duration')}: ${formatDuration(sum(rows, 'time'))}`,
    damage ? `${i18n.t('ui_dmg')}: ${number(damage)}` : null,
  ].filter(Boolean);
};
const days = computed(() => {
  const start = monday(month.value);
  const end = new Date(month.value.getFullYear(), month.value.getMonth() + 1, 0);
  const count = Math.ceil((((month.value.getDay() + 6) % 7) + end.getDate()) / 7) * 7;
  return Array.from({ length: count }, (_, i) => {
    const d = addDays(start, i);
    const key = iso(d);
    const inMonth = d.getMonth() === month.value.getMonth();
    const rows = byDate.value.get(key) || [];
    return { key, number: d.getDate(), inMonth, trained: inMonth && rows.length > 0, today: key === iso(new Date()), title: shortDate(d), lines: dayLines(rows) };
  });
});
</script>

<style scoped>
.panel { border-radius: var(--os-radius-card); border: 1px solid hsl(var(--border)); background: hsl(var(--surface)); }
.nav-btn { display: grid; height: 36px; width: 36px; place-items: center; border-radius: 9999px; background: var(--os-panel-raised); color: hsl(var(--foreground)); }
.nav-btn:disabled { opacity: 0.35; }
.tip {
  position: absolute; z-index: 20; display: flex; flex-direction: column; gap: 2px; pointer-events: none;
  white-space: nowrap; text-align: left; border-radius: var(--os-radius); border: 1px solid var(--os-line-strong);
  background: var(--os-panel-raised); padding: 6px 10px; font-size: 0.75rem; font-weight: 400; color: hsl(var(--foreground));
}
.tip strong { font-weight: 700; }
</style>
