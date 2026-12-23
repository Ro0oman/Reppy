<template>
  <section class="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
    <!-- Lo que pegas y los cuatro huecos -->
    <div class="min-w-0 space-y-3 lg:sticky lg:top-6">
      <button v-if="power" type="button" class="os-card flex w-full items-center gap-3 p-3 text-left" @click="damageOpen = true">
        <span class="os-tile"><Sword class="h-5 w-5" /></span>
        <span class="min-w-0 flex-1">
          <span class="block text-lg font-semibold leading-tight tabular-nums text-foreground">{{ i18n.t('gear_damage', { n: i18n.n(power.average, 0) }) }}</span>
          <span class="block text-sm text-muted">{{ i18n.t('gear_damage_hint', { crit: i18n.pct(power.critChance, 0) }) }}</span>
        </span>
        <ChevronRight class="h-5 w-5 shrink-0 text-muted" />
      </button>

      <div class="grid grid-cols-4 gap-2 lg:grid-cols-1" role="tablist" :aria-label="i18n.t('gear_title')">
        <button v-for="s in slots" :key="s.type" type="button" role="tab" :aria-selected="slot === s.type" class="slot" @click="slot = s.type">
          <span class="relative grid h-9 w-9 shrink-0 place-items-center">
            <ItemIcon v-if="s.item" :name="s.item.svg_key || ''" :type="s.type" class-name="h-9 w-9" />
            <component :is="s.icon" v-else class="h-6 w-6 text-muted" />
            <i v-if="s.fresh" class="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-primary-500"></i>
          </span>
          <span class="min-w-0">
            <span class="block truncate text-sm font-medium">{{ s.label }}</span>
            <span class="hidden truncate text-xs text-muted lg:block">{{ s.item?.name || i18n.t('cmp_empty_slot') }}</span>
          </span>
        </button>
      </div>
    </div>

    <!-- Piezas del hueco elegido: primero la que llevas, luego de mejor a peor -->
    <div class="min-w-0">
      <EmptyState v-if="!options.length" :icon="slotOf(slot).icon" :title="i18n.t('gear_none')" :text="i18n.t('gear_none_hint')">
        <router-link class="os-command os-command--secondary" :to="{ name: 'shop', params: { lang: i18n.locale } }">{{ i18n.t('bag_go_shop') }}</router-link>
      </EmptyState>
      <ul v-else class="os-card os-rows overflow-hidden">
        <li v-for="item in options" :key="itemId(item)">
          <button type="button" class="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-[var(--os-panel-raised)]" @click="emit('open', item)">
            <span class="os-tile !h-12 !w-12"><ItemIcon :name="item.svg_key || ''" :type="item.type" class-name="h-9 w-9" /></span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium text-foreground">{{ item.name }}<span v-if="item.is_new" class="os-chip os-chip--accent ml-2 align-middle">{{ i18n.t('inv_new_badge') }}</span></span>
              <span class="mt-0.5 flex items-baseline gap-1.5 text-sm leading-snug text-muted">
                <i class="os-rarity" :style="{ background: rarityColor(item.rarity) }"></i>
                <span>{{ rarityLabel(item.rarity) }}<template v-if="statLine(item)"> · {{ statLine(item) }}</template></span>
              </span>
            </span>
            <span v-if="isEquipped(item)" class="os-chip os-chip--accent shrink-0"><Check class="h-3.5 w-3.5" />{{ i18n.t('item_equipped') }}</span>
            <span v-else class="shrink-0 text-right text-sm font-medium tabular-nums" :class="item.damage_change > 0 ? 'text-[var(--os-success)]' : 'text-muted'">{{ damageChange(item) || i18n.t('gear_same') }}</span>
          </button>
        </li>
      </ul>
      <p v-if="options.length > 1" class="mt-2 px-1 text-sm text-muted">{{ i18n.t('gear_percent_hint') }}</p>
    </div>

    <DamageSheet v-if="power" :open="damageOpen" :power="power" @close="damageOpen = false" />
  </section>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Check, ChevronRight, Footprints, HardHat, Shield, Sword } from 'lucide-vue-next';
import DamageSheet from '@/components/battle/DamageSheet.vue';
import EmptyState from '@/components/os/EmptyState.vue';
import ItemIcon from '@/components/ui/ItemIcon.vue';
import { useEquipment } from '@/composables/useEquipment';
import { useI18nStore } from '@/stores/i18n';
import { damageChange, itemId, statLine } from '@/utils/items';
import { rarityColor, rarityLabel } from '@/utils/rarity';

const props = defineProps({
  inventory: { type: Array, default: () => [] },
  power: { type: Object, default: null },
});
const emit = defineEmits(['open']);
// Hueco abierto. La página lo usa para saber qué novedades se han visto.
const slot = defineModel('slot', { type: String, default: 'weapon' });

const i18n = useI18nStore();
const { isEquipped, equippedIn } = useEquipment();
const damageOpen = ref(false);

const SLOTS = [
  { type: 'head', label: 'inv_slot_helmet', icon: HardHat },
  { type: 'weapon', label: 'inv_slot_weapon', icon: Sword },
  { type: 'armor', label: 'inv_slot_armor', icon: Shield },
  { type: 'boots', label: 'inv_slot_boots', icon: Footprints },
];
const slotOf = (type) => SLOTS.find((s) => s.type === type);
const slots = computed(() => SLOTS.map((s) => ({
  ...s,
  label: i18n.t(s.label),
  item: equippedIn(s.type),
  fresh: props.inventory.some((item) => item.type === s.type && item.is_new),
})));

const options = computed(() => props.inventory
  .filter((item) => item.type === slot.value)
  .sort((a, b) => isEquipped(b) - isEquipped(a) || b.damage_change - a.damage_change));
</script>

<style scoped>
.slot {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 6px;
  border: 1px solid var(--os-line);
  border-radius: var(--os-radius-card);
  background: var(--os-panel);
  color: var(--os-text);
  text-align: center;
  transition: border-color var(--os-dur-fast) var(--os-ease), background-color var(--os-dur-fast) var(--os-ease);
}
.slot > :last-child { max-width: 100%; }
.slot:hover { border-color: var(--os-line-strong); }
.slot[aria-selected='true'] { border-color: var(--os-blue); background: color-mix(in srgb, var(--os-blue) 12%, var(--os-panel)); }
@media (min-width: 1024px) {
  .slot { flex-direction: row; gap: 12px; padding: 10px 12px; text-align: left; }
}
</style>
