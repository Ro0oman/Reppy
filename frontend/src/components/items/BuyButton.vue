<template>
  <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-4">
    <p v-if="missing" class="text-center text-sm text-muted">{{ missing }}</p>
    <button type="button" class="os-command w-full sm:w-auto" :disabled="busy || Boolean(missing)" @click="emit('buy')">
      {{ i18n.t('item_buy') }}<PriceTag :item="item" :tinted="false" />
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import PriceTag from './PriceTag.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { shortfallLabel } from '@/utils/items';

// Botón de comprar con su precio. Si no llega, se apaga y dice cuánto falta.
const props = defineProps({
  item: { type: Object, required: true },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['buy']);
const auth = useAuthStore();
const i18n = useI18nStore();
const missing = computed(() => shortfallLabel(props.item, auth.user));
</script>
