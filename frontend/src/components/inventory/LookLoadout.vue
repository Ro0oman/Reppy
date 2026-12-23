<template>
  <div class="space-y-5">
    <!-- Así salen tus publicaciones -->
    <section v-if="user" class="os-card social-card relative overflow-hidden p-4" :class="{ 'has-custom-bg': user.post_background_css }">
      <div v-if="user.post_background_css" class="absolute inset-0 opacity-20"><PostBackgroundPreview :css-class="user.post_background_css" class="!rounded-none !border-0" /></div>
      <div class="relative flex items-center gap-4">
        <AvatarFrame :src="user.avatar_url" :border-css="user.border_css || ''" :avatar-css="user.avatar_css || ''" :size="68" :prestige="user.prestige_level || 0" />
        <div class="min-w-0">
          <p class="truncate text-xl font-semibold leading-tight text-foreground">{{ user.name }}</p>
          <p class="truncate text-sm font-medium" style="color: var(--os-gold)">{{ user.title_name || i18n.t('side_no_nickname') }}</p>
          <p class="mt-0.5 text-sm text-muted">{{ i18n.t('look_preview') }}</p>
        </div>
      </div>
    </section>

    <section>
      <div class="os-filters" role="group" :aria-label="i18n.t('shop_filter_label')">
        <button v-for="option in ['all', ...COSMETIC_TYPES]" :key="option" type="button" class="os-filter" :aria-pressed="type === option" @click="type = option">
          {{ i18n.t(option === 'all' ? 'cat_all' : `shop_types_${option}`) }}
        </button>
      </div>
      <p v-if="type !== 'all'" class="mt-3 text-sm text-muted">{{ i18n.t(`custom_hint_${type}`) }}</p>
      <div v-if="items.length" class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <ItemCard v-for="item in items" :key="itemId(item)" :item="item" :equipped="isEquipped(item)" @open="emit('open', item)">
          <span v-if="isEquipped(item)" class="flex items-center gap-1 font-medium text-muted"><Check class="h-4 w-4" />{{ i18n.t('item_equipped') }}</span>
        </ItemCard>
      </div>
      <EmptyState v-else :icon="Sparkles" :title="i18n.t('look_none')" :text="i18n.t('look_none_hint')">
        <router-link class="os-command os-command--secondary" :to="{ name: 'shop', params: { lang: i18n.locale }, query: { tab: 'customization', ...(type !== 'all' && { cat: type }) } }">{{ i18n.t('bag_go_shop') }}</router-link>
      </EmptyState>
    </section>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { Check, Sparkles } from 'lucide-vue-next';
import ItemCard from '@/components/items/ItemCard.vue';
import EmptyState from '@/components/os/EmptyState.vue';
import PostBackgroundPreview from '@/components/shop/PostBackgroundPreview.vue';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import { useEquipment } from '@/composables/useEquipment';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { COSMETIC_TYPES, isCosmetic, itemId } from '@/utils/items';
import { rarityRank } from '@/utils/rarity';

const props = defineProps({ inventory: { type: Array, default: () => [] } });
const emit = defineEmits(['open']);
// Tipo que se está viendo ('all' o uno). La página lo usa para saber qué novedades se han visto.
const type = defineModel('type', { type: String, default: 'all' });

const auth = useAuthStore();
const i18n = useI18nStore();
const { isEquipped } = useEquipment();
const user = computed(() => auth.user);
const items = computed(() => props.inventory
  .filter((item) => isCosmetic(item) && (type.value === 'all' || item.type === type.value))
  .sort((a, b) => isEquipped(b) - isEquipped(a) || rarityRank(b.rarity) - rarityRank(a.rarity)));
</script>
