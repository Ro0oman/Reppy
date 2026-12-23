import { computed, ref } from 'vue';
import axios from 'axios';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useShopStore } from '@/stores/shop';
import { useActiveBoosts } from '@/composables/useActiveBoosts';
import { normalizeStats } from '@/composables/useItemUpgrade';
import { formatDuration } from '@/utils/duration';
import { effectOf, isConsumable, itemId } from '@/utils/items';
import { rarityRank } from '@/utils/rarity';
import { isRouletteTicket } from '@/utils/rouletteTicket';

/** Las pociones que tienes, cuáles están haciendo efecto y usarlas. */
export function usePotions() {
  const auth = useAuthStore();
  const shop = useShopStore();
  const i18n = useI18nStore();
  const notifications = useNotificationStore();
  const { activeTypes } = useActiveBoosts();
  const using = ref(false);

  // De la más floja a la más fuerte; los tickets de ruleta, al final.
  const consumables = computed(() => shop.inventory
    .filter((item) => isConsumable(item) && (item.quantity ?? 1) > 0)
    .sort((a, b) => isRouletteTicket(a) - isRouletteTicket(b) || rarityRank(a.rarity) - rarityRank(b.rarity)));
  // Los tickets no hacen nada en combate.
  const potions = computed(() => consumables.value.filter((item) => !isRouletteTicket(item)));

  /** ¿Hay ya una poción del mismo tipo haciendo efecto? Hasta que acabe no se puede usar otra. */
  const isActive = (item) => {
    const stats = normalizeStats(item?.stats);
    return activeTypes.value.split(',').filter(Boolean).some((type) => (type === 'multiplier'
      ? stats.multiplier || stats.damage_multiplier
      : stats[type] || stats[`${type}_bonus`]));
  };

  /** Se toma la poción. Devuelve si ha ido bien. */
  const use = async (item) => {
    if (using.value) return false;
    using.value = true;
    try {
      const { data } = await axios.post(`/api/shop/activate/${itemId(item)}`);
      const seconds = (new Date(data.expiry) - Date.now()) / 1000;
      notifications.notify(i18n.t('potion_used', { effect: effectOf(item).effect, time: formatDuration(Math.round(seconds / 60) * 60) }), 'success');
      await Promise.all([shop.fetchInventory(true), auth.fetchProfile(true)]);
      return true;
    } catch (error) {
      notifications.notify(error.response?.data?.message || i18n.t('inv_activate_failed'), 'error');
      return false;
    } finally {
      using.value = false;
    }
  };

  return { consumables, potions, activeTypes, using, isActive, use };
}
