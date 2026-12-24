import { useRouter } from 'vue-router';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationsStore } from '@/stores/notifications';
import { timeAgo } from '@/utils/timeAgo';

/** Lo que comparten el desplegable de la campana y la página de avisos. */
export function useNotificationList() {
  const store = useNotificationsStore();
  const i18n = useI18nStore();
  const router = useRouter();

  const open = (notification) => {
    store.markAsRead(notification.id);
    router.push(notification.url);
  };

  return { store, timeAgo: (date) => timeAgo(date, i18n.locale), open };
}
