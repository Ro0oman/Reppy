<template>
  <section>
    <div class="mb-2 flex items-center justify-between gap-3">
      <h2 class="os-section">{{ i18n.t('sup_potions') }}</h2>
      <router-link class="text-sm font-medium text-primary-500" :to="{ name: 'inventory', params: { lang: i18n.locale }, query: { tab: 'bag' } }">{{ i18n.t('battle_view_inventory') }}</router-link>
    </div>
    <ul v-if="shown.length" class="grid grid-cols-2 gap-2">
      <li v-for="item in shown" :key="itemId(item)">
        <button type="button" class="os-card flex w-full items-center gap-2.5 p-2 text-left transition-colors hover:bg-[var(--os-panel-raised)]" :aria-label="item.name" @click="selected = item">
          <span class="os-tile"><ItemIcon :name="item.svg_key || ''" type="consumable" class-name="h-7 w-7" /></span>
          <span class="min-w-0 flex-1 text-sm leading-tight">
            <span class="block font-medium text-foreground">{{ effectOf(item).effect }}</span>
            <span class="block text-muted" :class="{ 'text-[var(--os-success)]': isActive(item) }">{{ isActive(item) ? i18n.t('bag_active') : effectOf(item).duration }}<template v-if="item.quantity > 1"> · ×{{ item.quantity }}</template></span>
          </span>
        </button>
      </li>
    </ul>
    <p v-else class="text-sm text-muted">{{ i18n.t('sup_no_potions') }}</p>
    <PotionUseModal :item="selected" @close="selected = null" @activated="emit('activated')" />
  </section>
</template>

<script setup>
import { computed, ref } from 'vue';
import ItemIcon from '@/components/ui/ItemIcon.vue';
import { usePotions } from '@/composables/usePotions';
import { useI18nStore } from '@/stores/i18n';
import { effectOf, itemId } from '@/utils/items';
import PotionUseModal from './PotionUseModal.vue';

// Hasta cuatro pociones a mano durante la batalla: primero las que se pueden usar ya.
const emit = defineEmits(['activated']);
const i18n = useI18nStore();
const { potions, isActive } = usePotions();
const shown = computed(() => [...potions.value].sort((a, b) => isActive(a) - isActive(b)).slice(0, 4));
const selected = ref(null);
</script>
