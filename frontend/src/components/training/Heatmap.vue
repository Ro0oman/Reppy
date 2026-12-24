<template>
  <div>
    <div class="flex items-center justify-between gap-2">
      <button type="button" class="os-iconbtn" :aria-label="i18n.t('profile_prev_month')" @click="move(-1)"><ChevronLeft class="h-5 w-5" /></button>
      <p class="text-center" aria-live="polite">
        <span class="block font-medium text-foreground first-letter:uppercase">{{ monthLabel }}</span>
        <span class="block text-sm text-muted">{{ i18n.tn('reps_count', monthReps) }}</span>
      </p>
      <button type="button" class="os-iconbtn" :aria-label="i18n.t('profile_next_month')" :disabled="offset >= 0" @click="move(1)"><ChevronRight class="h-5 w-5" /></button>
    </div>

    <div class="mt-3 grid grid-cols-7 gap-1 text-center">
      <span v-for="(name, i) in weekdays" :key="i" class="pb-1 text-xs text-muted">{{ name }}</span>
      <span v-for="n in blanks" :key="`b${n}`"></span>
      <button v-for="day in days" :key="day.date" type="button" class="day" :class="[`day--${day.level}`, { 'is-today': day.date === today, 'is-on': day.date === selected }]"
        :disabled="!day.rows.length" :aria-pressed="day.date === selected" :aria-label="`${dayLabel(day.date)}: ${i18n.tn('reps_count', day.reps)}`" @click="selected = day.date === selected ? '' : day.date">
        {{ day.number }}
      </button>
    </div>

    <div v-if="detail" class="mt-3 rounded-lg bg-[var(--os-panel-raised)] px-4 py-3">
      <p class="font-medium text-foreground first-letter:uppercase">{{ dayLabel(detail.date) }}</p>
      <dl class="mt-1 text-sm">
        <div v-for="row in detail.rows" :key="row.exercise_type" class="flex justify-between gap-3 py-1">
          <dt class="min-w-0 truncate text-muted">{{ exerciseName(i18n.t, row.title_key, row.exercise_type) }}</dt>
          <dd class="os-num shrink-0 text-foreground">{{ row.unit === 'seconds' ? formatDuration(row.count) : i18n.tn('reps_count', Number(row.count)) }}</dd>
        </div>
      </dl>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { getLocalDateString } from '@/utils/dateUtils';
import { formatDuration } from '@/utils/duration';
import { exerciseName } from '@/utils/exerciseName';

// Calendario de un mes: cuanto más azul, más repeticiones ese día. Al tocar un día, qué se hizo.
const props = defineProps({
  // Una fila por día y ejercicio: { date, exercise_type, title_key, count, unit }
  data: { type: Array, default: () => [] },
});
const i18n = useI18nStore();
const today = getLocalDateString();
const offset = ref(0); // meses desde el actual
const selected = ref('');

const locale = computed(() => (i18n.locale === 'en' ? 'en-GB' : 'es-ES'));
const month = computed(() => new Date(new Date().getFullYear(), new Date().getMonth() + offset.value, 1));
const monthLabel = computed(() => month.value.toLocaleDateString(locale.value, { month: 'long', year: 'numeric' }));
const weekdays = computed(() => Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale.value, { weekday: 'narrow' })));
const blanks = computed(() => (month.value.getDay() + 6) % 7); // la semana empieza en lunes
const dayLabel = (date) => new Date(`${date}T00:00`).toLocaleDateString(locale.value, { weekday: 'long', day: 'numeric', month: 'long' });

// Los segundos de un ejercicio por tiempo no son repeticiones: el día cuenta, pero no suman.
const byDate = computed(() => {
  const map = {};
  for (const row of props.data) {
    const day = (map[row.date] ||= { rows: [], reps: 0 });
    day.rows.push(row);
    if (row.unit !== 'seconds') day.reps += Number(row.count);
  }
  return map;
});
// El color se mide con el mejor día de lo que se está viendo.
const best = computed(() => Math.max(1, ...Object.values(byDate.value).map((day) => day.reps)));
const days = computed(() => {
  const count = new Date(month.value.getFullYear(), month.value.getMonth() + 1, 0).getDate();
  return Array.from({ length: count }, (_, i) => {
    const date = getLocalDateString(new Date(month.value.getFullYear(), month.value.getMonth(), i + 1));
    const { rows = [], reps = 0 } = byDate.value[date] || {};
    return { date, number: i + 1, rows, reps, level: rows.length ? Math.max(1, Math.ceil((reps / best.value) * 4)) : 0 };
  });
});
const monthReps = computed(() => days.value.reduce((total, day) => total + day.reps, 0));
const detail = computed(() => days.value.find((day) => day.date === selected.value && day.rows.length));
const move = (by) => { offset.value += by; selected.value = ''; };
</script>

<style scoped>
.day { display: grid; aspect-ratio: 1; max-height: 3rem; place-items: center; border-radius: var(--os-radius); font-size: 0.875rem; font-variant-numeric: tabular-nums; color: var(--os-muted); }
.day--1 { background: color-mix(in srgb, var(--os-blue) 22%, transparent); color: var(--os-text); }
.day--2 { background: color-mix(in srgb, var(--os-blue) 42%, transparent); color: var(--os-text); }
.day--3 { background: color-mix(in srgb, var(--os-blue) 68%, transparent); color: #fff; }
.day--4 { background: var(--os-blue); color: #fff; }
.day.is-today { box-shadow: inset 0 0 0 1px var(--os-blue); }
.day.is-on { box-shadow: 0 0 0 2px var(--os-panel), 0 0 0 4px var(--os-text); }
</style>
