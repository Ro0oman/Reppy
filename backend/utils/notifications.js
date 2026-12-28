import { query } from '../db.js';
import { sendToUser } from '../socketManager.js';
import { notificationTexts } from './notificationTexts.js';
import { lightAvatar } from './presence.js';
import { sendPushNotification } from './pushNotifications.js';

const post = ({ target_id: date, target_user_id: author }) => `/social?date=${date}&user=${encodeURIComponent(author)}`;
const duel = ({ target_id: id }) => `/pvp/${id}`;
const challenges = () => '/social?tab=challenges';

// Página que abre cada tipo de aviso. Lo que dice está en notificationTexts.js; su icono y su color, en
// frontend/src/utils/notificationKinds.js.
const URLS = {
  LIKE: post,
  COMMENT: (n) => `${post(n)}&action=comment`,
  FRIEND_ADDED: ({ actor_id: friend }) => (friend ? `/profile/${friend}` : '/social?tab=rankings'),
  PVP_CHALLENGE: duel,
  PVP_ACCEPTED: duel,
  CHALLENGE_RECEIVED: challenges,
  CHALLENGE_ACCEPTED: challenges,
  LEVEL_UP: () => '/profile',
  NEW_CHEST: () => '/inventory',
  BOSS_DEFEATED: () => '/dashboard',
  STREAK_REWARD: () => '/dashboard',
  MISSION_COMPLETED: () => '/missions',
  QUEST_COMPLETED: () => '/campana',
  QUEST_FAILED: () => '/campana',
};

/** Página de la web que explica un aviso (una fila de `notifications`), sin idioma: `/es` lo pone el router. */
export const notificationUrl = (notification) => URLS[notification.type]?.(notification) ?? '/notifications';

/**
 * Guarda un aviso por destinatario y se lo envía en directo y por push. No lanza nunca.
 *
 * Se guarda en los dos idiomas: la campana enseña el de la pantalla, y el push va en el de cada persona.
 *
 * @param {string} type  uno de los de notificationTexts.js
 * @param {string|null} actorId  quien lo provoca. A uno mismo no se le avisa de lo que hace
 * @param {Array<{userId: string, vars?: object, targetId?: string|number|null, targetUserId?: string|null}>} recipients
 *        `vars`: los datos de la frase. `targetId`: día del entrenamiento, duelo… `targetUserId`: de
 *        quién es ese entrenamiento, si no es de quien recibe el aviso
 */
export async function createNotifications(type, actorId, recipients) {
  const others = recipients.filter(({ userId }) => userId !== actorId);
  if (others.length === 0) return;

  try {
    const texts = others.map(({ vars }) => notificationTexts(type, vars));
    const column = (pick) => others.map((recipient) => (pick(recipient) == null ? null : String(pick(recipient))));
    const { rows } = await query(
      `WITH saved AS (
         INSERT INTO notifications (user_id, type, actor_id, content, content_en, target_id, target_user_id)
         SELECT r.user_id, $1::varchar, $2::varchar, r.es, r.en, r.target_id, COALESCE(r.target_user_id, r.user_id)
         FROM unnest($3::varchar[], $4::text[], $5::text[], $6::varchar[], $7::varchar[]) AS r(user_id, es, en, target_id, target_user_id)
         RETURNING *
       )
       SELECT saved.*, actor.name AS actor_name, actor.avatar_url AS actor_avatar
       FROM saved LEFT JOIN users actor ON actor.id = saved.actor_id`,
      [type, actorId, column(r => r.userId), texts.map(({ es }) => es.body), texts.map(({ en }) => en.body),
        column(r => r.targetId), column(r => r.targetUserId)]
    );

    for (const notification of rows) {
      const url = notificationUrl(notification);
      const photo = lightAvatar(notification.actor_avatar);
      const { user_id: userId, actor_name: actor } = notification;
      sendToUser(userId, 'notification', { ...notification, actor_avatar: photo, url });
      sendPushNotification(userId, {
        type,
        vars: others.find((recipient) => recipient.userId === userId).vars,
        actor,
        url,
        icon: photo || undefined,
        // Los que no vienen de nadie se sustituyen entre ellos: tres misiones de golpe, un aviso.
        tag: actorId ? undefined : type,
      });
    }
  } catch (error) {
    console.error(`[NOTIFICATIONS] No se pudo crear el aviso ${type}:`, error);
  }
}

/** Como `createNotifications`, para una sola persona. */
export const createNotification = (userId, type, { actorId = null, ...details } = {}) =>
  createNotifications(type, actorId, [{ userId, ...details }]);
