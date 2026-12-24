<template>
  <ItemSheet :item="item" @close="emit('close')">
    <template #footer="{ item: potion }">
      <button v-if="isRouletteTicket(potion)" type="button" class="os-command" @click="spin">{{ i18n.t('sup_spin') }}</button>
      <p v-else-if="isActive(potion)" class="py-2 text-center text-sm text-muted">{{ i18n.t('bag_active_hint') }}</p>
      <button v-else type="button" class="os-command" :disabled="using" @click="drink(potion)">{{ i18n.t('sup_use') }}</button>
    </template>
  </ItemSheet>
</template>

<script setup>
import ItemSheet from '@/components/items/ItemSheet.vue';
import { usePotions } from '@/composables/usePotions';
import { useI18nStore } from '@/stores/i18n';
import { useRouletteStore } from '@/stores/roulette';
import { isRouletteTicket } from '@/utils/rouletteTicket';

// Ficha de una poción o un ticket, con el botón para gastarlo. `item` null la cierra.
defineProps({ item: { type: Object, default: null } });
const emit = defineEmits(['close', 'activated']);

const i18n = useI18nStore();
const roulette = useRouletteStore();
const { using, isActive, use } = usePotions();

const drink = async (potion) => {
  if (!(await use(potion))) return;
  emit('activated');
  emit('close');
};
const spin = () => {
  emit('close');
  roulette.openModal('quick');
};
</script>
