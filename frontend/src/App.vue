<template>
  <div class="os-shell relative min-h-screen overflow-x-clip text-foreground selection:bg-primary-500/30"
    :class="authStore.user?.background_css ? 'has-custom-bg bg-transparent' : 'bg-background'">

    <!-- Fondo cosmético equipado, y un velo para que el texto se siga leyendo encima -->
    <BackgroundEffect :background-css="authStore.user?.background_css" />
    <div v-if="authStore.user?.background_css" class="pointer-events-none fixed inset-0 z-[-1]"
      :class="authStore.user.background_css.includes('{') ? 'bg-background/60' : 'bg-background/25'"></div>

    <!-- ═══ Con sesión: barra lateral (escritorio) + barra superior y menú inferior (móvil) ═══ -->
    <nav v-if="showChrome" class="os-rail hidden lg:flex" :aria-label="i18n.t('nav_main')">
      <router-link :to="{ name: 'dashboard', params: { lang: i18n.locale } }" class="os-rail__logo" aria-label="Reppy">R<span class="os-rail__word">EPPY</span></router-link>
      <router-link v-for="nav in railLinks" :key="nav.id" :to="linkTo(nav.id)"
        class="os-rail__item" :class="{ 'os-rail__item--active': isActive(nav.id) }" :aria-current="isActive(nav.id) ? 'page' : undefined">
        <component :is="nav.icon" class="h-5 w-5" />
        <span>{{ i18n.t(nav.label) }}</span>
        <i v-if="nav.id === 'inventory' && hasNewInInventory" class="os-rail__dot" aria-hidden="true"></i>
      </router-link>

      <div class="flex-1"></div>

      <button type="button" class="os-rail__item os-rail__wallet" :aria-label="walletLabel" @click="showEconomy = true">
        <span class="os-num"><Coins class="h-4 w-4 text-amber-500" />{{ compactNumber(authStore.user?.reppy_coins) }}</span>
        <span class="os-num"><Gem class="h-4 w-4 text-primary-500" />{{ compactNumber(authStore.user?.reppy_gems) }}</span>
      </button>
      <WheelsMenu :quick-cooldown="quickCooldown" :daily-cooldown="dailyCooldown" placement="rail" button-class="relative" />
      <button ref="bellButton" type="button" class="os-rail__item" :aria-expanded="showNotifications" @click="showNotifications = !showNotifications">
        <Bell class="h-5 w-5" />
        <span>{{ i18n.t('notif_dropdown_title') }}</span>
        <b v-if="notifStore.unreadCount > 0" class="os-count os-rail__count">{{ notifStore.unreadCount }}</b>
      </button>
      <router-link v-if="authStore.user?.is_admin" :to="linkTo('admin')" class="os-rail__item" :class="{ 'os-rail__item--active': isActive('admin') }">
        <Shield class="h-5 w-5" />
        <span>{{ i18n.t('dock_admin') }}</span>
      </router-link>
      <router-link :to="linkTo('profile')" class="os-rail__item" :class="{ 'os-rail__item--active': isActive('profile') }">
        <User class="h-5 w-5" />
        <span>{{ i18n.t('dock_profile') }}</span>
      </router-link>
    </nav>

    <Teleport to="body">
      <div v-if="showNotifications" ref="notifPopover" class="os-notif-pop fixed bottom-4 left-[84px] z-[150]">
        <NotificationsDropdown @close="showNotifications = false" />
      </div>
    </Teleport>

    <nav v-if="showChrome" class="os-topstrip lg:hidden" :aria-label="i18n.t('nav_main')">
      <router-link :to="{ name: 'dashboard', params: { lang: i18n.locale } }" class="os-topstrip__logo" aria-label="Reppy">R</router-link>
      <button type="button" class="os-topstrip__wallet os-num" :aria-label="walletLabel" @click="showEconomy = true">
        <span><Coins class="h-4 w-4 text-amber-500" />{{ compactNumber(authStore.user?.reppy_coins) }}</span>
        <span><Gem class="h-4 w-4 text-primary-500" />{{ compactNumber(authStore.user?.reppy_gems) }}</span>
      </button>
      <WheelsMenu :quick-cooldown="quickCooldown" :daily-cooldown="dailyCooldown" button-class="os-iconbtn" />
      <router-link :to="{ name: 'notifications', params: { lang: i18n.locale } }" class="os-iconbtn"
        :aria-label="notifStore.unreadCount > 0 ? i18n.t('notif_unread', { n: notifStore.unreadCount }) : i18n.t('notif_dropdown_title')">
        <Bell class="h-5 w-5" />
        <b v-if="notifStore.unreadCount > 0" class="os-count os-topstrip__count">{{ notifStore.unreadCount }}</b>
      </router-link>
      <router-link :to="linkTo('profile')" class="os-iconbtn" :aria-label="i18n.t('nav_profile')">
        <AvatarFrame :src="authStore.user?.avatar_url" :size="28" />
      </router-link>
    </nav>

    <PublicNav v-else-if="!chromeless && $route.name !== 'login'" />

    <main class="flex min-w-0 flex-1 flex-col overflow-x-clip" :class="[chromeless ? '' : 'pt-4', showChrome ? 'lg:pl-[76px]' : '']">
      <router-view v-slot="{ Component }">
        <transition name="fade" mode="out-in">
          <component :is="Component" @start="onStartAction" @view-profile="openProfile" />
        </transition>
      </router-view>
    </main>

    <AppFooter v-if="!chromeless" :class="showChrome ? 'os-footer--docked lg:pl-[100px]' : ''" />

    <nav v-if="showDock" class="os-dock lg:hidden" :aria-label="i18n.t('nav_main')">
      <router-link v-for="nav in dockLinks" :key="nav.id" :to="linkTo(nav.id)"
        class="os-dock__item" :class="{ 'os-dock__item--active': isActive(nav.id) }" :aria-current="isActive(nav.id) ? 'page' : undefined">
        <span :class="nav.id === 'dashboard' ? 'os-dock__train' : 'os-dock__icon'">
          <component :is="nav.icon" :class="nav.id === 'dashboard' ? 'h-6 w-6' : 'h-[22px] w-[22px]'" />
          <i v-if="nav.id === 'inventory' && hasNewInInventory" class="os-dock__dot" aria-hidden="true"></i>
        </span>
        <span>{{ i18n.t(nav.label) }}</span>
      </router-link>
    </nav>

    <!-- ═══ Piezas globales ═══ -->
    <NotificationToast />
    <ConfirmDialog />
    <template v-if="authStore.isAuthenticated">
      <LuckyWheel :show="rouletteStore.showModal" @close="rouletteStore.closeModal()" @spun="onSpun" />
      <DamageNumbers />
      <EconomySheet :open="showEconomy" @close="showEconomy = false" />
      <PushPrompt />
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch, computed, defineAsyncComponent } from 'vue';
import axios from 'axios';
import { onClickOutside, onKeyStroke } from '@vueuse/core';
import { useRouter, useRoute } from 'vue-router';
import { Bell, ClipboardList, Coins, Gem, LayoutDashboard, Package, Shield, ShoppingBag, Swords, User, Users } from 'lucide-vue-next';
import { useAuthStore } from './stores/auth';
import { useI18nStore } from './stores/i18n';
import { useNotificationsStore } from './stores/notifications';
import { useNotificationStore } from './stores/notification';
import { useSocketStore } from './stores/socket';
import { useRouletteStore } from './stores/roulette';
import { useShopStore } from './stores/shop';
import { useBadgesStore } from './stores/badges';
import { useFeatureSeenStore } from './stores/featureSeen';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import AppFooter from '@/components/system/AppFooter.vue';
import BackgroundEffect from '@/components/system/BackgroundEffect.vue';
import NotificationToast from '@/components/system/NotificationToast.vue';
import PublicNav from '@/components/system/PublicNav.vue';
import WheelsMenu from '@/components/system/WheelsMenu.vue';
import ConfirmDialog from '@/components/modals/ConfirmDialog.vue';

// Solo hacen falta con sesión: quien llega a la portada o al blog no los descarga.
const LuckyWheel = defineAsyncComponent(() => import('@/components/shop/LuckyWheel.vue'));
const DamageNumbers = defineAsyncComponent(() => import('@/components/system/DamageNumbers.vue'));
const NotificationsDropdown = defineAsyncComponent(() => import('@/components/system/NotificationsDropdown.vue'));
const PushPrompt = defineAsyncComponent(() => import('@/components/system/PushPrompt.vue'));
const EconomySheet = defineAsyncComponent(() => import('@/components/system/EconomySheet.vue'));

const socketStore = useSocketStore();
const rouletteStore = useRouletteStore();
const shopStore = useShopStore();
const badgesStore = useBadgesStore();
const featureSeenStore = useFeatureSeenStore();
const authStore = useAuthStore();
const i18n = useI18nStore();
const notifStore = useNotificationsStore();
const toastStore = useNotificationStore();
const router = useRouter();
const route = useRoute();

const showEconomy = ref(false);

// El duelo ocupa toda la pantalla: lleva su propia salida.
const chromeless = computed(() => route.name === 'pvp');
const showChrome = computed(() => authStore.isAuthenticated && !chromeless.value);
const showDock = showChrome;

const compactNumber = (n) => new Intl.NumberFormat(i18n.locale === 'es' ? 'es-ES' : 'en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(n) || 0);
const walletLabel = computed(() => i18n.t('nav_wallet', { coins: authStore.user?.reppy_coins || 0, gems: authStore.user?.reppy_gems || 0 }));

// ── Navegación ───────────────────────────────────────────────
const railLinks = [
  { id: 'dashboard', label: 'dock_train', icon: LayoutDashboard },
  { id: 'routines', label: 'dock_routines', icon: ClipboardList },
  { id: 'shop', label: 'dock_shop', icon: ShoppingBag },
  { id: 'inventory', label: 'dock_inventory', icon: Package },
  { id: 'social', label: 'dock_social', icon: Users },
];

// En el centro, elevado, lo que se hace a diario: entrenar.
const dockLinks = [
  { id: 'shop', label: 'dock_shop', icon: ShoppingBag },
  { id: 'inventory', label: 'dock_inventory', icon: Package },
  { id: 'dashboard', label: 'dock_train', icon: Swords },
  { id: 'social', label: 'dock_social', icon: Users },
  { id: 'profile', label: 'dock_profile', icon: User },
];

const linkTo = (id) => ({ name: id, params: { lang: i18n.locale, ...(id === 'profile' ? { userId: authStore.user?.id } : {}) } });
// Pantallas a las que se entra desde «Entrenar» y no están en el menú.
const TRAIN_ROUTES = ['battle', 'campaign-map', 'campaign-battle', 'campaign-bestiary', 'achievements', 'missions'];
const isActive = (id) => {
  if (id === 'dashboard' && TRAIN_ROUTES.includes(route.name)) return true;
  // El perfil de otra persona no es «Perfil» en el menú.
  return route.name === id && (id !== 'profile' || !route.params.userId || route.params.userId === authStore.user?.id);
};

const hasNewInInventory = computed(() => badgesStore.inventory_new || badgesStore.chests_total > 0);

// ── Desplegable de avisos (escritorio) ───────────────────────
const showNotifications = ref(false);
const notifPopover = ref(null);
const bellButton = ref(null);
onClickOutside(notifPopover, () => { showNotifications.value = false; }, { ignore: [bellButton] });
onKeyStroke('Escape', () => { showNotifications.value = false; });
watch(() => route.fullPath, () => { showNotifications.value = false; });

// ── Ruletas ──────────────────────────────────────────────────
const onSpun = (variant) => {
  if (variant === 'daily') rouletteStore.setDailySpun();
  else rouletteStore.setSpun();
};

const nowTs = ref(Date.now());
let rouletteClock = null;

/** «2h 14m», «37m» o «<1m» hasta que una ruleta se recargue; null si está lista o no se sabe. */
const formatRemaining = (nextAt) => {
  if (!nextAt) return null;
  const remaining = new Date(nextAt).getTime() - nowTs.value;
  if (remaining <= 0) return null;
  const totalMinutes = Math.ceil(remaining / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return minutes > 0 ? `${minutes}m` : '<1m';
};
const quickCooldown = computed(() => formatRemaining(rouletteStore.nextSpinAt));
const dailyCooldown = computed(() => formatRemaining(rouletteStore.dailyNextSpinAt));

// Al acabar la espera se vuelve a preguntar, y el botón se activa solo.
watch(quickCooldown, (val) => { if (!val && !rouletteStore.canSpin) rouletteStore.checkStatus(true); });
watch(dailyCooldown, (val) => { if (!val && !rouletteStore.dailyCanSpin) rouletteStore.checkDailyStatus(true); });

watch(() => rouletteStore.showModal, (open) => {
  if (!import.meta.env.SSR) document.body.style.overflow = open ? 'hidden' : '';
});

// ── Eventos de las páginas ───────────────────────────────────
const openProfile = (id) => router.push({ name: 'profile', params: { lang: i18n.locale, userId: id } });
const onStartAction = () => router.push({ name: authStore.isAuthenticated ? 'social' : 'login', params: { lang: i18n.locale } });

// ── Arranque ─────────────────────────────────────────────────
/** Desbloquea los logros pendientes y los anuncia, todos en un aviso (una vez por carga de la app). */
const checkAchievements = async () => {
  try {
    const { data } = await axios.get('/api/achievements');
    const names = (data.newly_unlocked || []).map((key) => i18n.t('ach_name_' + key));
    if (!names.length) return;
    toastStore.notify(names.length > 2
      ? i18n.t('ach_unlocked_many', { n: names.length, names: i18n.list(names.slice(0, 2)) })
      : i18n.tn('ach_unlocked', names.length, { names: i18n.list(names) }), 'success');
  } catch { /* los logros no deben molestar si falla */ }
};

watch(() => authStore.isAuthenticated, (loggedIn) => {
  if (import.meta.env.SSR) return;
  if (!loggedIn) {
    socketStore.disconnect();
    return;
  }
  // Los canales de presencia exigen sesión: abrirlos para visitantes daba un 401.
  socketStore.init();
  authStore.fetchProfile().catch(() => {}); // sin conexión se sigue con el perfil guardado
  shopStore.fetchInventory();
  rouletteStore.checkStatus();
  rouletteStore.checkDailyStatus();
  notifStore.fetchNotifications();
  badgesStore.fetchBadges();
  featureSeenStore.load();
  checkAchievements();
}, { immediate: true });

// Al tocar un aviso del móvil con la app abierta, el service worker pide aquí su página.
const onWorkerMessage = ({ data }) => { if (data?.type === 'open') router.push(data.url); };

onMounted(() => {
  rouletteClock = setInterval(() => { nowTs.value = Date.now(); }, 1000);
  navigator.serviceWorker?.addEventListener('message', onWorkerMessage);
});

onUnmounted(() => {
  if (rouletteClock) clearInterval(rouletteClock);
  navigator.serviceWorker?.removeEventListener('message', onWorkerMessage);
});
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active { transition: opacity 0.18s var(--os-ease); }
.fade-enter-from,
.fade-leave-to { opacity: 0; }

/* Las clases scoped ganan a hidden/lg:hidden de Tailwind por orden de cascada,
   así que qué barra se ve en cada tamaño se decide aquí. */
@media (max-width: 1023.98px) {
  .os-rail { display: none !important; }
  .os-footer--docked { padding-bottom: calc(var(--os-dock) + 24px); }
}
@media (min-width: 1024px) {
  .os-topstrip, .os-dock { display: none !important; }
}

/* ── Barra lateral ── */
.os-rail {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 60;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  width: 76px;
  padding: 18px 0;
  border-right: 1px solid var(--os-line);
  background: var(--os-ink);
}
.os-rail__logo {
  margin-bottom: 14px;
  color: var(--os-blue);
  font: 700 1.5rem / 1 var(--os-font-display);
}
.os-rail__word { display: none; }
.os-rail__item {
  position: relative;
  display: grid;
  place-items: center;
  gap: 4px;
  width: 100%;
  min-height: 56px;
  padding: 8px 0;
  color: var(--os-muted);
  font: 500 0.6875rem / 1.2 var(--os-font-body);
  transition: color var(--os-dur-fast) var(--os-ease), background-color var(--os-dur-fast) var(--os-ease);
}
.os-rail__item:hover { color: var(--os-text); }
.os-rail__item--active { background: var(--os-panel-raised); color: var(--os-blue); }
.os-rail__wallet { color: var(--os-text); font-size: 0.75rem; }
.os-rail__wallet span { display: flex; align-items: center; gap: 6px; }
.os-rail__count { position: absolute; top: 6px; right: 14px; }
.os-rail__dot,
.os-dock__dot {
  position: absolute;
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background: var(--os-blue);
}
.os-rail__dot { top: 8px; right: 16px; }

/* ── Barra superior del móvil ── */
.os-topstrip {
  position: sticky;
  top: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: calc(8px + env(safe-area-inset-top)) 10px 8px;
  border-bottom: 1px solid var(--os-line);
  background: var(--os-ink);
}
.os-topstrip__logo {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  margin-right: auto;
  border-radius: var(--os-radius);
  background: var(--os-blue);
  color: #fff;
  font: 700 1.1rem var(--os-font-display);
}
.os-topstrip__wallet {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 40px;
  padding: 0 10px;
  border-radius: var(--os-radius);
  color: var(--os-text);
  font-size: 0.875rem;
  font-weight: 500;
}
.os-topstrip__wallet span { display: inline-flex; align-items: center; gap: 5px; }
.os-topstrip__count { position: absolute; top: 2px; right: 0; box-shadow: 0 0 0 2px var(--os-ink); }

/* ── Menú inferior del móvil ── */
.os-dock {
  position: fixed;
  inset: auto 0 0;
  z-index: 60;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  padding: 0 4px env(safe-area-inset-bottom);
  border-top: 1px solid var(--os-line);
  background: var(--os-ink);
}
.os-dock__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  height: 64px;
  padding-bottom: 10px;
  color: var(--os-muted);
  font: 500 0.6875rem / 1.2 var(--os-font-body);
  transition: color var(--os-dur-fast) var(--os-ease);
}
.os-dock__item--active { color: var(--os-blue); }
.os-dock__icon { position: relative; }
.os-dock__dot { top: -3px; right: -5px; box-shadow: 0 0 0 2px var(--os-ink); }
.os-dock__train {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: var(--os-blue);
  color: #fff;
  box-shadow: 0 0 0 4px var(--os-ink);
}
</style>
