import { ref } from 'vue';
import axios from 'axios';
import { useAuthStore } from '@/stores/auth';
import { useBadgesStore } from '@/stores/badges';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { isClaimable, rewardText } from '@/utils/missions';

/** Misiones activas: cargarlas y cobrarlas. Lo usan el panel y la página de misiones. */
export function useMissions() {
  const authStore = useAuthStore();
  const badgesStore = useBadgesStore();
  const i18n = useI18nStore();
  const notifications = useNotificationStore();

  const missions = ref([]);
  const nextReset = ref(null);
  const loading = ref(true);
  const failed = ref(false);
  const claimingId = ref(null);

  // Las que se pueden cobrar primero, luego las del día y después las especiales.
  const order = (m) => (isClaimable(m) ? 0 : 10) + (m.is_daily ? 0 : 1);

  const load = async () => {
    try {
      const { data } = await axios.get('/api/missions', { params: { t: Date.now() } });
      missions.value = (data.missions || []).sort((a, b) => order(a) - order(b));
      nextReset.value = data.next_reset;
      failed.value = false;
    } catch (error) {
      console.error('Error fetching missions:', error);
      failed.value = true;
    } finally {
      loading.value = false;
    }
  };

  const claim = async (mission) => {
    if (claimingId.value !== null) return;
    claimingId.value = mission.id;
    try {
      const { data } = await axios.post(`/api/missions/claim/${mission.id}`);
      mission.is_claimed = true;
      notifications.notify(i18n.t('challenge_claimed', { reward: rewardText(data, i18n) }), 'success');
      await Promise.all([authStore.fetchProfile(true), badgesStore.fetchBadges(true)]);
    } catch (error) {
      notifications.notify(error.response?.data?.message || i18n.t('dash_update_failed'), 'error');
      await load(); // otra pestaña pudo cobrarla antes
    } finally {
      claimingId.value = null;
    }
  };

  return { missions, nextReset, loading, failed, claimingId, load, claim };
}
