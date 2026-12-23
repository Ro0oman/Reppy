import { ref } from 'vue';
import axios from 'axios';
import { useAuthStore } from '@/stores/auth';

// Cada tipo de cofre: su ruta en /api/boss y el contador de la persona que gasta.
const CHESTS = {
  legendary: { path: 'open-legendary-chest', counter: 'legendary_chests' },
  epic: { path: 'open-epic-chest', counter: 'epic_chests' },
  level: { path: 'open-level-chest', counter: 'level_chests' },
  normal: { path: 'open-chest', counter: 'boss_chests' },
};
/** De mejor a peor. */
export const CHEST_KINDS = Object.keys(CHESTS);

export function useChests() {
  const authStore = useAuthStore();
  const opening = ref(false);
  /**
   * Lo que ha salido del cofre, para ChestOpening.vue: { chest, item, coins, rewards, reelItems }.
   * Al cerrarlo, quien lo enseña lo pone a null.
   */
  const openedChest = ref(null);

  const chestCount = (kind) => authStore.user?.[CHESTS[kind].counter] || 0;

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

  return { opening, openedChest, chestCount, openChest };
}
