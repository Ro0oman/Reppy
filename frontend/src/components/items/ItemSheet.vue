<template>
  <OsSheet :open="Boolean(item)" :title="shown?.name" @close="emit('close')">
    <template v-if="shown">
      <p class="-mt-1 flex items-center gap-1.5 text-sm text-muted">
        <i class="os-rarity" :style="{ background: rarityColor(shown.rarity) }"></i>{{ kindLabel(shown) }}
      </p>
      <div class="relative mt-4 h-44 overflow-hidden rounded-xl bg-[var(--os-panel-raised)]"><ItemVisual :item="shown" large /></div>
      <p v-if="shown.description" class="mt-4 text-sm leading-relaxed text-muted">{{ shown.description }}</p>

      <!-- Equipo: atributo a atributo, frente a lo que llevas -->
      <template v-if="isGear(shown)">
        <h3 class="os-section mt-5">{{ versus }}</h3>
        <dl class="os-rows mt-1 text-sm">
          <div v-if="change" class="flex items-center justify-between gap-3 py-2.5">
            <dt class="text-foreground">{{ i18n.t('item_avg_damage') }}</dt>
            <dd class="font-semibold tabular-nums" :class="tone(shown.damage_change)">{{ change }}</dd>
          </div>
          <div v-for="row in rows" :key="row.stat" class="flex items-center justify-between gap-3 py-2.5">
            <dt class="text-muted">{{ statLabel(row.stat) }}</dt>
            <dd class="tabular-nums text-foreground">
              <template v-if="wearing">+{{ row.to }}</template>
              <template v-else>{{ row.from }} → {{ row.to }}<b v-if="row.diff" class="ml-2 font-semibold" :class="tone(row.diff)">{{ row.diff > 0 ? '+' : '−' }}{{ Math.abs(row.diff) }}</b></template>
            </dd>
          </div>
        </dl>
      </template>

      <!-- Pociones: qué hacen y cuánto duran -->
      <dl v-else-if="isConsumable(shown)" class="os-rows mt-3 text-sm">
        <div class="flex items-center justify-between gap-3 py-2.5">
          <dt class="text-muted">{{ i18n.t('item_effect') }}</dt>
          <dd class="text-right font-medium text-foreground">{{ effect.effect }}</dd>
        </div>
        <div v-if="effect.duration" class="flex items-center justify-between gap-3 py-2.5">
          <dt class="text-muted">{{ i18n.t('item_duration') }}</dt>
          <dd class="tabular-nums text-foreground">{{ effect.duration }}</dd>
        </div>
      </dl>

      <slot :item="shown" />
    </template>
    <template v-if="shown && $slots.footer" #footer><slot name="footer" :item="shown" /></template>
  </OsSheet>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import OsSheet from '@/components/os/OsSheet.vue';
import ItemVisual from './ItemVisual.vue';
import { useEquipment } from '@/composables/useEquipment';
import { useI18nStore } from '@/stores/i18n';
import { compareStats, damageChangeLabel, effectOf, isConsumable, isGear, kindLabel, statLabel } from '@/utils/items';
import { rarityColor } from '@/utils/rarity';

// Ficha de un objeto: `item` null la cierra. Los botones los pone cada pantalla en `footer`.
const props = defineProps({ item: { type: Object, default: null } });
const emit = defineEmits(['close']);
const i18n = useI18nStore();
const { isEquipped, equippedIn } = useEquipment();

// Al cerrarse, la hoja sigue enseñando lo último mientras baja.
const shown = ref(props.item);
watch(() => props.item, (item) => { if (item) shown.value = item; });

const current = computed(() => equippedIn(shown.value.type));
const wearing = computed(() => isEquipped(shown.value));
const rows = computed(() => compareStats(shown.value, wearing.value ? null : current.value));
const change = computed(() => damageChangeLabel(shown.value));
const effect = computed(() => effectOf(shown.value));
const versus = computed(() => {
  if (wearing.value) return i18n.t('item_what_it_gives');
  return current.value ? i18n.t('item_versus', { name: current.value.name }) : i18n.t('item_versus_empty');
});
const tone = (diff) => (diff > 0 ? 'text-[var(--os-success)]' : 'text-[var(--os-danger)]');
</script>
