import { ref } from 'vue';
import axios from 'axios';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useShopStore } from '@/stores/shop';
import { itemId } from '@/utils/items';

/** Lo que llevas puesto (equipo y cosméticos), y ponértelo o quitártelo. */
export function useEquipment() {
  const auth = useAuthStore();
  const shop = useShopStore();
  const i18n = useI18nStore();
  const notifications = useNotificationStore();
  const saving = ref(false);

  const isEquipped = (item) => Boolean(item) && auth.user?.[`equipped_${item.type}_id`] === itemId(item);
  /** Lo que hay en ese hueco, o null. Sale del inventario, que es donde están sus atributos. */
  const equippedIn = (type) => shop.inventory.find((item) => item.type === type && isEquipped(item)) || null;

  /** Se lo pone, o se lo quita si ya lo llevaba. Devuelve si ha ido bien. */
  const toggleEquip = async (item) => {
    if (saving.value) return false;
    const wearing = isEquipped(item);
    saving.value = true;
    try {
      await axios.post(`/api/shop/equip/${wearing ? 0 : itemId(item)}?type=${item.type}`);
      // Con otra pieza puesta cambia también lo que suman las demás (`damage_change`).
      await Promise.all([auth.fetchProfile(true), shop.fetchInventory(true)]);
      notifications.notify(i18n.t(wearing ? 'item_unequipped' : 'item_now_equipped', { name: item.name }), 'success');
      return true;
    } catch (error) {
      notifications.notify(error.response?.data?.message || i18n.t('item_equip_failed'), 'error');
      return false;
    } finally {
      saving.value = false;
    }
  };

  return { saving, isEquipped, equippedIn, toggleEquip };
}
