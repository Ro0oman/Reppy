<template>
  <EmptyState v-if="!chests.length && !consumables.length && !activeTypes" :icon="Backpack" :title="i18n.t('bag_empty')" :text="i18n.t('bag_empty_hint')">
    <router-link class="os-command" :to="{ name: 'shop', params: { lang: i18n.locale } }">{{ i18n.t('bag_go_shop') }}</router-link>
  </EmptyState>

  <div v-else class="grid items-start gap-5 lg:grid-cols-2">
    <section v-if="chests.length">
      <h2 class="os-section mb-3">{{ i18n.t('sup_chests') }}</h2>
      <ul class="os-card os-rows">
        <li v-for="chest in chests" :key="chest.kind" class="flex items-center gap-3 px-3 py-3">
          <span class="os-tile !h-12 !w-12" aria-hidden="true"><ChestIcon :variant="chest.kind" class-name="h-10 w-10 object-contain" /></span>
          <span class="min-w-0 flex-1 text-sm font-medium text-foreground">{{ chestName(chest.kind) }}<span v-if="chest.count > 1" class="tabular-nums text-muted"> ×{{ chest.count }}</span></span>
          <button type="button" class="os-command os-command--sm" :disabled="opening" @click="emit('open-chest', chest.kind)">{{ i18n.t('sup_open') }}</button>
        </li>
      </ul>
    </section>

    <section v-if="consumables.length || activeTypes">
      <h2 class="os-section mb-3">{{ i18n.t('sup_potions') }}</h2>
      <ActiveEffects class="mb-3" />
      <ul v-if="consumables.length" class="os-card os-rows overflow-hidden">
        <li v-for="item in consumables" :key="itemId(item)">
          <button type="button" class="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-[var(--os-panel-raised)]" @click="emit('open', item)">
            <span class="os-tile !h-12 !w-12"><ItemIcon :name="item.svg_key || ''" type="consumable" class-name="h-8 w-8" /></span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium text-foreground">{{ item.name }}<span v-if="item.quantity > 1" class="tabular-nums text-muted"> ×{{ item.quantity }}</span><span v-if="item.is_new" class="os-chip os-chip--accent ml-2 align-middle">{{ i18n.t('inv_new_badge') }}</span></span>
              <span class="block text-sm leading-snug text-muted">{{ effectLine(item) }}</span>
            </span>
            <span v-if="isActive(item)" class="os-chip os-chip--success shrink-0">{{ i18n.t('bag_active') }}</span>
            <ChevronRight v-else class="h-5 w-5 shrink-0 text-muted" />
          </button>
        </li>
      </ul>
      <p v-else class="text-sm text-muted">{{ i18n.t('sup_no_potions') }}</p>
    </section>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { Backpack, ChevronRight } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import ActiveEffects from '@/components/ui/ActiveEffects.vue';
import ChestIcon from '@/components/ui/ChestIcon.vue';
import ItemIcon from '@/components/ui/ItemIcon.vue';
import { CHEST_KINDS, chestName, useChests } from '@/composables/useChests';
import { usePotions } from '@/composables/usePotions';
import { useI18nStore } from '@/stores/i18n';
import { effectLine, itemId } from '@/utils/items';

// Lo que se abre o se gasta: cofres, pociones y tickets.
defineProps({ opening: { type: Boolean, default: false } });
const emit = defineEmits(['open', 'open-chest']);
const i18n = useI18nStore();
const { chestCount } = useChests();
const { consumables, activeTypes, isActive } = usePotions();
const chests = computed(() => CHEST_KINDS.map((kind) => ({ kind, count: chestCount(kind) })).filter(({ count }) => count > 0));
</script>
