<template>
  <div class="os-page os-page--wide">
    <PageHead :title="i18n.t('inv_title')" :subtitle="subtitle" />
    <OsTabs :model-value="tab" :tabs="tabs" :label="i18n.t('inv_title')" @update:model-value="setTab" />

    <div v-if="failed" class="os-card">
      <EmptyState :icon="CloudOff" :title="i18n.t('inv_load_failed')">
        <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
      </EmptyState>
    </div>
    <div v-else-if="!ready" class="os-card os-rows" aria-hidden="true">
      <div v-for="i in 6" :key="i" class="flex items-center gap-3 px-3 py-3">
        <span class="os-tile !h-12 !w-12 animate-pulse"></span><span class="h-4 w-40 animate-pulse rounded bg-[var(--os-panel-raised)]"></span>
      </div>
    </div>

    <GearLoadout v-else-if="tab === 'gear'" v-model:slot="slot" :inventory="shop.inventory" :power="power" @open="selected = $event" />
    <SupplyLoadout v-else-if="tab === 'bag'" :opening="opening" @open="selected = $event" @open-chest="open" />
    <LookLoadout v-else v-model:type="look" :inventory="shop.inventory" @open="selected = $event" />

    <PotionUseModal :item="isConsumable(selected) ? selected : null" @close="selected = null" />
    <ItemSheet :item="isConsumable(selected) ? null : selected" @close="selected = null">
      <template #footer="{ item }">
        <button type="button" class="os-command" :class="{ 'os-command--secondary': isEquipped(item) }" :disabled="saving" @click="equip(item)">
          {{ i18n.t(isEquipped(item) ? 'item_unequip' : 'item_equip') }}
        </button>
      </template>
    </ItemSheet>

    <ChestOpening v-if="openedChest" :reward="openedChest" @close="closeChest" />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import { CloudOff } from 'lucide-vue-next';
import PotionUseModal from '@/components/battle/PotionUseModal.vue';
import GearLoadout from '@/components/inventory/GearLoadout.vue';
import LookLoadout from '@/components/inventory/LookLoadout.vue';
import SupplyLoadout from '@/components/inventory/SupplyLoadout.vue';
import ItemSheet from '@/components/items/ItemSheet.vue';
import EmptyState from '@/components/os/EmptyState.vue';
import OsTabs from '@/components/os/OsTabs.vue';
import PageHead from '@/components/os/PageHead.vue';
import ChestOpening from '@/components/shop/ChestOpening.vue';
import { useAudio } from '@/composables/useAudio';
import { useChests } from '@/composables/useChests';
import { useCombatPower } from '@/composables/useCombatPower';
import { useEquipment } from '@/composables/useEquipment';
import { usePotions } from '@/composables/usePotions';
import { useAuthStore } from '@/stores/auth';
import { useBadgesStore } from '@/stores/badges';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useShopStore } from '@/stores/shop';
import { isConsumable, isCosmetic, isGear, itemId } from '@/utils/items';

const auth = useAuthStore();
const badges = useBadgesStore();
const shop = useShopStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const route = useRoute();
const router = useRouter();
const { playEquipBlip } = useAudio();
const { opening, openedChest, openChest, chestTotal } = useChests();
const { saving, isEquipped, toggleEquip } = useEquipment();
const { activeTypes } = usePotions();
const { power, fetchPower } = useCombatPower();

// ── Carga ────────────────────────────────────────────────────
const ready = ref(false);
const failed = ref(false);
// Cuántos objetos distintos faltan por conseguir (sin pociones ni packs).
const collection = ref(null);
const fetchCollection = async () => {
  collection.value = (await axios.get('/api/users/inventory/collection').catch(() => null))?.data || null;
};
const load = async () => {
  failed.value = false;
  try {
    await Promise.all([shop.fetchInventory(true), auth.fetchProfile(), fetchPower(), fetchCollection()]);
    ready.value = true;
  } catch (error) {
    failed.value = error.response?.status !== 401;
  }
};
onMounted(load);

const subtitle = computed(() => {
  if (!ready.value) return '';
  const missing = collection.value?.missing;
  const rest = missing > 0 ? i18n.t('inv_collection_missing', { n: missing, total: collection.value.total }) : missing === 0 && i18n.t('inv_collection_complete');
  return [i18n.tn('inv_items_count', shop.inventory.length), rest].filter(Boolean).join(' · ');
});

// ── Pestañas, también en la dirección: ?tab=bag, ?tab=customization ──
const tabs = computed(() => [
  { id: 'gear', label: i18n.t('inv_view_gear') },
  { id: 'bag', label: i18n.t('inv_view_bag'), count: chestTotal.value },
  { id: 'customization', label: i18n.t('inv_view_look') },
]);
const tab = computed(() => {
  if (route.query.cat === 'chests') return 'bag'; // enlaces de antes
  return ['bag', 'customization'].includes(route.query.tab) ? route.query.tab : 'gear';
});
const setTab = (id) => router.replace({ query: id === 'gear' ? {} : { tab: id } });

// ── Novedades: dejan de serlo al salir de donde se han visto ──
const slot = ref('weapon');
const look = ref('all');
const onScreen = () => {
  const type = tab.value === 'gear' ? slot.value : look.value;
  if (tab.value === 'gear') return (item) => item.type === type;
  if (tab.value === 'bag') return isConsumable;
  return (item) => isCosmetic(item) && (type === 'all' || item.type === type);
};
let visible = onScreen();
const markSeen = async () => {
  const seen = shop.inventory.filter((item) => item.is_new && visible(item));
  visible = onScreen();
  if (!ready.value || !seen.length) return;
  seen.forEach((item) => { item.is_new = false; });
  await axios.post('/api/shop/mark-seen', { items: seen.map(itemId) }).catch(() => {});
  badges.fetchBadges(true);
};
watch([tab, slot, look], markSeen);
onBeforeUnmount(markSeen);

// ── Acciones de la ficha ─────────────────────────────────────
const selected = ref(null);
const equip = async (item) => {
  playEquipBlip();
  if (!(await toggleEquip(item))) return;
  selected.value = null;
  if (isGear(item)) fetchPower();
};
// Al empezar o acabarse una poción cambia lo que pegas.
watch(activeTypes, fetchPower);

const open = async (kind) => {
  try {
    await openChest(kind);
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('chest_open_failed'), 'error');
  }
};
const closeChest = () => {
  openedChest.value = null;
  Promise.all([shop.fetchInventory(true), fetchCollection(), badges.fetchBadges(true)]).catch(() => {});
};
</script>
