<template>
  <span class="inline-flex items-center gap-2 tabular-nums">
    <span v-if="price.coins" class="inline-flex items-center gap-1">
      <Coins class="h-4 w-4 shrink-0" :class="tinted ? 'text-amber-500' : ''" />{{ i18n.n(price.coins) }}<span class="sr-only">{{ i18n.t('ui_coins') }}</span>
    </span>
    <span v-if="price.gems" class="inline-flex items-center gap-1">
      <Gem class="h-4 w-4 shrink-0" :class="tinted ? 'text-primary-500' : ''" />{{ i18n.n(price.gems) }}<span class="sr-only">{{ i18n.t('ui_gems') }}</span>
    </span>
  </span>
</template>

<script setup>
import { computed } from 'vue';
import { Coins, Gem } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { priceOf } from '@/utils/items';

// Precio de un objeto o un cofre, en monedas, gemas o las dos cosas.
const props = defineProps({
  item: { type: Object, required: true },
  // Dentro de un botón los iconos van del color del texto.
  tinted: { type: Boolean, default: true },
});
const i18n = useI18nStore();
const price = computed(() => priceOf(props.item));
</script>
