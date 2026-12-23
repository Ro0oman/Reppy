import { computed, ref } from 'vue';
import axios from 'axios';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';

// Cada tipo de cofre: su ruta en /api/boss, el contador de la persona que gasta y cómo se llama.
const CHESTS = {
  legendary: { path: 'open-legendary-chest', counter: 'legendary_chests', name: 'chest_legendary' },
  epic: { path: 'open-epic-chest', counter: 'epic_chests', name: 'chest_epic' },
  level: { path: 'open-level-chest', counter: 'level_chests', name: 'chest_level' },
  normal: { path: 'open-chest', counter: 'boss_chests', name: 'chest_normal' },
};
/** De mejor a peor. */
export const CHEST_KINDS = Object.keys(CHESTS);
export const chestName = (kind) => useI18nStore().t(CHESTS[kind]?.name || 'chest_normal');

export function useChests() {
  const authStore = useAuthStore();
  const opening = ref(false);
  /**
   * Lo que ha salido del cofre, para ChestOpening.vue: { chest, item, coins, rewards, reelItems }.
   * Al cerrarlo, quien lo enseña lo pone a null.
   */
  const openedChest = ref(null);

  const chestCount = (kind) => authStore.user?.[CHESTS[kind].counter] || 0;
  const chestTotal = computed(() => CHEST_KINDS.reduce((total, kind) => total + chestCount(kind), 0));

  /** Gasta un cofre. Si falla, lanza el error: quien llama decide qué decir. */
  const openChest = async (kind) => {
    if (opening.value) return;
    opening.value = true;
    try {
      const { data } = await axios.post(`/api/boss/${CHESTS[kind].path}`);
      openedChest.value = { ...data.reward, reelItems: data.reel_items };
      // El contador baja ya: uno desfasado deja pulsar «Abrir» otra vez y recibir un error.
      if (chestCount(kind) > 0) authStore.user[CHESTS[kind].counter] -= 1;
    } finally {
      opening.value = false;
      authStore.fetchProfile(true).catch(() => {});
    }
  };

  return { opening, openedChest, chestCount, chestTotal, openChest };
}
