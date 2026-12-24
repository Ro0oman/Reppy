import { ref } from 'vue';
import axios from 'axios';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useDamageStore } from '@/stores/damage';
import { getLocalDateString } from '@/utils/dateUtils.js';
import { markPushPromptEligible } from '@/utils/pushEligibility.js';
import { useAudio } from '@/composables/useAudio';
import { logError } from '@/utils/logger';
import { celebrate } from '@/utils/celebrate';
import { formatDuration } from '@/utils/duration';
import { settleCount } from '@/utils/countedSet';
import { rememberLog } from '@/utils/lastLog';

// Registrar una serie: POST /api/reps → número de daño y sonido → avisos → perfil al día. Lo usan
// RepsInput y «Repetir lo último». Devuelve la respuesta de la API, o null si ha fallado.
// `origin` ({ x, y } en % de la pantalla): sobre quién sale el número; sin él, en el centro.
export function useRepLogger() {
  const loading = ref(false);
  const { playHit } = useAudio();

  async function logReps({ count, exerciseType = 'pullups', addedWeight = 0, origin = null, timed = false, enemy = null } = {}) {
    const repsToSubmit = Math.max(1, Math.floor(Number(count) || 0));
    if (loading.value || repsToSubmit < 1) return null;

    const authStore = useAuthStore();
    const i18n = useI18nStore();
    const notificationStore = useNotificationStore();
    const damageStore = useDamageStore();

    loading.value = true;
    playHit();
    try {
      const today = getLocalDateString();
      const res = await axios.post('/api/reps', {
        count: repsToSubmit,
        date: today,
        exercise_type: exerciseType,
        added_weight: addedWeight || 0,
      });

      settleCount(exerciseType);
      rememberLog(authStore.user?.id, { exerciseType, count: repsToSubmit, addedWeight: addedWeight || 0, timed }, res.data.id,
        Math.round(res.data.damage_dealt_this_set ?? 0));

      if (res.data.first_hit) {
        notificationStore.notify(i18n.t('hits_first_reward', { coins: res.data.first_hit.coins, gems: res.data.first_hit.gems }), 'success');
        celebrate();
      }

      // Frente a un enemigo de campaña, el golpe que se ve es el que recibe él.
      const damageToAnimate = (enemy && res.data.campaign?.damage) || res.data.damage_dealt_this_set;
      if (damageToAnimate > 0) {
        damageStore.addDamage(damageToAnimate, exerciseType, origin?.x, origin?.y, res.data.is_crit);
      }

      // 5/7 weekly jackpot feedback.
      if (res.data.jackpot_awarded) {
        notificationStore.notify(i18n.t('replog_jackpot', { n: res.data.jackpot_coins }), 'success');
        celebrate({ particleCount: 120, spread: 90 });
      } else {
        // «+10 reps · +10 RC · 1.240 de daño»: lo que acaba de ganar, de un vistazo.
        const parts = [timed ? `+${formatDuration(repsToSubmit)}` : i18n.t('replog_reps', { n: repsToSubmit })];
        if (res.data.earnedCoins > 0) parts.push(i18n.t('replog_coins', { n: res.data.earnedCoins }));
        if (damageToAnimate > 0) parts.push(i18n.t('replog_damage', { n: i18n.n(damageToAnimate, 0) }));
        notificationStore.notify(parts.join(' · '), 'success');
      }

      // gem_vein skill perk: celebrate a lucky gem drop.
      if (res.data.gem_dropped) {
        notificationStore.notify(i18n.t('skilltree_gem_dropped'), 'success');
      }

      // Refresh global user state to sync header level/XP/coins.
      await authStore.fetchProfile(true);
      markPushPromptEligible();
      return res.data;
    } catch (error) {
      console.error('Error logging reps:', error);
      // Deja en el log QUÉ se intentaba registrar; el status y el cuerpo de la
      // respuesta los añade aparte el interceptor de axios del logger.
      logError('logReps falló', { exerciseType, count: repsToSubmit, addedWeight }, error);
      notificationStore.notify(error.response?.data?.message || i18n.t('replog_failed'), 'error');
      return null;
    } finally {
      loading.value = false;
    }
  }

  return { loading, logReps };
}
