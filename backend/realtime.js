import express from 'express';
import { query } from './db.js';
import { authenticate } from './middleware.js';
import getPusher from './pusher.js';
import { parseId, sendError } from './utils/input.js';
import { liveId, presenceIdentity } from './utils/presence.js';
import { prestigeSql } from './utils/prestige.js';
import { getVisibleFight } from './utils/pvp_logic.js';

const router = express.Router();

const USER_CHANNEL = 'private-user-';
const FIGHT_CHANNEL = 'presence-pvp-';

/** Quién puede escuchar cada canal. Uno que no esté en esta lista no se autoriza. */
async function canListen(channel, userId) {
  if (channel === 'presence-global') return true;
  if (channel.startsWith(USER_CHANNEL)) return channel.slice(USER_CHANNEL.length) === userId;
  if (channel.startsWith(FIGHT_CHANNEL)) {
    const fightId = parseId(channel.slice(FIGHT_CHANNEL.length));
    return fightId !== null && await getVisibleFight(fightId, userId) !== null;
  }
  return false;
}

/**
 * Pusher pregunta aquí si quien se conecta puede entrar en un canal privado o de presencia.
 * La identidad sale del JWT y de la base de datos, nunca de lo que mande el cliente.
 */
router.post('/pusher/auth', authenticate, async (req, res) => {
  const { socket_id: socketId, channel_name: channel } = req.body ?? {};
  if (typeof socketId !== 'string' || !/^\d+\.\d+$/.test(socketId) || typeof channel !== 'string') {
    return res.status(400).json({ message: 'Petición no válida' });
  }

  try {
    if (!await canListen(channel, req.user.id)) {
      return res.status(403).json({ message: 'No puedes entrar en este canal' });
    }
    const pusher = getPusher();
    if (!pusher) return res.status(503).json({ message: 'El tiempo real no está disponible' });

    let member;
    if (channel.startsWith('presence-')) {
      const { rows: [user] } = await query(
        `SELECT id, name, avatar_url, current_level, is_private, ${prestigeSql('users')} FROM users WHERE id = $1`,
        [req.user.id]
      );
      member = { user_id: liveId(user), user_info: presenceIdentity(user) };
    }
    res.json(pusher.authorizeChannel(socketId, channel, member));
  } catch (error) {
    sendError(res, error, 'Error al autorizar el canal');
  }
});

// Ya no hace nada: quién está conectado lo sabe Pusher. Se conserva para las pestañas abiertas
// con una versión anterior de la web, que siguen llamando cada 30 segundos.
router.post('/test/ping', (req, res) => res.json({ ok: true }));

export default router;
