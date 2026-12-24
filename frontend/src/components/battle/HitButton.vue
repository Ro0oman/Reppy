<template>
  <button type="button" class="flex min-h-[44px] items-center gap-2 text-left text-sm text-muted transition-colors hover:text-foreground" @click="open = true">
    <Swords class="h-4 w-4 shrink-0" />
    <span>{{ i18n.t('boss_card_hit') }} <b class="font-semibold tabular-nums text-foreground">{{ i18n.n(power.average, 0) }}</b></span>
    <ChevronRight class="h-4 w-4 shrink-0" />
  </button>
  <DamageSheet :open="open" :power="power" @close="open = false" />
</template>

<script setup>
import { ref } from 'vue';
import { ChevronRight, Swords } from 'lucide-vue-next';
import DamageSheet from '@/components/battle/DamageSheet.vue';
import { useI18nStore } from '@/stores/i18n';

// «Tu golpe medio 246»: abre de qué depende.
defineOptions({ inheritAttrs: false });
defineProps({ power: { type: Object, required: true } }); // `combatPower` de GET /api/reps/stats
const i18n = useI18nStore();
const open = ref(false);
</script>
