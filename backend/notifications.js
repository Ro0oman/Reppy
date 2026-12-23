import express from 'express';
import { query } from './db.js';
import { authenticate } from './middleware.js';
import { parseId, sendError } from './utils/input.js';
import { notificationUrl } from './utils/notifications.js';

const router = express.Router();

/** Los últimos 30 avisos, del más nuevo al más antiguo. `url`: página que abre cada uno. */
router.get('/', authenticate, async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT n.*, u.name AS actor_name, u.avatar_url AS actor_avatar
       FROM notifications n
       LEFT JOIN users u ON n.actor_id = u.id
       WHERE n.user_id = $1
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT 30`,
      [req.user.id]
    );
    res.json(rows.map((notification) => ({ ...notification, url: notificationUrl(notification) })));
  } catch (error) {
    sendError(res, error, 'Error al cargar los avisos');
  }
});

router.put('/read/:id', authenticate, async (req, res) => {
  try {
    const { rowCount } = await query(
      'UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2', [parseId(req.params.id), req.user.id]);
    if (rowCount === 0) return res.status(404).json({ message: 'Aviso no encontrado' });
    res.json({ message: 'Aviso leído' });
  } catch (error) {
    sendError(res, error, 'Error al marcar el aviso');
  }
});

router.put('/read-all', authenticate, async (req, res) => {
  try {
    await query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read IS NOT TRUE', [req.user.id]);
    res.json({ message: 'Avisos leídos' });
  } catch (error) {
    sendError(res, error, 'Error al marcar los avisos');
  }
});

export default router;
