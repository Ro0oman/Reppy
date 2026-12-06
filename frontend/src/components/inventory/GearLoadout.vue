<template>
  <section class="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
    <!-- Ficha: resumen + huecos + vista previa -->
    <div class="min-w-0 space-y-3 lg:sticky lg:top-24">
      <div class="rounded-xl border border-border bg-surface p-3 sm:p-4">
        <div class="mb-3 flex items-baseline justify-between">
          <h2 class="text-base font-semibold text-foreground">{{ i18n.t('gear_title') }}</h2>
          <span class="text-xs text-muted">{{ i18n.t('gear_summary_count', { n: equippedCount }) }}</span>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div class="rounded-lg bg-foreground/[0.05] px-3 py-2">
            <span class="block text-xs text-muted">{{ i18n.t('gear_power') }}</span>
            <b class="text-lg font-semibold tabular-nums text-foreground">{{ power }}</b>
          </div>
          <div class="rounded-lg bg-foreground/[0.05] px-3 py-2">
            <span class="block text-xs text-muted">{{ i18n.t('gear_crit') }}</span>
            <b class="text-lg font-semibold tabular-nums text-foreground">{{ crit }}%</b>
          </div>
        </div>

        <div class="mt-3 grid grid-cols-4 gap-1.5 lg:grid-cols-1" role="tablist">
          <button v-for="s in slots" :key="s.type" type="button" role="tab" :aria-selected="slot === s.type"
            class="flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-2 text-xs transition-colors lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-left"
            :class="slot === s.type ? 'border-primary-500 bg-primary-500/10 text-primary-500' : 'border-border text-muted hover:text-foreground'"
            @click="pickSlot(s.type)">
            <component :is="s.icon" class="h-5 w-5 shrink-0" />
            <span class="min-w-0">
              <span class="block truncate font-medium" :class="slot === s.type ? '' : 'text-foreground'">{{ s.label }}</span>
              <span class="hidden truncate text-xs text-muted lg:block">{{ s.item ? s.item.name : i18n.t('cmp_empty_slot') }}</span>
            </span>
          </button>
        </div>
      </div>

      <!-- Vista previa: hoja inferior en móvil, tarjeta fija en escritorio -->
      <Teleport to="body" :disabled="isDesktop">
        <template v-if="preview">
        <div class="fixed inset-0 z-[75] bg-black/50 lg:hidden" @click="preview = null"></div>
        <div class="fixed inset-x-0 bottom-0 z-[80] rounded-t-2xl border border-border bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:static lg:z-auto lg:rounded-xl"
          role="dialog" :aria-label="preview.name">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="truncate text-base font-semibold text-foreground">{{ preview.name }}</h3>
              <p class="text-xs text-muted">{{ rarityText(preview) }}</p>
            </div>
            <button type="button" class="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:text-foreground" :aria-label="i18n.t('inv_close')" @click="preview = null"><X class="h-5 w-5" /></button>
          </div>
          <ul class="my-3 space-y-1.5 text-sm">
            <li v-for="row in compareRows" :key="row.key" class="flex items-center justify-between gap-3 rounded-lg bg-foreground/[0.05] px-3 py-2">
              <span class="text-muted">{{ statLabel(row.key) }}</span>
              <span class="tabular-nums text-foreground">{{ row.from }} → {{ row.to }}
                <span class="ml-1 rounded px-1.5 py-0.5 text-xs" :class="row.d > 0 ? 'bg-emerald-500/15 text-emerald-500' : 'bg-red-500/15 text-red-500'">{{ row.d > 0 ? '+' : '' }}{{ row.d }}</span>
              </span>
            </li>
            <li v-if="!compareRows.length" class="rounded-lg bg-foreground/[0.05] px-3 py-2 text-muted">{{ i18n.t('gear_no_change') }}</li>
          </ul>
          <button type="button" class="h-12 w-full rounded-xl bg-primary-500 text-sm font-semibold text-white active:scale-[0.99]" @click="equip(preview)">{{ i18n.t('gear_equip') }}</button>
          <button type="button" class="mt-1 h-10 w-full text-sm text-muted" @click="preview = null">{{ i18n.t('gear_not_now') }}</button>
        </div>
      </template>
      </Teleport>
    </div>

    <!-- Lista del hueco elegido -->
    <div class="min-w-0">
      <div v-if="current" class="mb-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3 py-3 border-l-4" :class="rarityBorder(current.rarity)">
        <div class="flex min-w-0 items-center gap-3">
          <ItemIcon :name="current.svg_key" :type="current.type" class-name="h-8 w-8 shrink-0 text-primary-500" />
          <div class="min-w-0">
            <p class="truncate text-sm font-medium text-foreground">{{ current.name }}</p>
            <p class="truncate text-xs text-muted">{{ i18n.t('gear_equipped') }} · {{ statLine(current) }}</p>
          </div>
        </div>
        <button type="button" class="shrink-0 rounded-lg px-2 py-2 text-xs text-muted hover:text-foreground" @click="emit('equip', current)">{{ i18n.t('gear_unequip') }}</button>
      </div>
      <div v-else class="mb-3 rounded-xl border border-dashed border-border px-3 py-4 text-sm text-muted">{{ i18n.t('cmp_empty_slot') }}</div>

      <p class="mb-2 px-1 text-xs text-muted">{{ i18n.t('gear_options_for', { slot: slotLabel.toLowerCase() }) }}</p>

      <ul v-if="options.length" class="space-y-1.5">
        <li v-for="it in options" :key="it.item_id || it.id">
          <button type="button" class="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border border-l-4 border-border bg-surface px-3 py-2 text-left transition-colors hover:bg-foreground/[0.04] active:bg-foreground/[0.07]"
            :class="[rarityBorder(it.rarity), (preview && sameItem(preview, it)) ? 'ring-1 ring-primary-500' : '']" @click="preview = it">
            <div class="flex min-w-0 items-center gap-3">
              <ItemIcon :name="it.svg_key" :type="it.type" class-name="h-8 w-8 shrink-0 text-primary-500" />
              <div class="min-w-0">
                <p class="truncate text-sm font-medium text-foreground">{{ it.name }}</p>
                <p class="truncate text-xs text-muted">{{ rarityText(it) }} · {{ statLine(it) }}</p>
              </div>
            </div>
            <div class="flex shrink-0 flex-wrap justify-end gap-1">
              <span v-if="isUp(it)" class="rounded px-1.5 py-0.5 text-xs bg-emerald-500/15 text-emerald-500">{{ i18n.t('gear_upgrade') }}</span>
              <span v-for="d in topDeltas(it)" :key="d.key" class="rounded px-1.5 py-0.5 text-xs tabular-nums" :class="d.d > 0 ? 'bg-emerald-500/15 text-emerald-500' : 'bg-red-500/15 text-red-500'">{{ d.d > 0 ? '+' : '' }}{{ d.d }} {{ statShort(d.key) }}</span>
            </div>
          </button>
        </li>
      </ul>
      <p v-else class="rounded-xl border border-dashed border-border px-3 py-6 text-center text-sm text-muted">{{ i18n.t('gear_no_options') }}</p>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { Construction, Sword, Shield, Footprints, X } from 'lucide-vue-next';
import ItemIcon from '@/components/ui/ItemIcon.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { getCombatScore, isItemUpgrade, normalizeStats } from '@/composables/useItemUpgrade';
import { normalizeRarity, rarityBorderClass, rarityLabel } from '@/utils/rarity';

const props = defineProps({
  inventory: { type: Array, default: () => [] },
  combatStats: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['equip']);

const authStore = useAuthStore();
const i18n = useI18nStore();

// En móvil la hoja se teletransporta al <body> para quedar por encima de la barra
// inferior (la página crea su propio contexto de apilado); en escritorio va en su sitio.
const mq = typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)') : null;
const isDesktop = ref(!!mq?.matches);
const onMq = (e) => { isDesktop.value = e.matches; };
onMounted(() => mq?.addEventListener('change', onMq));
onUnmounted(() => mq?.removeEventListener('change', onMq));

const SKIP = new Set(['duration', 'multiplier', 'damage_multiplier']);
const idOf = (it) => it.item_id || it.id;
const sameItem = (a, b) => idOf(a) === idOf(b);
const equippedId = (type) => authStore.user?.[`equipped_${type}_id`];
const equippedItem = (type) => {
  const id = equippedId(type);
  return id ? props.inventory.find(it => idOf(it) === id && it.type === type) || null : null;
};

const slot = ref('weapon');
const preview = ref(null);

const slots = computed(() => [
  { type: 'head', label: i18n.t('inv_slot_helmet'), icon: Construction },
  { type: 'weapon', label: i18n.t('inv_slot_weapon'), icon: Sword },
  { type: 'armor', label: i18n.t('inv_slot_armor'), icon: Shield },
  { type: 'boots', label: i18n.t('inv_slot_boots'), icon: Footprints },
].map(s => ({ ...s, item: equippedItem(s.type) })));

const equippedCount = computed(() => slots.value.filter(s => s.item).length);
const slotLabel = computed(() => slots.value.find(s => s.type === slot.value)?.label || '');
const current = computed(() => equippedItem(slot.value));

const power = computed(() => {
  const { minDamage, maxDamage } = props.combatStats || {};
  if (minDamage == null) return '—';
  return minDamage === maxDamage ? `${minDamage}` : `${minDamage}-${maxDamage}`;
});
const crit = computed(() => Math.round(Number(props.combatStats?.critChance) || 0));

const options = computed(() => props.inventory
  .filter(it => it.type === slot.value && idOf(it) !== equippedId(slot.value))
  .sort((a, b) => getCombatScore(b.stats) - getCombatScore(a.stats)));

const pickSlot = (type) => { slot.value = type; preview.value = null; };

const statLabel = (key) => {
  const label = i18n.t(`stat_name_${key}`);
  return label === `stat_name_${key}` ? key : label;
};
const SHORT = { crit_chance: 'crít.', crit_damage: 'daño crít.' };
const statShort = (key) => {
  if (i18n.locale === 'es' && SHORT[key]) return SHORT[key];
  if (SHORT[key]) return key === 'crit_chance' ? 'crit.' : 'crit. dmg';
  return statLabel(key);
};

const deltasFor = (item) => {
  const next = normalizeStats(item?.stats);
  const prev = normalizeStats(equippedItem(item.type)?.stats);
  const keys = new Set([...Object.keys(next), ...Object.keys(prev)]);
  return [...keys].filter(k => !SKIP.has(k))
    .map(k => ({ key: k, from: Number(prev[k]) || 0, to: Number(next[k]) || 0, d: (Number(next[k]) || 0) - (Number(prev[k]) || 0) }))
    .filter(r => r.d !== 0)
    .sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
};
const topDeltas = (item) => deltasFor(item).slice(0, 2);
const compareRows = computed(() => (preview.value ? deltasFor(preview.value) : []));
const statLine = (item) => {
  const s = normalizeStats(item.stats);
  return Object.entries(s).filter(([k, v]) => !SKIP.has(k) && Number(v) > 0).slice(0, 3)
    .map(([k, v]) => `+${v} ${statShort(k)}`).join(' · ') || '—';
};
const isUp = (item) => isItemUpgrade({ item, equippedItem: equippedItem(item.type) });
const rarityBorder = (r) => rarityBorderClass(normalizeRarity(r));
const rarityText = (item) => rarityLabel(item.rarity);

const equip = (item) => { emit('equip', item); preview.value = null; };
</script>
