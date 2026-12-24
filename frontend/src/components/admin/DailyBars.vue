<template>
  <section class="os-card min-w-0 p-4 sm:p-5">
    <h2 class="os-section">{{ title }}</h2>
    <p class="mt-1">
      <span class="text-2xl font-semibold text-foreground">{{ i18n.n(shown[field], 0) }}</span>
      <span class="ml-2 text-sm text-muted">{{ picked === null ? i18n.t('adm_today') : dayLabel(shown.day, i18n.locale) }}</span>
    </p>

    <div class="mt-5 flex gap-2">
      <div class="flex h-32 flex-col justify-between text-right text-xs tabular-nums text-muted" aria-hidden="true"><span class="-mt-2">{{ i18n.n(top, 0) }}</span><span class="-mb-2">0</span></div>
      <div class="flex h-32 min-w-0 flex-1 items-stretch border-b border-t border-[var(--os-line)]" @mouseleave="picked = null">
        <button v-for="(day, i) in days" :key="day.day" type="button" class="bar" :class="{ 'bar--dim': picked !== null && picked !== i }"
          :aria-label="`${dayLabel(day.day, i18n.locale)}: ${i18n.n(day[field], 0)}`"
          @mouseenter="picked = i" @focus="picked = i" @blur="picked = null" @click="picked = i">
          <i :style="{ height: `${(day[field] / top) * 100}%` }"></i>
        </button>
      </div>
    </div>
    <p class="mt-3 flex justify-between pl-6 text-xs text-muted" aria-hidden="true"><span>{{ dayLabel(days[0].day, i18n.locale) }}</span><span>{{ i18n.t('adm_today') }}</span></p>
  </section>
</template>

<script>
/** «lun, 21 dic» */
export const dayLabel = (day, locale) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(locale === 'es' ? 'es-ES' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
</script>

<script setup>
import { computed, ref } from 'vue';
import { useI18nStore } from '@/stores/i18n';

// Una barra por día. La cifra de arriba es la de hoy, o la del día que se toque.
const props = defineProps({
  title: { type: String, required: true },
  days: { type: Array, required: true }, // [{ day: 'YYYY-MM-DD', … }], el último es hoy
  field: { type: String, required: true },
});
const i18n = useI18nStore();
const picked = ref(null);
const shown = computed(() => props.days[picked.value ?? props.days.length - 1]);

// El tope de la escala, redondeado hacia arriba a 1, 2 o 5 por una potencia de diez.
const top = computed(() => {
  const max = Math.max(1, ...props.days.map((day) => day[props.field]));
  const unit = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((step) => step * unit).find((step) => step >= max);
});
</script>

<style scoped>
/* Se toca toda la columna; la barra se dibuja más estrecha dentro */
.bar { display: flex; min-width: 0; flex: 1; align-items: flex-end; justify-content: center; }
.bar i { display: block; width: calc(100% - 4px); max-width: 24px; border-radius: 4px 4px 0 0; background: var(--os-blue); transition: opacity var(--os-dur-fast) var(--os-ease); }
.bar--dim i { opacity: 0.45; }
.bar:focus-visible { outline-offset: -2px; }
</style>
