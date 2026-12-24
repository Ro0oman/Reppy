<template>
  <OsSheet :open="!!victory" size="sm" :label="i18n.t('victory_title')" :close-button="false" @close="emit('close')">
    <div v-if="victory" class="flex flex-col items-center pt-4 text-center">
      <img :src="victory.icon" alt="" width="72" height="72" class="opacity-80" />
      <h2 class="mt-3 text-2xl font-semibold text-foreground">{{ i18n.t('victory_title') }}</h2>
      <p class="mt-1 text-sm text-muted">{{ i18n.t('victory_text', { name: victory.name }) }}</p>
      <ul v-if="victory.loot.length" class="os-rows mt-5 w-full text-left text-foreground">
        <li v-for="prize in victory.loot" :key="prize.id" class="flex items-center gap-3 py-2.5">
          <span class="os-tile"><Coins v-if="prize.id === 'coins'" class="h-5 w-5" /><ChestIcon v-else-if="prize.id === 'chest'" class-name="h-7 w-7" /><ItemVisual v-else :item="prize.item" small class="rounded-lg" /></span>
          <span class="min-w-0 flex-1"><span class="block">{{ prize.label }}</span><span v-if="prize.item" class="flex items-center gap-1.5 text-sm text-muted"><i class="os-rarity" :style="{ background: rarityColor(prize.item.rarity) }"></i>{{ kindLabel(prize.item) }}</span></span>
        </li>
      </ul>
    </div>
    <template #footer><button type="button" class="os-command w-full" @click="emit('close')">{{ i18n.t('campaign_back_to_map') }}</button></template>
  </OsSheet>
</template>

<script setup>
import { Coins } from 'lucide-vue-next';
import ItemVisual from '@/components/items/ItemVisual.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import ChestIcon from '@/components/ui/ChestIcon.vue';
import { useI18nStore } from '@/stores/i18n';
import { kindLabel } from '@/utils/items';
import { rarityColor } from '@/utils/rarity';

// Nodo de campaña superado, con lo que se ha ganado: { name, icon, loot: [{ id, label, item? }] }.
defineProps({ victory: { type: Object, default: null } });
const emit = defineEmits(['close']);
const i18n = useI18nStore();
</script>
