import { query } from '../db.js';
import { sendToUser } from '../socketManager.js';
import { lightAvatar } from './presence.js';
import { sendPushNotification } from './pushNotifications.js';

const post = ({ target_id: date, target_user_id: author }) => `/social?date=${date}&user=${encodeURIComponent(author)}`;
const duel = ({ target_id: id }) => `/pvp/${id}`;
const challenges = () => '/social?tab=challenges';

// Título del push de cada tipo de aviso y página que abre al tocarlo.
// El icono y el color de cada tipo están en frontend/src/utils/notificationKinds.js.
const KINDS = {
  LIKE: { title: '💪 ¡Nuevo Like!', url: post },
  COMMENT: { title: '💬 Nuevo comentario', url: (n) => `${post(n)}&action=comment` },
  FRIEND_ADDED: { title: '🤝 Nueva amistad', url: ({ actor_id: friend }) => (friend ? `/profile/${friend}` : '/social?tab=rankings') },
  PVP_CHALLENGE: { title: '🥊 Desafío PvP', url: duel },
  PVP_ACCEPTED: { title: '🥊 ¡Tu duelo ha empezado!', url: duel },
  CHALLENGE_RECEIVED: { title: '⚔️ Nuevo reto de 24 horas', url: challenges },
  CHALLENGE_ACCEPTED: { title: '⚔️ ¡Reto aceptado!', url: challenges },
  LEVEL_UP: { title: '⭐ ¡Subida de nivel!', url: () => '/profile' },
  NEW_CHEST: { title: '🎁 ¡Nuevo cofre!', url: () => '/inventory' },
  BOSS_DEFEATED: { title: '⚔️ ¡Jefe derrotado!', url: () => '/dashboard' },
  STREAK_REWARD: { title: '🔥 ¡Premio de racha!', url: () => '/dashboard' },
  MISSION_COMPLETED: { title: '🎯 ¡Misión completada!', url: () => '/missions' },
  QUEST_COMPLETED: { title: '📜 ¡Misión de campaña completada!', url: () => '/campana' },
  QUEST_FAILED: { title: '😈 Pacto roto', url: () => '/campana' },
};

/** Página de la web que explica un aviso (una fila de `notifications`), sin idioma: `/es` lo pone el router. */
export const notificationUrl = (notification) => KINDS[notification.type]?.url(notification) ?? '/notifications';

/**
 * Guarda un aviso por destinatario y se lo envía en directo y por push. No lanza nunca.
 *
 * @param {string} type  una de las claves de KINDS
 * @param {string|null} actorId  quien lo provoca. A uno mismo no se le avisa de lo que hace
 * @param {Array<{userId: string, content: string, targetId?: string|number|null, targetUserId?: string|null}>} recipients
 *        `content` sigue a su nombre: «te ha retado…». `targetId`: día del entrenamiento, duelo…
 */
export async function createNotifications(type, actorId, recipients) {
  const others = recipients.filter(({ userId }) => userId !== actorId);
  if (others.length === 0) return;

  try {
    const column = (pick) => others.map((recipient) => (pick(recipient) == null ? null : String(pick(recipient))));
    const { rows } = await query(
      `WITH saved AS (
         INSERT INTO notifications (user_id, type, actor_id, content, target_id, target_user_id)
         SELECT r.user_id, $1::varchar, $2::varchar, r.content, r.target_id, COALESCE(r.target_user_id, r.user_id)
         FROM unnest($3::varchar[], $4::text[], $5::varchar[], $6::varchar[]) AS r(user_id, content, target_id, target_user_id)
         RETURNING *
       )
       SELECT saved.*, actor.name AS actor_name, actor.avatar_url AS actor_avatar
       FROM saved LEFT JOIN users actor ON actor.id = saved.actor_id`,
      [type, actorId, column(r => r.userId), column(r => r.content), column(r => r.targetId), column(r => r.targetUserId)]
    );

    for (const notification of rows) {
      const url = notificationUrl(notification);
      const photo = lightAvatar(notification.actor_avatar);
      const { user_id: userId, content, actor_name: actor } = notification;
      sendToUser(userId, 'notification', { ...notification, actor_avatar: photo, url });
      sendPushNotification(userId, {
        title: KINDS[type]?.title ?? '🔔 Reppy',
        body: actor ? `${actor} ${content}` : content,
        icon: photo || undefined,
        // Los que no vienen de nadie se sustituyen entre ellos: tres misiones de golpe, un aviso.
        tag: actorId ? undefined : type,
        data: { url, type },
      });
    }
  } catch (error) {
    console.error(`[NOTIFICATIONS] No se pudo crear el aviso ${type}:`, error);
  }
}

/** Como `createNotifications`, para una sola persona. */
export const createNotification = (userId, type, actorId, content, targetId = null, targetUserId = null) =>
  createNotifications(type, actorId, [{ userId, content, targetId, targetUserId }]);
