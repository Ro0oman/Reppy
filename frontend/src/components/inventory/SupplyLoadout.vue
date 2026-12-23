<template>
  <section class="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
    <!-- Ficha: resumen + secciones + vista previa -->
    <div class="min-w-0 space-y-3 lg:sticky lg:top-24">
      <div class="rounded-xl border border-border bg-surface p-3 sm:p-4">
        <div class="mb-3 flex items-baseline justify-between">
          <h2 class="text-base font-semibold text-foreground">{{ i18n.t('inv_view_stash') }}</h2>
          <span v-if="activeCount" class="text-xs text-emerald-500">{{ i18n.t('sup_active_count', { n: activeCount }) }}</span>
        </div>

        <button v-if="chestTotal > 0" type="button"
          class="mb-3 flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl bg-primary-500/10 px-3 py-2 text-left text-primary-500 active:scale-[0.99]"
          @click="emit('open-best')">
          <span class="flex items-center gap-3">
            <Sparkles class="h-5 w-5 shrink-0" />
            <span class="text-sm font-medium">{{ i18n.t('sup_chests_ready', { n: chestTotal }) }}</span>
          </span>
          <span class="text-sm font-semibold">{{ i18n.t('sup_open') }}</span>
        </button>

        <div class="grid grid-cols-2 gap-1.5 lg:grid-cols-1" role="tablist">
          <button v-for="s in sections" :key="s.id" type="button" role="tab" :aria-selected="section === s.id"
            class="flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-2 text-xs transition-colors lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-left"
            :class="section === s.id ? 'border-primary-500 bg-primary-500/10 text-primary-500' : 'border-border text-muted hover:text-foreground'"
            @click="pick(s.id)">
            <component :is="s.icon" class="h-5 w-5 shrink-0" />
            <span class="min-w-0">
              <span class="block truncate font-medium" :class="section === s.id ? '' : 'text-foreground'">{{ s.label }}</span>
              <span class="block truncate text-xs text-muted">{{ s.count }}</span>
            </span>
          </button>
        </div>
      </div>

      <div v-if="activeCount" class="rounded-xl border border-border bg-surface p-3 sm:p-4"><ActiveEffects /></div>

      <!-- Hoja inferior en móvil, tarjeta en escritorio -->
      <Teleport to="body" :disabled="isDesktop">
        <template v-if="preview">
        <div class="fixed inset-0 z-[75] bg-black/50 lg:hidden" @click="preview = null"></div>
        <div class="fixed inset-x-0 bottom-0 z-[80] rounded-t-2xl border border-border bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:static lg:z-auto lg:rounded-xl"
          role="dialog" :aria-label="preview.name">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="truncate text-base font-semibold text-foreground">{{ preview.name }}</h3>
              <p class="text-xs text-muted">{{ rarityLabel(preview.rarity) }} · x{{ preview.quantity || 1 }}</p>
            </div>
            <button type="button" class="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:text-foreground" :aria-label="i18n.t('inv_close')" @click="preview = null"><X class="h-5 w-5" /></button>
          </div>
          <p v-if="preview.description" class="mt-2 text-sm text-muted">{{ preview.description }}</p>
          <ul class="my-3 space-y-1.5 text-sm">
            <li v-for="row in effectRows(preview)" :key="row.label" class="flex items-center justify-between gap-3 rounded-lg bg-foreground/[0.05] px-3 py-2">
              <span class="text-muted">{{ row.label }}</span>
              <span class="tabular-nums text-foreground">{{ row.value }}</span>
            </li>
          </ul>
          <button type="button" class="h-12 w-full rounded-xl text-sm font-semibold active:scale-[0.99]"
            :class="isActive(preview) ? 'bg-foreground/[0.08] text-muted' : 'bg-primary-500 text-white'"
            @click="use(preview)">{{ isActive(preview) ? i18n.t('inv_already_active') : i18n.t(isRouletteTicket(preview) ? 'sup_spin' : 'sup_use') }}</button>
          <button type="button" class="mt-1 h-10 w-full text-sm text-muted" @click="preview = null">{{ i18n.t('gear_not_now') }}</button>
        </div>
      </template>
      </Teleport>
    </div>

    <!-- Lista de la sección elegida -->
    <div class="min-w-0">
      <template v-if="section === 'potions'">
        <ul v-if="potions.length" class="space-y-1.5">
          <li v-for="it in potions" :key="it.item_id || it.id">
            <button type="button" class="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border border-l-4 border-border bg-surface px-3 py-2 text-left transition-colors hover:bg-foreground/[0.04] active:bg-foreground/[0.07]"
              :class="[rarityBorderClass(it.rarity), preview && (preview.item_id || preview.id) === (it.item_id || it.id) ? 'ring-1 ring-primary-500' : '']" @click="preview = it">
              <div class="flex min-w-0 items-center gap-3">
                <ItemIcon :name="it.svg_key" :type="it.type" class-name="h-8 w-8 shrink-0 text-primary-500" />
                <div class="min-w-0">
                  <p class="truncate text-sm font-medium text-foreground">{{ it.name }}</p>
                  <p class="truncate text-xs text-muted">{{ effectLine(it) }}</p>
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-1.5">
                <span v-if="isActive(it)" class="rounded px-1.5 py-0.5 text-xs bg-emerald-500/15 text-emerald-500">{{ i18n.t('inv_already_active') }}</span>
                <span class="rounded-full bg-foreground/[0.08] px-2 py-0.5 text-xs font-medium tabular-nums text-foreground">x{{ it.quantity || 1 }}</span>
              </div>
            </button>
          </li>
        </ul>
        <p v-else class="rounded-xl border border-dashed border-border px-3 py-6 text-center text-sm text-muted">{{ i18n.t('sup_no_potions') }}</p>
      </template>

      <template v-else>
        <ul v-if="chests.length" class="space-y-1.5">
          <li v-for="c in chests" :key="c.id">
            <button type="button" class="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border border-l-4 bg-surface px-3 py-2 text-left transition-colors hover:bg-foreground/[0.04] active:bg-foreground/[0.07]"
              :class="chestBorder(c)" @click="c.open()">
              <div class="flex min-w-0 items-center gap-3">
                <component :is="c.icon" class="h-8 w-8 shrink-0" :class="c.iconClass" />
                <div class="min-w-0">
                  <p class="truncate text-sm font-medium text-foreground">{{ c.label }}</p>
                  <p class="truncate text-xs text-muted">{{ c.rarity }}</p>
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <span class="rounded-full bg-foreground/[0.08] px-2 py-0.5 text-xs font-medium tabular-nums text-foreground">x{{ c.count }}</span>
                <span class="text-sm font-semibold text-primary-500">{{ i18n.t('sup_open') }}</span>
              </div>
            </button>
          </li>
        </ul>
        <p v-else class="rounded-xl border border-dashed border-border px-3 py-6 text-center text-sm text-muted">{{ i18n.t('inv_no_chests') }}</p>
      </template>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { FlaskConical, Gift, Sparkles, X } from 'lucide-vue-next';
import ItemIcon from '@/components/ui/ItemIcon.vue';
import ActiveEffects from '@/components/ui/ActiveEffects.vue';
import { useI18nStore } from '@/stores/i18n';
import { normalizeStats } from '@/composables/useItemUpgrade';
import { rarityBorderClass, rarityLabel } from '@/utils/rarity';
import { isRouletteTicket } from '@/utils/rouletteTicket';

const props = defineProps({
  consumables: { type: Array, default: () => [] },
  chests: { type: Array, default: () => [] },
  isActive: { type: Function, default: () => false },
  activeCount: { type: Number, default: 0 },
});
const emit = defineEmits(['activate', 'open-best']);

const i18n = useI18nStore();

// En móvil la hoja se teletransporta al <body> para quedar por encima de la barra
// inferior (la página crea su propio contexto de apilado); en escritorio va en su sitio.
const mq = typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)') : null;
const isDesktop = ref(!!mq?.matches);
const onMq = (e) => { isDesktop.value = e.matches; };
onMounted(() => mq?.addEventListener('change', onMq));
onUnmounted(() => mq?.removeEventListener('change', onMq));
const section = ref(props.consumables.length || !props.chests.length ? 'potions' : 'chests');
const preview = ref(null);

const potions = computed(() => props.consumables);
const chestTotal = computed(() => props.chests.reduce((n, c) => n + c.count, 0));

const sections = computed(() => [
  { id: 'potions', label: i18n.t('sup_potions'), icon: FlaskConical, count: potions.value.reduce((n, p) => n + (p.quantity || 1), 0) },
  { id: 'chests', label: i18n.t('sup_chests'), icon: Gift, count: chestTotal.value },
]);

const chestBorder = (c) => (c.rarityClass || '').split(' ').filter(x => x.startsWith('border-')).join(' ');
const pick = (id) => { section.value = id; preview.value = null; };

const formatDuration = (seconds) => {
  const s = Number(seconds) || 0;
  if (s <= 0) return '';
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (h > 0) return m ? `${h} h ${m} min` : `${h} h`;
  return `${m} min`;
};
const statLabel = (key) => {
  const label = i18n.t(`stat_name_${key}`);
  return label === `stat_name_${key}` ? key : label;
};

const effectRows = (item) => {
  if (isRouletteTicket(item)) return [{ label: i18n.t('sup_wheel'), value: i18n.t('sup_wheel_spin') }];
  const st = normalizeStats(item.stats);
  const rows = [];
  const mult = st.multiplier || st.damage_multiplier;
  if (mult) rows.push({ label: i18n.t('sup_damage'), value: `x${mult}` });
  for (const [k, v] of Object.entries(st)) {
    if (['duration', 'multiplier', 'damage_multiplier'].includes(k) || !Number(v)) continue;
    rows.push({ label: statLabel(k), value: `${v > 0 ? '+' : ''}${v}` });
  }
  const dur = formatDuration(st.duration || 3600);
  if (dur) rows.push({ label: i18n.t('sup_duration'), value: dur });
  return rows;
};
const effectLine = (item) => effectRows(item).map(r => `${r.label} ${r.value}`).join(' · ') || '—';

const use = (item) => {
  if (props.isActive(item)) return;
  emit('activate', item);
  preview.value = null;
};
</script>
