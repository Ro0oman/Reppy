import express from 'express';
import { query, withTransaction } from './db.js';
import { authenticate, optionalAuthenticate } from './middleware.js';
import { parseText, RequestError, sendError } from './utils/input.js';
import { updateMissionProgress } from './utils/missions.js';
import { createNotification } from './utils/notifications.js';
import { prestigeSql } from './utils/prestige.js';
import { findReachableUser } from './utils/user.js';

const router = express.Router();

// Search public users by name or @username.
router.get('/search', optionalAuthenticate, async (req, res) => {
  // Sin «@» inicial y con los comodines de LIKE escapados: lo escrito se busca literal.
  const q = String(req.query.q || '').trim().replace(/^@/, '').replace(/[\\%_]/g, (c) => '\\' + c);
  if (!q) return res.json([]);

  try {
    const viewerId = req.user?.id || null;
    const result = await query(
      `SELECT u.id, u.name, u.username, u.avatar_url, u.total_reps, u.current_level,
              b.css_value as border_css,
              ${prestigeSql('u')},
              a.css_value as avatar_css
       FROM users u
       LEFT JOIN items b ON u.equipped_border_id = b.id
       LEFT JOIN items a ON u.equipped_avatar_id = a.id
       WHERE (u.name ILIKE $1 OR u.username ILIKE $1)
         AND u.is_private = false
         AND ($2::varchar IS NULL OR u.id != $2)
       ORDER BY u.total_reps DESC
       LIMIT 10`,
      [`%${q}%`, viewerId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error searching users:', error);
    res.status(500).json({ message: 'Error searching users' });
  }
});

// Columna lateral del feed: mi resumen, mi última actividad y a quién seguir.
router.get('/sidebar', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    const [me, recent, suggested] = await Promise.all([
      query(
        `SELECT
           (SELECT COUNT(DISTINCT date) FROM reps WHERE user_id = $1)::int AS workouts,
           (SELECT COUNT(*) FROM friendships WHERE user_id_2 = $1 AND status = 'accepted')::int AS followers,
           (SELECT COUNT(*) FROM friendships WHERE user_id_1 = $1 AND status = 'accepted')::int AS following`,
        [userId]
      ),
      query(
        `SELECT TO_CHAR(r.date, 'YYYY-MM-DD') AS date, ds.title, MAX(r.created_at) AS created_at
         FROM reps r
         LEFT JOIN daily_summaries ds ON ds.user_id = r.user_id AND ds.date::date = r.date
         WHERE r.user_id = $1
         GROUP BY r.date, ds.title
         ORDER BY r.date DESC
         LIMIT 1`,
        [userId]
      ),
      query(
        `SELECT u.id, u.name, u.username, u.avatar_url, u.current_level, b.css_value AS border_css
         FROM users u
         LEFT JOIN items b ON u.equipped_border_id = b.id
         WHERE u.id != $1
           AND u.is_private = false
           AND NOT EXISTS (
             SELECT 1 FROM friendships f
             WHERE (f.user_id_1 = $1 AND f.user_id_2 = u.id) OR (f.user_id_1 = u.id AND f.user_id_2 = $1)
           )
           AND EXISTS (SELECT 1 FROM reps r WHERE r.user_id = u.id AND r.date > CURRENT_DATE - 30)
         ORDER BY u.total_reps DESC
         LIMIT 5`,
        [userId]
      ),
    ]);
    res.json({ ...me.rows[0], recent: recent.rows[0] || null, suggested: suggested.rows });
  } catch (error) {
    console.error('Error fetching social sidebar:', error);
    res.status(500).json({ message: 'Error fetching sidebar' });
  }
});

// Add a friend
router.post('/add', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    const friendId = parseText(req.body?.friendId);
    if (friendId === userId) throw new RequestError(400, 'No puedes añadirte a ti');
    if (!friendId || !await findReachableUser(userId, friendId)) throw new RequestError(404, 'No encontramos a esa persona');

    await withTransaction(async (client) => {
      // Las dos filas y siempre en el mismo orden: si os añadís a la vez queda una sola amistad.
      await client.query('SELECT 1 FROM users WHERE id = ANY($1) ORDER BY id FOR NO KEY UPDATE', [[userId, friendId]]);
      const { rowCount } = await client.query(
        `INSERT INTO friendships (user_id_1, user_id_2)
         SELECT $1::varchar, $2::varchar WHERE NOT EXISTS (
           SELECT 1 FROM friendships
           WHERE (user_id_1 = $1 AND user_id_2 = $2) OR (user_id_1 = $2 AND user_id_2 = $1))`,
        [userId, friendId]
      );
      if (rowCount === 0) throw new RequestError(400, 'Ya sois amigos');
    });

    // Avisa a la otra persona (no crítico: createNotification ya captura sus errores).
    await createNotification(friendId, 'FRIEND_ADDED', userId, 'te ha añadido como amigo');

    // Mission: Social Friends (Absolute count)
    const friendCountRes = await query(
      'SELECT COUNT(*) as count FROM friendships WHERE user_id_1 = $1 OR user_id_2 = $1',
      [userId]
    );
    await updateMissionProgress(userId, 'social_friends', parseInt(friendCountRes.rows[0].count), false);

    res.json({ message: 'Friend added' });
  } catch (error) {
    sendError(res, error, 'No se ha podido añadir');
  }
});

// Remove a friend
router.delete('/remove/:friendId', authenticate, async (req, res) => {
  try {
    const result = await query(
      'DELETE FROM friendships WHERE (user_id_1 = $1 AND user_id_2 = $2) OR (user_id_1 = $2 AND user_id_2 = $1)',
      [req.user.id, req.params.friendId]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: 'Not friends' });
    res.json({ message: 'Friend removed' });
  } catch (error) {
    console.error('Error removing friend:', error);
    res.status(500).json({ message: 'Error removing friend' });
  }
});

// Get friends list
router.get('/list', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT u.id, u.name, u.avatar_url, u.total_reps, u.current_level,
              b.css_value as border_css,
              ${prestigeSql('u')},
              a.css_value as avatar_css
       FROM users u
       JOIN friendships f ON (f.user_id_1 = u.id OR f.user_id_2 = u.id)
       LEFT JOIN items b ON u.equipped_border_id = b.id
       LEFT JOIN items a ON u.equipped_avatar_id = a.id
       WHERE (f.user_id_1 = $1 OR f.user_id_2 = $1) AND u.id != $1`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching friends:', error);
    res.status(500).json({ message: 'Error fetching friends' });
  }
});

export default router;
