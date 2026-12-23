import { useRouter } from 'vue-router';
import { formatDistanceToNow } from 'date-fns/formatDistanceToNow';
import { enUS } from 'date-fns/locale/en-US';
import { es } from 'date-fns/locale/es';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationsStore } from '@/stores/notifications';

/** Lo que comparten el desplegable de la campana y la página de avisos. */
export function useNotificationList() {
  const store = useNotificationsStore();
  const i18n = useI18nStore();
  const router = useRouter();

  const timeAgo = (date) => formatDistanceToNow(new Date(date), { addSuffix: true, locale: i18n.locale === 'es' ? es : enUS });

  const open = (notification) => {
    store.markAsRead(notification.id);
    router.push(notification.url);
  };

  return { store, timeAgo, open };
}
