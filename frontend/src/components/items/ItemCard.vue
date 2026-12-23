<template>
  <button type="button" class="os-card item-card" :class="{ 'os-card--accent': equipped }" @click="emit('open')">
    <span class="relative block h-28 w-full overflow-hidden rounded-lg bg-[var(--os-panel-raised)]">
      <ItemVisual :item="item" />
      <span v-if="item.is_new" class="os-chip os-chip--accent absolute left-1.5 top-1.5 !bg-primary-500 !text-white">{{ i18n.t('inv_new_badge') }}</span>
      <span v-if="quantity > 1" class="os-chip absolute right-1.5 top-1.5 tabular-nums">×{{ quantity }}</span>
    </span>
    <span class="mt-2.5 flex items-center gap-1.5 text-xs text-muted">
      <i class="os-rarity" :style="{ background: rarityColor(item.rarity) }"></i>
      <span class="truncate">{{ isCosmetic(item) ? typeLabel(item) : kindLabel(item) }}</span>
    </span>
    <span class="mt-0.5 line-clamp-2 text-sm font-medium leading-snug text-foreground">{{ item.name }}</span>
    <span v-if="detail" class="mt-1 text-xs leading-snug text-muted">{{ detail }}</span>
    <span class="mt-auto flex min-h-[20px] flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-2.5 text-sm font-semibold">
      <slot />
      <span v-if="change" class="text-xs font-medium tabular-nums" :class="item.damage_change > 0 ? 'text-[var(--os-success)]' : 'text-muted'">{{ change }}</span>
    </span>
  </button>
</template>

<script setup>
import { computed } from 'vue';
import ItemVisual from './ItemVisual.vue';
import { useI18nStore } from '@/stores/i18n';
import { damageChangeLabel, effectLine, isConsumable, isCosmetic, isGear, kindLabel, statLine, typeLabel } from '@/utils/items';
import { rarityColor } from '@/utils/rarity';

// Un objeto en una rejilla. Toda la tarjeta abre su ficha; el hueco es para el precio o el estado.
const props = defineProps({
  item: { type: Object, required: true },
  equipped: { type: Boolean, default: false },
  // El cambio de daño frente a lo que llevas; sobra en lo que ya tienes en la tienda.
  showChange: { type: Boolean, default: true },
});
const emit = defineEmits(['open']);
const i18n = useI18nStore();

const quantity = computed(() => Number(props.item.quantity) || 1);
const detail = computed(() => (isConsumable(props.item) ? effectLine(props.item) : statLine(props.item)));
const change = computed(() => (props.showChange && !props.equipped && isGear(props.item) ? damageChangeLabel(props.item) : ''));
</script>

<style scoped>
.item-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 8px 8px 12px;
  text-align: left;
  cursor: pointer;
  transition: border-color var(--os-dur-fast) var(--os-ease);
  /* Los fondos animados que no se ven no gastan batería. */
  content-visibility: auto;
  contain-intrinsic-size: auto 240px;
}
.item-card > :not(:first-child) { margin-inline: 4px; }
.item-card:hover { border-color: var(--os-line-strong); }
</style>
