<template>
  <OsSheet :title="i18n.t('wheels_title')" :dismissible="!spinning" @close="roulette.closeModal()">
    <fieldset class="min-w-0" :disabled="spinning"><OsTabs v-model="wheel" :tabs="tabs" :label="i18n.t('wheels_title')" /></fieldset>

    <div class="wheel">
      <svg :key="wheel" viewBox="0 0 100 100" class="wheel__disc" :style="{ transform: `rotate(${rotation}deg)` }" aria-hidden="true">
        <g v-for="slice in slices" :key="slice.id">
          <path :d="slice.path" :style="{ fill: slice.color }" class="wheel__slice" />
          <g v-if="slice.iconSize" :transform="`rotate(${slice.middle} 50 50)`">
            <component :is="ICONS[slice.type]" :x="50 - slice.iconSize / 2" y="5" :size="slice.iconSize" color="#fff" />
            <text v-if="slice.value && slice.size > 20" x="50" y="19" text-anchor="middle" class="wheel__value">{{ slice.value }}</text>
          </g>
        </g>
        <circle cx="50" cy="50" r="49.5" class="wheel__rim" />
      </svg>
      <span class="wheel__hub" aria-hidden="true"><Dices class="h-5 w-5" /></span>
      <span class="wheel__pointer" aria-hidden="true"></span>
    </div>

    <!-- Lo que ha tocado -->
    <div v-if="prize" role="status" class="os-card os-card--accent flex items-center gap-4 p-4">
      <span class="os-tile !h-14 !w-14">
        <ItemVisual v-if="prize.item" :item="prize.item" small />
        <ChestIcon v-else-if="prize.type === 'chest'" :variant="prize.rarity" class-name="h-10 w-10 object-contain" />
        <component :is="ICONS[prize.type]" v-else class="h-7 w-7" :class="prize.type === 'coins' ? 'text-amber-500' : 'text-primary-500'" />
      </span>
      <div class="min-w-0 flex-1">
        <p class="text-sm text-muted">{{ i18n.t('wheel_won') }}</p>
        <p class="text-xl font-semibold text-foreground">{{ prize.item?.name || nameOf(prize) }}</p>
        <p v-if="prize.item" class="text-sm text-muted">{{ effectLine(prize.item) }}</p>
      </div>
      <router-link v-if="prize.item || prize.type === 'chest'" :to="{ name: 'inventory', params: { lang: i18n.locale }, query: { tab: 'bag' } }" class="os-command os-command--sm os-command--secondary shrink-0" @click="roulette.closeModal()">{{ i18n.t(prize.item ? 'wheel_see' : 'wheel_open') }}</router-link>
    </div>

    <!-- El próximo giro -->
    <div class="mt-4 space-y-2 text-center">
      <button v-if="freeSpin || ticketSpin" type="button" class="os-command w-full" :disabled="spinning" @click="spin(wheel === 'daily' ? 'daily-spin' : 'spin')">
        <Loader2 v-if="spinning" class="h-4 w-4 animate-spin" />{{ i18n.t(spinning ? 'wheel_spinning' : freeSpin ? 'wheel_spin_free' : 'wheel_spin_ticket') }}
      </button>
      <button v-else-if="wheel === 'quick'" type="button" class="os-command os-command--secondary w-full" :disabled="spinning || Boolean(missing)" @click="spin('buy-and-spin')">
        <Loader2 v-if="spinning" class="h-4 w-4 animate-spin" />{{ i18n.t(spinning ? 'wheel_spinning' : 'wheel_spin_extra') }}<PriceTag v-if="!spinning" :item="extraSpin" />
      </button>
      <p v-if="!spinning" class="text-sm text-muted">{{ hint }}</p>
    </div>

    <details class="wheel__odds">
      <summary class="flex min-h-[48px] cursor-pointer items-center justify-between font-medium text-foreground">{{ i18n.t('wheel_odds') }}<ChevronDown class="h-5 w-5 text-muted transition-transform" /></summary>
      <ul class="os-rows">
        <li v-for="slice in slices" :key="slice.id" class="flex items-center gap-3 py-2.5 text-sm">
          <i class="h-2.5 w-2.5 shrink-0 rounded-full" :style="{ background: slice.color }" aria-hidden="true"></i>
          <span class="min-w-0 flex-1 text-foreground">{{ nameOf(slice) }}</span>
          <span class="os-num text-muted">{{ i18n.pct(slice.size / 3.6) }}</span>
        </li>
      </ul>
    </details>
  </OsSheet>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useNow } from '@vueuse/core';
import axios from 'axios';
import { ChevronDown, Coins, Dices, FlaskConical, Gem, Gift, Loader2 } from 'lucide-vue-next';
import ItemVisual from '@/components/items/ItemVisual.vue';
import PriceTag from '@/components/items/PriceTag.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import OsTabs from '@/components/os/OsTabs.vue';
import ChestIcon from '@/components/ui/ChestIcon.vue';
import { chestName } from '@/composables/useChests';
import { useAuthStore } from '@/stores/auth';
import { useBadgesStore } from '@/stores/badges';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useRouletteStore } from '@/stores/roulette';
import { useShopStore } from '@/stores/shop';
import { celebrate } from '@/utils/celebrate';
import { formatHoursLeft } from '@/utils/duration';
import { effectLine, shortfallLabel } from '@/utils/items';
import { normalizeRarity, rarityColor } from '@/utils/rarity';
import { WHEELS } from '@/utils/wheels';

// Las dos ruletas: la de cada 4 horas, con giros extra por gemas o ticket, y la diaria.
const auth = useAuthStore();
const badges = useBadgesStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const roulette = useRouletteStore();
const shop = useShopStore();

const ICONS = { coins: Coins, gems: Gem, consumable: FlaskConical, chest: Gift };
const CHESTS = { level: 'level', boss: 'normal', epic: 'epic' }; // como los llama el servidor → como los llama la app
const SPIN_MS = 4000;

const wheel = computed({ get: () => roulette.variant, set: (id) => { roulette.variant = id; } });
const tabs = computed(() => [
  { id: 'quick', label: i18n.t('wheel_tab_quick') },
  { id: 'daily', label: i18n.t('wheel_tab_daily') },
]);
const spinning = ref(false);
const rotation = ref(0);
const prize = ref(null);

// ── La rueda ─────────────────────────────────────────────────
const nameOf = ({ type, value, rarity }) => {
  if (type === 'coins') return i18n.tn('reward_coins', value);
  if (type === 'gems') return i18n.tn('reward_gems', value);
  return type === 'chest' ? chestName(CHESTS[rarity]) : i18n.t(`wheel_potion_${normalizeRarity(rarity)}`);
};
/** El color dice qué toca; en las monedas, cuantas más, más vivo. */
const colorOf = ({ type, rarity }, share) => {
  if (type === 'coins') return `color-mix(in srgb, var(--os-blue) ${Math.round(30 + 70 * share)}%, #0b0d12)`;
  if (type === 'gems') return 'var(--os-success)';
  return type === 'chest' ? 'color-mix(in srgb, var(--os-orange) 60%, #8a1c00)' : rarityColor(rarity); // más oscuro que la poción legendaria
};
const pointAt = (degrees) => {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return `${50 + 49.5 * Math.cos(angle)} ${50 + 49.5 * Math.sin(angle)}`;
};
const slices = computed(() => {
  const all = WHEELS[wheel.value];
  const amounts = all.filter(({ type }) => type === 'coins').map(({ value }) => value);
  let start = 0;
  return all.map((slice) => {
    const from = start;
    start += slice.size;
    const width = (slice.size / 360) * 2 * Math.PI * 40; // a la altura del icono
    return {
      ...slice,
      start: from,
      middle: from + slice.size / 2,
      color: colorOf(slice, amounts.length > 1 ? amounts.indexOf(slice.value) / (amounts.length - 1) : 0.6),
      iconSize: width < 4.5 ? 0 : Math.min(8, width * 0.7),
      path: `M 50 50 L ${pointAt(from)} A 49.5 49.5 0 ${slice.size > 180 ? 1 : 0} 1 ${pointAt(start)} Z`,
    };
  });
});

// ── Cuándo se puede girar ────────────────────────────────────
const now = useNow({ interval: 1000 });
const nextAt = computed(() => (wheel.value === 'daily' ? roulette.dailyNextSpinAt : roulette.nextSpinAt));
const msLeft = computed(() => (nextAt.value ? Math.max(0, new Date(nextAt.value) - now.value) : 0));
const freeSpin = computed(() => msLeft.value === 0 && (wheel.value === 'daily' ? roulette.dailyCanSpin : roulette.canSpin));
const ticketSpin = computed(() => wheel.value === 'quick' && !freeSpin.value && roulette.hasTicket);
const extraSpin = computed(() => ({ price_gems: roulette.extraSpinCost }));
const missing = computed(() => shortfallLabel(extraSpin.value, auth.user));
const hint = computed(() => {
  if (freeSpin.value) return i18n.t(wheel.value === 'daily' ? 'wheel_hint_daily' : 'wheel_hint_quick');
  const next = i18n.t('wheel_next', { time: formatHoursLeft(msLeft.value) });
  if (ticketSpin.value) return `${i18n.tn('wheel_tickets_left', roulette.ticketCount)} · ${next}`;
  return wheel.value === 'quick' && missing.value ? `${missing.value} · ${next}` : next;
});

const refresh = (force) => (wheel.value === 'daily' ? roulette.checkDailyStatus(force) : roulette.checkStatus(force));
watch(wheel, () => {
  prize.value = null;
  rotation.value = 0;
  refresh();
});
watch(msLeft, (left, before) => { if (left === 0 && before > 0) refresh(true); });
onMounted(() => refresh());

// ── Girar ────────────────────────────────────────────────────
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** `path`: el giro gratis o con ticket ('spin'), el diario ('daily-spin') o el de gemas ('buy-and-spin'). */
const spin = async (path) => {
  // Antes de pedirlo: con un ticket en el inventario, un doble clic gastaba dos giros.
  if (spinning.value) return;
  spinning.value = true;
  prize.value = null;
  try {
    const { data } = await axios.post(`/api/roulette/${path}`);
    if (wheel.value === 'daily') roulette.setDailySpun();
    else if (path === 'spin' && !roulette.nextSpinAt) roulette.setSpun();

    // Unas vueltas y a parar con el premio arriba, en un punto cualquiera de su hueco.
    const slice = slices.value.find(({ id }) => id === data.prize.id);
    const landing = slice.start + slice.size * (0.2 + Math.random() * 0.6);
    rotation.value = (Math.ceil(rotation.value / 360) + 5 + Math.floor(Math.random() * 3)) * 360 + 360 - landing;
    await wait(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SPIN_MS);

    prize.value = data.prize;
    navigator.vibrate?.(20);
    if (slice.size < 40) celebrate();
    Object.assign(auth.user, { reppy_coins: data.new_coins, reppy_gems: data.new_gems });
    if (data.prize.type === 'chest') auth.fetchProfile(true).catch(() => {});
    if (data.prize.item) shop.fetchInventory(true);
    badges.fetchBadges();
    await refresh(true);
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('x_wheel_error'), 'error');
    refresh(true);
  } finally {
    spinning.value = false;
  }
};
</script>

<style scoped>
.wheel { position: relative; width: min(280px, 100%); margin: 20px auto 24px; }
.wheel__disc { display: block; width: 100%; height: auto; transition: transform 4s cubic-bezier(0.1, 0, 0.2, 1); }
.wheel__slice { stroke: var(--os-panel); stroke-width: 0.6; }
.wheel__rim { fill: none; stroke: var(--os-line-strong); stroke-width: 1; }
.wheel__value { fill: #fff; font: 600 5.5px var(--os-font-body); }
.wheel__hub { position: absolute; inset: 0; display: grid; place-items: center; width: 52px; height: 52px; margin: auto; border: 1px solid var(--os-line-strong); border-radius: 9999px; background: var(--os-panel); color: var(--os-muted); }
.wheel__pointer { position: absolute; top: -8px; left: 50%; width: 22px; height: 22px; transform: translateX(-50%); background: var(--os-text); clip-path: polygon(0 0, 100% 0, 50% 100%); }

.wheel__odds { margin-top: 16px; border-top: 1px solid var(--os-line); }
.wheel__odds summary { list-style: none; }
.wheel__odds summary::-webkit-details-marker { display: none; }
.wheel__odds[open] summary svg { transform: rotate(180deg); }
@media (prefers-reduced-motion: reduce) { .wheel__disc { transition: none; } }
</style>
