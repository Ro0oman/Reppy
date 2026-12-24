import { ref } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useCampaignStore } from '@/stores/campaign';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { rewardText } from '@/utils/missions';

/** Aceptar y cobrar misiones de los personajes de la campaña. `onChange` vuelve a pedir los datos. */
export function useQuestActions(onChange) {
  const campaign = useCampaignStore();
  const auth = useAuthStore();
  const i18n = useI18nStore();
  const notifications = useNotificationStore();
  const busy = ref(false);

  const run = async (request, message) => {
    if (busy.value) return;
    busy.value = true;
    const { ok, body } = await request();
    if (ok) notifications.notify(message(body), 'success');
    else notifications.notify(body.message, 'error');
    await onChange(); // también si falla: puede haber cambiado en otra pestaña
    busy.value = false;
  };

  return {
    busy,
    accept: (quest) => run(() => campaign.acceptQuest(quest.id),
      ({ status }) => i18n.t(status === 'completed' ? 'quest_passed' : 'quest_accepted')),
    claim: (quest) => run(async () => {
      const result = await campaign.claimQuest(quest.id);
      if (result.ok) auth.fetchProfile(true).catch(() => {});
      return result;
    }, (body) => i18n.t('challenge_claimed', { reward: rewardText(body, i18n) })),
  };
}
