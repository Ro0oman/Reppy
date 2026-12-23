import express from 'express';
import { query, withTransaction } from './db.js';
import { authenticate } from './middleware.js';
import { createNotification } from './utils/notifications.js';
import { resolveExpiredChallenges } from './utils/challenges.js';
import { parseId, parseInteger, RequestError, sendError } from './utils/input.js';
import { economyLimiter } from './utils/rateLimiters.js';
import { findReachableUser } from './utils/user.js';

const router = express.Router();

const VALID_GOAL_TYPES = ['reps', 'damage'];
const GOAL = { min: 10, max: 100_000 };
// Cada reto ganado da monedas y gemas. Sin tope, dos cuentas de la misma persona podían
// retarse a 10 repeticiones una y otra vez.
const MAX_PER_PAIR_AND_DAY = 3;
/** Retos sin contestar que puede tener enviados una persona a la vez. */
const MAX_PENDING_SENT = 10;

const calcReward = (goalType, goalValue) => {
  if (goalType === 'reps') return {
    coins: Math.min(2000, Math.max(50,  Math.round(goalValue * 2))),
    gems:  Math.min(10,   Math.max(1,   Math.floor(goalValue / 100))),
  };
  return {
    coins: Math.min(2000, Math.max(50,  Math.round(goalValue * 0.04))),
    gems:  Math.min(10,   Math.max(1,   Math.floor(goalValue / 5000))),
  };
};

const challengeId = (req) => {
  const id = parseId(req.params.id);
  if (!id) throw new RequestError(404, 'Reto no encontrado');
  return id;
};

// GET /api/challenges — list my challenges (all statuses)
router.get('/', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    await resolveExpiredChallenges();

    const result = await query(`
      SELECT
        ac.*,
        u1.name AS challenger_name, u1.avatar_url AS challenger_avatar,
        u2.name AS challenged_name, u2.avatar_url AS challenged_avatar,
        uw.name AS winner_name
      FROM async_challenges ac
      JOIN users u1 ON u1.id = ac.challenger_id
      JOIN users u2 ON u2.id = ac.challenged_id
      LEFT JOIN users uw ON uw.id = ac.winner_id
      WHERE ac.challenger_id = $1 OR ac.challenged_id = $1
      ORDER BY ac.created_at DESC
      LIMIT 50
    `, [userId]);

    res.json(result.rows);
  } catch (error) {
    sendError(res, error, 'Error al cargar los retos');
  }
});

// POST /api/challenges — create a challenge
router.post('/', authenticate, economyLimiter, async (req, res) => {
  const challengerId = req.user.id;
  try {
    const { challengedId, goalType = 'reps', goalValue = 100 } = req.body || {};
    if (challengedId === challengerId) throw new RequestError(400, 'No puedes retarte a ti mismo');
    if (!VALID_GOAL_TYPES.includes(goalType)) throw new RequestError(400, 'Ese tipo de reto no existe');
    const goal = parseInteger(goalValue, GOAL);
    if (goal === null) throw new RequestError(400, `La meta tiene que ser un número entre ${GOAL.min} y ${GOAL.max}`);
    const rival = await findReachableUser(challengerId, challengedId);
    if (!rival) throw new RequestError(404, 'Ese atleta no existe');

    const challenge = await withTransaction(async (client) => {
      // Las dos filas, siempre en el mismo orden: dos retos cruzados a la vez no se duplican.
      await client.query('SELECT 1 FROM users WHERE id = ANY($1) ORDER BY id FOR NO KEY UPDATE', [[challengerId, rival.id]]);
      const { rows: [{ open, recent, sent }] } = await client.query(
        `SELECT COUNT(*) FILTER (WHERE between_us AND status IN ('pending', 'active'))::int AS open,
                COUNT(*) FILTER (WHERE between_us AND created_at > NOW() - INTERVAL '24 hours')::int AS recent,
                COUNT(*) FILTER (WHERE challenger_id = $1 AND status = 'pending')::int AS sent
         FROM (SELECT *, $2 IN (challenger_id, challenged_id) AS between_us
               FROM async_challenges WHERE $1 IN (challenger_id, challenged_id)) mine`,
        [challengerId, rival.id]);
      if (open > 0) throw new RequestError(409, 'Ya existe un reto activo con ese jugador');
      if (recent >= MAX_PER_PAIR_AND_DAY) {
        throw new RequestError(429, `Ya os habéis retado ${MAX_PER_PAIR_AND_DAY} veces en 24 horas. Prueba con otro rival.`);
      }
      if (sent >= MAX_PENDING_SENT) throw new RequestError(429, 'Tienes demasiados retos sin contestar. Cancela alguno antes de enviar más.');

      const { coins, gems } = calcReward(goalType, goal);
      const { rows: [row] } = await client.query(
        `INSERT INTO async_challenges (challenger_id, challenged_id, goal_type, goal_value, reward_coins, reward_gems)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [challengerId, rival.id, goalType, goal, coins, gems]);
      return row;
    });

    await createNotification(rival.id, 'CHALLENGE_RECEIVED', challengerId, 'te ha enviado un reto de 24h ⚔️', challenge.id);
    res.status(201).json(challenge);
  } catch (error) {
    sendError(res, error, 'Error al enviar el reto');
  }
});

// POST /api/challenges/:id/accept — las 24 horas empiezan a contar aquí.
router.post('/:id/accept', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    const { rows: [challenge] } = await query(
      `UPDATE async_challenges SET status = 'active', expires_at = NOW() + INTERVAL '24 hours'
       WHERE id = $1 AND challenged_id = $2 AND status = 'pending'
       RETURNING *`, [challengeId(req), userId]);
    if (!challenge) throw new RequestError(404, 'Reto no encontrado o ya contestado');

    await createNotification(challenge.challenger_id, 'CHALLENGE_ACCEPTED', userId, 'ha aceptado tu reto ⚔️ ¡Tenéis 24 horas!', challenge.id);
    res.json(challenge);
  } catch (error) {
    sendError(res, error, 'Error al aceptar el reto');
  }
});

// POST /api/challenges/:id/decline — lo rechaza quien lo recibe o lo cancela quien lo envió.
router.post('/:id/decline', authenticate, async (req, res) => {
  try {
    const { rows: [challenge] } = await query(
      `UPDATE async_challenges
       SET status = CASE WHEN challenged_id = $2 THEN 'declined' ELSE 'cancelled' END, resolved_at = NOW()
       WHERE id = $1 AND status = 'pending' AND (challenged_id = $2 OR challenger_id = $2)
       RETURNING status`, [challengeId(req), req.user.id]);
    if (!challenge) throw new RequestError(404, 'Reto no encontrado o ya contestado');
    res.json(challenge);
  } catch (error) {
    sendError(res, error, 'Error al rechazar el reto');
  }
});

export default router;
