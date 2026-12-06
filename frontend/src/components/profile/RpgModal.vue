<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[95] flex items-end justify-center bg-black/70 sm:items-center sm:p-4" @click.self="$emit('close')" @keydown.esc="$emit('close')">
      <div class="sheet max-h-[92vh] w-full max-w-lg overflow-y-auto p-5" role="dialog" aria-modal="true" :aria-label="i18n.t('profile_rpg_title')">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h2 class="text-xl font-bold text-foreground">{{ i18n.t('profile_rpg_title') }}</h2>
            <p class="text-sm font-semibold" style="color: var(--os-gold)">{{ user.title_name || i18n.t('title_dynamic_' + user.title_dynamic) }} · {{ i18n.t('comp_level_short') }} {{ user.current_level || 1 }}</p>
          </div>
          <button ref="closeButton" type="button" class="icon" :aria-label="i18n.t('inv_close')" @click="$emit('close')"><X class="h-5 w-5" /></button>
        </div>

        <dl class="mt-4 grid grid-cols-2 gap-2">
          <div v-for="item in totals" :key="item.label" class="tile">
            <dt class="text-xs text-muted">{{ item.label }}</dt>
            <dd class="text-lg font-semibold tabular-nums text-foreground">{{ item.value }}</dd>
          </div>
        </dl>

        <ul class="mt-4 space-y-1">
          <li v-for="attr in attributes" :key="attr.key">
            <button type="button" class="row" @click="$emit('select', attr.key)">
              <span class="w-6 text-center text-lg">{{ attr.icon }}</span>
              <span class="min-w-0 flex-1">
                <span class="flex items-baseline justify-between gap-2">
                  <span class="text-sm font-bold text-foreground">{{ attr.key }} · {{ i18n.t('comp_level_short') }} {{ attr.lvl }}<span v-if="attr.bonus > 0" class="ml-2 text-primary-500">+{{ attr.bonus }}</span></span>
                  <span class="text-xs tabular-nums text-muted">{{ attr.xpIntoLevel }} / {{ attr.xpForNext }} XP</span>
                </span>
                <span class="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-foreground/10">
                  <span class="block h-full rounded-full" :class="attr.barColor" :style="{ width: Math.min(100, (attr.xpIntoLevel / attr.xpForNext) * 100) + '%' }"></span>
                </span>
              </span>
              <ChevronRight class="h-4 w-4 shrink-0 text-muted" />
            </button>
          </li>
        </ul>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { ChevronRight, X } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';

const props = defineProps({
  user: { type: Object, required: true },
  stats: { type: Object, required: true },
  attributes: { type: Array, required: true },
});
defineEmits(['close', 'select']);

const i18n = useI18nStore();
const closeButton = ref(null);
const number = (v) => Math.round(Number(v) || 0).toLocaleString(i18n.locale === 'es' ? 'es-ES' : 'en-GB');
const totals = computed(() => [
  { label: i18n.t('profile_total_xp'), value: number(props.stats.totalXP ?? props.user.total_xp) },
  { label: i18n.t('profile_streak'), value: number(props.stats.streak) },
  { label: i18n.t('session_reps'), value: number(props.stats.totalReps) },
  { label: i18n.t('profile_tonnage'), value: `${((props.stats.totalVolume || 0) / 1000).toFixed(1)} t` },
]);

onMounted(() => { document.body.style.overflow = 'hidden'; closeButton.value?.focus(); });
onUnmounted(() => { document.body.style.overflow = ''; });
</script>

<style scoped>
.sheet { border-radius: var(--os-radius-sheet) var(--os-radius-sheet) 0 0; border: 1px solid hsl(var(--border)); background: hsl(var(--surface)); }
@media (min-width: 640px) { .sheet { border-radius: var(--os-radius-sheet); } }
.icon { display: grid; height: 40px; width: 40px; flex: none; place-items: center; border-radius: var(--os-radius); color: hsl(var(--muted)); }
.tile { border-radius: var(--os-radius); background: var(--os-panel-raised); padding: 0.6rem 0.75rem; }
.row { display: flex; width: 100%; min-height: 52px; align-items: center; gap: 0.75rem; border-radius: var(--os-radius); padding: 0.25rem 0.5rem; text-align: left; }
.row:hover { background: hsla(var(--foreground) / 0.05); }
</style>
