// Me gusta y comentarios en las publicaciones del feed. Una publicación es el entreno de una
// persona en un día; su fila de `daily_summaries` se crea con la primera interacción.
//
// Todo lo que se guarda o se paga va en una transacción; misiones, estadísticas y avisos van
// después del COMMIT, porque usan otra conexión.
import { query, withTransaction } from '../db.js';
import { RequestError } from './input.js';
import { updateMissions } from './missions.js';
import { createNotification, createNotifications } from './notifications.js';
import { recalculateUserStats } from './stats.js';

const CHARISMA_XP = { LIKE: 5, COMMENT: 20 };
const CHARISMA_DAILY_CAP = 200;
const LIKE_COINS_FOR_AUTHOR = 5;
export const MAX_COMMENT_LENGTH = 1000;

const COMMENT_FIELDS = 'c.*, u.name AS user_name, u.avatar_url, b.css_value AS border_css';

/**
 * Id de la publicación de `ownerId` en `date`. Da un 404 si ese día no entrenó o si su perfil
 * es privado y quien mira no es su dueño.
 */
async function openPost(client, viewerId, ownerId, date) {
  const { rowCount } = await client.query(
    `SELECT 1 FROM reps r JOIN users u ON u.id = r.user_id
     WHERE r.user_id = $1 AND r.date = $2 AND (u.is_private IS NOT TRUE OR u.id = $3)
     LIMIT 1`,
    [ownerId, date, viewerId]
  );
  if (rowCount === 0) throw new RequestError(404, 'Publicación no encontrada');

  await client.query(
    'INSERT INTO daily_summaries (user_id, date) VALUES ($1, $2) ON CONFLICT (user_id, date) DO NOTHING', [ownerId, date]);
  const { rows } = await client.query('SELECT id FROM daily_summaries WHERE user_id = $1 AND date = $2', [ownerId, date]);
  return rows[0].id;
}

/**
 * Paga la XP de Carisma: una vez por publicación y tipo, y con tope diario.
 * Quien llama tiene bloqueada la fila del usuario, así que el tope no se salta en paralelo.
 * @returns {Promise<boolean>} si se ha pagado
 */
async function rewardCharisma(client, userId, summaryId, type) {
  const { rows: [{ today }] } = await client.query(
    `SELECT COALESCE(SUM(CASE action_type WHEN 'COMMENT' THEN ${CHARISMA_XP.COMMENT} ELSE ${CHARISMA_XP.LIKE} END), 0)::int AS today
     FROM social_xp_rewards WHERE user_id = $1 AND created_at > CURRENT_DATE`,
    [userId]
  );
  if (today >= CHARISMA_DAILY_CAP) return false;

  // Sin ON CONFLICT, repetir abortaba la transacción y se perdía el comentario entero.
  const { rowCount } = await client.query(
    'INSERT INTO social_xp_rewards (user_id, summary_id, action_type) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
    [userId, summaryId, type]
  );
  if (rowCount === 0) return false;
  await client.query('UPDATE users SET cha_xp = COALESCE(cha_xp, 0) + $1 WHERE id = $2', [CHARISMA_XP[type], userId]);
  return true;
}

/** Da o quita el me gusta de `viewerId`. Dárselo a uno mismo cuenta, pero no da nada. */
export async function toggleLike(viewerId, ownerId, date) {
  const result = await withTransaction(async (client) => {
    // En orden de id: dos personas dándose me gusta a la vez no se bloquean entre ellas.
    await client.query('SELECT id FROM users WHERE id = ANY($1) ORDER BY id FOR NO KEY UPDATE', [[viewerId, ownerId]]);
    const summaryId = await openPost(client, viewerId, ownerId, date);

    const { rowCount: removed } = await client.query(
      `DELETE FROM summary_interactions WHERE summary_id = $1 AND user_id = $2 AND type = 'LIKE'`, [summaryId, viewerId]);
    if (removed > 0) return { liked: false };

    await client.query(
      `INSERT INTO summary_interactions (summary_id, user_id, type) VALUES ($1, $2, 'LIKE')`, [summaryId, viewerId]);
    const rewarded = viewerId !== ownerId && await rewardCharisma(client, viewerId, summaryId, 'LIKE');
    if (rewarded) {
      await client.query('UPDATE users SET reppy_coins = reppy_coins + $1 WHERE id = $2', [LIKE_COINS_FOR_AUTHOR, ownerId]);
    }
    return { liked: true, rewarded };
  });

  if (result.rewarded) {
    await updateMissions(viewerId, { social_likes: 1 });
    await recalculateUserStats(viewerId);
  }
  return result;
}

/** Avisa al autor del me gusta, solo la primera vez (quitarlo y ponerlo no vuelve a avisar). */
export async function notifyLike(viewerId, ownerId, date) {
  const { rowCount } = await query(
    `SELECT 1 FROM notifications
     WHERE user_id = $1 AND type = 'LIKE' AND actor_id = $2 AND target_id = $3 AND target_user_id = $1 LIMIT 1`,
    [ownerId, viewerId, date]
  );
  if (rowCount === 0) {
    await createNotification(ownerId, 'LIKE', viewerId, 'le ha dado like a tu entrenamiento', date, ownerId);
  }
}

/** Publica un comentario. Lo devuelve con la misma forma que `listComments`. */
export async function addComment(viewerId, ownerId, date, content) {
  const comment = await withTransaction(async (client) => {
    await client.query('SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE', [viewerId]);
    const summaryId = await openPost(client, viewerId, ownerId, date);

    // Doble toque en «Publicar».
    const { rowCount: repeated } = await client.query(
      `SELECT 1 FROM summary_interactions
       WHERE summary_id = $1 AND user_id = $2 AND type = 'COMMENT' AND content = $3
         AND created_at > CURRENT_TIMESTAMP - INTERVAL '5 seconds'`,
      [summaryId, viewerId, content]
    );
    if (repeated > 0) throw new RequestError(409, 'Ese comentario ya está publicado');

    const { rows: [{ id }] } = await client.query(
      `INSERT INTO summary_interactions (summary_id, user_id, type, content) VALUES ($1, $2, 'COMMENT', $3) RETURNING id`,
      [summaryId, viewerId, content]
    );
    // Autor y comentarista siguen el hilo: les llegan las respuestas.
    await client.query(
      `INSERT INTO summary_comment_subscribers (summary_id, user_id)
       SELECT $1, id FROM users WHERE id = ANY($2) ON CONFLICT DO NOTHING`,
      [summaryId, [viewerId, ownerId]]
    );
    const rewarded = await rewardCharisma(client, viewerId, summaryId, 'COMMENT');

    const { rows } = await client.query(
      `SELECT ${COMMENT_FIELDS}
       FROM summary_interactions c
       JOIN users u ON u.id = c.user_id
       LEFT JOIN items b ON b.id = u.equipped_border_id
       WHERE c.id = $1`,
      [id]
    );
    return { ...rows[0], rewarded };
  });

  if (comment.rewarded) await recalculateUserStats(viewerId);
  return comment;
}

/** Avisa del comentario al autor y al resto de la gente que sigue el hilo. */
export async function notifyComment(viewerId, ownerId, date, summaryId) {
  const { rows } = await query(
    'SELECT user_id FROM summary_comment_subscribers WHERE summary_id = $1 AND user_id <> $2', [summaryId, viewerId]);
  await createNotifications('COMMENT', viewerId, rows.map(({ user_id: userId }) => ({
    userId,
    content: userId === ownerId ? 'ha comentado en tu publicación' : 'ha respondido en una publicación que sigues',
    targetId: date,
    targetUserId: ownerId,
  })));
}

/** Comentarios de una publicación, del más antiguo al más nuevo. Vacío si no puede verla. */
export async function listComments(summaryId, viewerId) {
  const { rows } = await query(
    `SELECT ${COMMENT_FIELDS}
     FROM summary_interactions c
     JOIN daily_summaries ds ON ds.id = c.summary_id
     JOIN users owner ON owner.id = ds.user_id
     JOIN users u ON u.id = c.user_id
     LEFT JOIN items b ON b.id = u.equipped_border_id
     WHERE c.summary_id = $1 AND c.type = 'COMMENT' AND (owner.is_private IS NOT TRUE OR owner.id = $2)
     ORDER BY c.created_at ASC, c.id ASC`,
    [summaryId, viewerId]
  );
  return rows;
}
