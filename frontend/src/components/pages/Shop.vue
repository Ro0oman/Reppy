<template>
  <div class="os-page os-page--wide">
    <PageHead :title="i18n.t('dock_shop')" />
    <OsTabs :model-value="tab" :tabs="tabs" :label="i18n.t('dock_shop')" @update:model-value="setTab" />

    <div v-if="failed" class="os-card">
      <EmptyState :icon="CloudOff" :title="i18n.t('shop_load_failed')">
        <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
      </EmptyState>
    </div>

    <div v-else-if="!ready" class="grid grid-cols-2 gap-3 lg:grid-cols-3" aria-hidden="true">
      <div v-for="i in 6" :key="i" class="os-card h-56 animate-pulse"></div>
    </div>

    <!-- ═══ Equipo y pociones ═══ -->
    <template v-else-if="tab === 'gear'">
      <section v-if="shop.dailyItems.length">
        <div class="mb-3 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <h2 class="os-section">{{ i18n.t('shop_daily_merchant') }}</h2>
            <p class="text-sm tabular-nums text-muted">{{ i18n.t('shop_changes_in', { time: timeLeft }) }}</p>
          </div>
          <button type="button" class="os-command os-command--secondary os-command--sm shrink-0" :disabled="busy || gems < shop.refreshCostGems" @click="renew">
            <RefreshCcw class="h-4 w-4" />{{ i18n.t('shop_renew') }}<PriceTag :item="{ price_gems: shop.refreshCostGems }" />
          </button>
        </div>
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <template v-for="deal in shop.dailyItems" :key="deal.id">
            <div v-if="deal.reward_type" class="os-card flex flex-col items-center p-3 text-center" :class="{ 'os-card--success': !deal.owned }">
              <span class="grid flex-1 place-items-center content-center gap-2 py-4">
                <Gift class="mx-auto h-9 w-9" :class="deal.owned ? 'text-muted' : 'text-[var(--os-success)]'" />
                <span class="text-sm text-muted">{{ i18n.t('shop_gift_title') }}</span>
                <span class="text-lg font-semibold text-foreground">{{ i18n.tn(deal.reward_type === 'coins' ? 'reward_coins' : 'reward_gems', deal.reward_amount) }}</span>
              </span>
              <button type="button" class="os-command os-command--sm os-command--success w-full" :disabled="deal.owned || busy" @click="claimGift(deal)">
                {{ i18n.t(deal.owned ? 'shop_gift_claimed' : 'shop_gift_claim') }}
              </button>
            </div>
            <ItemCard v-else :item="deal" :equipped="isEquipped(deal)" :show-change="!deal.owned" @open="selected = deal">
              <span v-if="deal.owned" class="flex items-center gap-1 font-medium text-muted"><Check class="h-4 w-4" />{{ i18n.t(isEquipped(deal) ? 'item_equipped' : 'item_owned') }}</span>
              <PriceTag v-else :item="deal" :class="canAfford(deal, auth.user) ? 'text-foreground' : 'text-muted'" />
            </ItemCard>
          </template>
        </div>
      </section>

      <div class="grid items-start gap-5 lg:grid-cols-2">
        <div class="space-y-5">
          <section>
            <h2 class="os-section mb-3">{{ i18n.t('shop_chests_title') }}</h2>
            <div class="os-card os-rows overflow-hidden">
              <ShopRow v-for="chest in shop.chests" :key="chest.id" :item="chest" :title="chestName(chest)" :text="chestText(chest)" @open="selectedChest = chest">
                <template #icon><ChestIcon :variant="chest.id" class-name="h-10 w-10 object-contain" /></template>
              </ShopRow>
              <ShopRow v-if="ticket" :item="ticket" :title="ticket.name" :text="effectLine(ticket)" @open="selected = ticket">
                <template #icon><ItemIcon name="ticket" type="consumable" class-name="h-9 w-9" /></template>
              </ShopRow>
            </div>
          </section>

          <section v-if="packs.length">
            <h2 class="os-section mb-3">{{ i18n.t('shop_packs_title') }}</h2>
            <div class="os-card os-rows overflow-hidden">
              <ShopRow v-for="pack in packs" :key="pack.id" :item="pack" :title="pack.name" :text="pack.owned ? i18n.t('item_owned') : pack.description" @open="openPack(pack)">
                <template #icon><Package class="h-6 w-6" /></template>
              </ShopRow>
            </div>
          </section>
        </div>

        <section v-if="potions.length">
          <h2 class="os-section">{{ i18n.t('shop_potions_title') }}</h2>
          <p class="mb-3 text-sm text-muted">{{ i18n.t('shop_potions_hint') }}</p>
          <div class="os-card os-rows overflow-hidden">
            <ShopRow v-for="potion in potions" :key="potion.id" :item="potion" :title="potion.name" :text="effectLine(potion)" @open="selected = potion">
              <template #icon><ItemIcon :name="potion.svg_key || ''" type="consumable" class-name="h-8 w-8" /></template>
            </ShopRow>
          </div>
        </section>
      </div>
    </template>

    <!-- ═══ Personalizar ═══ -->
    <section v-else>
      <div class="os-filters mb-4" role="group" :aria-label="i18n.t('shop_filter_label')">
        <button v-for="type in cosmeticTypes" :key="type" type="button" class="os-filter" :aria-pressed="category === type" @click="setCategory(type)">
          {{ i18n.t(type === 'all' ? 'cat_all' : `shop_types_${type}`) }}
        </button>
      </div>
      <div v-if="cosmetics.length" class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <ItemCard v-for="item in cosmetics.slice(0, shownCount)" :key="item.id" :item="item" :equipped="isEquipped(item)" @open="selected = item">
          <span v-if="item.owned" class="flex items-center gap-1 font-medium text-muted"><Check class="h-4 w-4" />{{ i18n.t(isEquipped(item) ? 'item_equipped' : 'item_owned') }}</span>
          <PriceTag v-else-if="item.for_sale" :item="item" :class="canAfford(item, auth.user) ? 'text-foreground' : 'text-muted'" />
          <span v-else class="font-medium text-muted">{{ i18n.t('item_only_chests') }}</span>
        </ItemCard>
      </div>
      <EmptyState v-else :icon="Sparkles" :title="i18n.t('shop_category_empty')" />
      <div v-if="cosmetics.length > shownCount" class="mt-4 flex justify-center">
        <button type="button" class="os-command os-command--secondary" @click="shownCount += PAGE">{{ i18n.t('x_show_more') }}</button>
      </div>
    </section>

    <!-- ═══ Fichas ═══ -->
    <ItemSheet :item="selected" @close="selected = null">
      <template #footer="{ item }">
        <button v-if="item.owned && !isConsumable(item)" type="button" class="os-command" :class="{ 'os-command--secondary': isEquipped(item) }" :disabled="saving" @click="equip(item)">
          {{ i18n.t(isEquipped(item) ? 'item_unequip' : 'item_equip') }}
        </button>
        <p v-else-if="isCosmetic(item) && !item.for_sale" class="py-2 text-center text-sm text-muted">{{ i18n.t('item_only_chests_hint') }}</p>
        <BuyButton v-else :item="item" :busy="busy" @buy="buy(item)" />
      </template>
    </ItemSheet>

    <OsSheet :open="Boolean(selectedChest)" :title="shownChest && chestName(shownChest)" size="sm" @close="selectedChest = null">
      <template v-if="shownChest">
        <div class="grid h-44 place-items-center rounded-xl bg-[var(--os-panel-raised)]"><ChestIcon :variant="shownChest.id" class-name="h-28 w-28 object-contain" /></div>
        <p class="mt-4 text-sm leading-relaxed text-muted">{{ chestText(shownChest) }}. {{ i18n.t('shop_chest_opens') }}</p>
      </template>
      <template v-if="shownChest" #footer><BuyButton :item="shownChest" :busy="busy" @buy="buyChest(shownChest)" /></template>
    </OsSheet>

    <OsSheet :open="Boolean(selectedPack)" :title="shownPack?.name" @close="selectedPack = null">
      <template v-if="shownPack">
        <p v-if="shownPack.description" class="text-sm leading-relaxed text-muted">{{ shownPack.description }}</p>
        <h3 class="os-section mb-3 mt-5">{{ i18n.t('shop_pack_contents') }}</h3>
        <div class="grid grid-cols-2 gap-3">
          <ItemCard v-for="item in packItems" :key="item.id" :item="item" :show-change="false" @open="selected = item" />
        </div>
      </template>
      <template v-if="shownPack && !shownPack.owned" #footer><BuyButton :item="shownPack" :busy="busy" @buy="buy(shownPack)" /></template>
    </OsSheet>

    <ChestOpening v-if="openedChest" :reward="openedChest" @close="closeChest" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import { Check, CloudOff, Gift, Package, RefreshCcw, Sparkles } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import OsTabs from '@/components/os/OsTabs.vue';
import PageHead from '@/components/os/PageHead.vue';
import BuyButton from '@/components/items/BuyButton.vue';
import ItemCard from '@/components/items/ItemCard.vue';
import ItemSheet from '@/components/items/ItemSheet.vue';
import PriceTag from '@/components/items/PriceTag.vue';
import ChestOpening from '@/components/shop/ChestOpening.vue';
import ShopRow from '@/components/shop/ShopRow.vue';
import ChestIcon from '@/components/ui/ChestIcon.vue';
import ItemIcon from '@/components/ui/ItemIcon.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useRouletteStore } from '@/stores/roulette';
import { useShopStore } from '@/stores/shop';
import { useChests } from '@/composables/useChests';
import { useEquipment } from '@/composables/useEquipment';
import { formatHoursLeft } from '@/utils/duration';
import { canAfford, COSMETIC_TYPES, effectLine, isConsumable, isCosmetic, isGear, itemId } from '@/utils/items';
import { isRouletteTicket } from '@/utils/rouletteTicket';

const PAGE = 12;

const auth = useAuthStore();
const shop = useShopStore();
const roulette = useRouletteStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const route = useRoute();
const router = useRouter();
const { openedChest, openChest } = useChests();
const { saving, isEquipped, toggleEquip } = useEquipment();

// ── Carga ────────────────────────────────────────────────────
const ready = ref(false);
const failed = ref(false);
const load = async () => {
  failed.value = false;
  try {
    // El inventario hace falta para comparar cada pieza con la que llevas.
    await Promise.all([shop.fetchCosmetics(), shop.fetchDailyShop(), shop.fetchInventory(), auth.user || auth.fetchProfile()]);
    ready.value = true;
  } catch (error) {
    failed.value = error.response?.status !== 401;
  }
};

const now = ref(Date.now());
let clock;
onMounted(() => {
  load();
  clock = setInterval(() => { now.value = Date.now(); }, 15_000);
});
onUnmounted(() => clearInterval(clock));
const timeLeft = computed(() => formatHoursLeft(new Date(shop.nextRotation).getTime() - now.value));
// Al agotarse el plazo, el mercader ya tiene otras ofertas.
watch(() => shop.nextRotation && new Date(shop.nextRotation).getTime() <= now.value, (expired) => {
  if (expired) shop.fetchDailyShop(true).catch(() => {});
});

// ── Pestañas y filtros, también en la dirección: /tienda?tab=customization&cat=border ──
const tabs = computed(() => [
  { id: 'gear', label: i18n.t('shop_tab_gear') },
  { id: 'customization', label: i18n.t('shop_tab_custom') },
]);
const tab = computed(() => (route.query.tab === 'customization' ? 'customization' : 'gear'));
const category = computed(() => (COSMETIC_TYPES.includes(route.query.cat) ? route.query.cat : 'all'));
const setTab = (id) => router.replace({ query: id === 'gear' ? {} : { tab: id } });
const setCategory = (type) => router.replace({ query: { tab: 'customization', ...(type === 'all' ? {} : { cat: type }) } });

// ── Catálogo ─────────────────────────────────────────────────
const gems = computed(() => auth.user?.reppy_gems || 0);
const catalogue = computed(() => [...shop.cosmetics].sort((a, b) => a.price - b.price || a.price_gems - b.price_gems));
const ticket = computed(() => catalogue.value.find(isRouletteTicket));
const potions = computed(() => catalogue.value.filter((item) => isConsumable(item) && !isRouletteTicket(item)));
const packs = computed(() => catalogue.value.filter((item) => item.type === 'bundle'));
const cosmeticTypes = computed(() => ['all', ...COSMETIC_TYPES.filter((type) => catalogue.value.some((item) => item.type === type))]);
// Primero lo que se puede comprar, luego lo que solo sale en cofres y al final lo que ya tienes.
const shelf = (item) => (item.owned ? 2 : item.for_sale ? 0 : 1);
const cosmetics = computed(() => catalogue.value
  .filter((item) => isCosmetic(item) && (category.value === 'all' || item.type === category.value))
  .sort((a, b) => shelf(a) - shelf(b)));
const shownCount = ref(PAGE);
watch([tab, category], () => { shownCount.value = PAGE; });

const CHEST_NAMES = { normal: 'chest_normal', epic: 'chest_epic', legendary: 'chest_legendary' };
const chestName = (chest) => (CHEST_NAMES[chest.id] ? i18n.t(CHEST_NAMES[chest.id]) : chest.name);
const chestText = ({ id, contents: { coins, items: [min, max] } }) => i18n.t(`shop_chest_has_${id}`, { coins: i18n.n(coins), min, max });

// ── Fichas abiertas. `shown…` guarda lo último, para que no se vacíen mientras se cierran ──
const selected = ref(null);
const selectedChest = ref(null);
const selectedPack = ref(null);
const packItems = ref([]);
const lastOf = (source) => {
  const last = ref(null);
  watch(source, (value) => { if (value) last.value = value; });
  return last;
};
const shownChest = lastOf(selectedChest);
const shownPack = lastOf(selectedPack);

const openPack = async (pack) => {
  packItems.value = [];
  selectedPack.value = pack;
  try {
    packItems.value = (await axios.get(`/api/shop/bundle/${pack.id}/contents`)).data.items;
  } catch {
    notifications.notify(i18n.t('shop_load_failed'), 'error');
  }
};

// ── Comprar ──────────────────────────────────────────────────
const busy = ref(false);
/** Hace una compra (o recoge un regalo) y pone el saldo nuevo. Devuelve si ha ido bien. */
const pay = async (action, errorKey) => {
  if (busy.value) return false;
  busy.value = true;
  try {
    const data = await action();
    const coins = data.remaining_coins ?? data.reppy_coins;
    const left = data.remaining_gems ?? data.reppy_gems;
    if (auth.user && coins !== undefined) auth.user.reppy_coins = coins;
    if (auth.user && left !== undefined) auth.user.reppy_gems = left;
    return data;
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t(errorKey), 'error');
    return false;
  } finally {
    busy.value = false;
  }
};

const buy = async (item) => {
  const done = await pay(async () => (await axios.post(`/api/shop/buy/${itemId(item)}`)).data, 'shop_buy_failed');
  if (!done) return;
  // Lo que se lleva puesto se queda abierto, ya con el botón de equipar.
  selected.value = isGear(item) || isCosmetic(item) ? { ...item, owned: true } : null;
  selectedPack.value = null;
  if (isRouletteTicket(item)) {
    roulette.checkStatus(true);
    roulette.openModal();
  } else {
    notifications.notify(i18n.t('shop_bought', { name: item.name }), 'success');
  }
  // El ticket sube de precio con cada compra, y un pack puede traer cosas de las ofertas.
  Promise.all([shop.fetchCosmetics(true), shop.fetchDailyShop(true), shop.fetchInventory(true)]).catch(() => {});
};

const buyChest = async (chest) => {
  const done = await pay(() => shop.buyChest(chest.id), 'shop_buy_failed');
  if (!done) return;
  selectedChest.value = null;
  try {
    await openChest(chest.id);
  } catch {
    notifications.notify(i18n.t('shop_chest_unopened'), 'warning');
  }
};
const closeChest = () => {
  openedChest.value = null;
  Promise.all([auth.fetchProfile(true), shop.fetchInventory(true), shop.fetchCosmetics(true), shop.fetchDailyShop(true)]).catch(() => {});
};

const claimGift = async (deal) => {
  const gift = await pay(() => shop.claimDailyReward(deal.id), 'shop_gift_failed');
  if (gift) notifications.notify(i18n.t(gift.type === 'coins' ? 'shop_gift_coins' : 'shop_gift_gems', { n: gift.amount }), 'success');
};
const renew = async () => {
  if (await pay(() => shop.refreshDailyShop(), 'shop_refresh_failed')) notifications.notify(i18n.t('shop_refreshed'), 'success');
};
const equip = async (item) => {
  if (await toggleEquip(item)) selected.value = null;
};
</script>
