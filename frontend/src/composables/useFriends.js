import { ref } from 'vue';
import axios from 'axios';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

// La misma lista en todas las pantallas que la usan; se vuelve a pedir al abrir cada una.
const friends = ref([]);
const state = ref('loading'); // loading | ready | failed
let owner = null; // de quién es la lista

/** Tus amigos, y añadir o quitar a alguien. */
export function useFriends() {
  const auth = useAuthStore();
  const i18n = useI18nStore();
  const notifications = useNotificationStore();

  const load = async () => {
    if (owner !== auth.user?.id) {
      owner = auth.user?.id;
      friends.value = [];
    }
    if (!friends.value.length) state.value = 'loading';
    try {
      const { data } = await axios.get('/api/social/list');
      friends.value = data.sort((a, b) => a.name.localeCompare(b.name));
      state.value = 'ready';
    } catch (error) {
      console.error('[friends] load failed', error);
      if (!friends.value.length) state.value = 'failed';
    }
  };

  const isFriend = (id) => friends.value.some((friend) => friend.id === id);

  const add = async (person) => {
    try {
      await axios.post('/api/social/add', { friendId: person.id });
      notifications.notify(i18n.t('friend_added'), 'success');
      await load();
    } catch (error) {
      notifications.notify(error.response?.data?.message || i18n.t('friend_add_failed'), 'error');
    }
  };

  const remove = (person) => {
    const confirmed = async () => {
      try {
        await axios.delete(`/api/social/remove/${encodeURIComponent(person.id)}`);
        friends.value = friends.value.filter((friend) => friend.id !== person.id);
        notifications.notify(i18n.t('friend_removed'), 'success');
      } catch (error) {
        console.error('[friends] remove failed', error);
        notifications.notify(i18n.t('friend_remove_failed'), 'error');
      }
    };
    notifications.confirm(i18n.t('friend_remove_title', { name: person.name }), i18n.t('friend_remove_confirm'), confirmed, { label: i18n.t('friend_remove'), danger: true });
  };

  return { friends, state, load, isFriend, add, remove };
}
