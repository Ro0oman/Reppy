import crypto from 'node:crypto';
import express from 'express';
import { query, withTransaction } from './db.js';
import { authenticate } from './middleware.js';
import { broadcastPvP } from './socketManager.js';
import { parseId, parseInteger, RequestError, sendError } from './utils/input.js';
import { createNotification } from './utils/notifications.js';
import { settleExpiredFights, triggerFightCleanup } from './utils/pvp_cleanup.js';
import { calculatePvpDamage, getVisibleFight, pvpCooldownLeft, PVP_EXERCISES } from './utils/pvp_logic.js';
import { economyLimiter } from './utils/rateLimiters.js';
import { findReachableUser } from './utils/user.js';

const router = express.Router();

// Lo que permite elegir PvpConfigModal.vue. Aquí solo se acotan los valores.
const ARENAS = ['Default Reppy', 'Dark Arena', 'Neon Gym', 'Forest Temple', 'Steel Dungeon', 'default'];
const LIMITS = { maxHp: { min: 500, max: 50_000 }, timeLimit: { min: 60, max: 1800 } };
const MAX_REPS_PER_SET = 500;
/** Retos sin contestar que puede tener enviados una persona a la vez. */
const MAX_PENDING_SENT = 10;

const fightId = (req) => {
  const id = parseId(req.params.id);
  if (!id) throw new RequestError(404, 'Pelea no encontrada');
  return id;
};

const visibleFight = async (req) => {
  const fight = await getVisibleFight(fightId(req), req.user.id);
  if (!fight) throw new RequestError(404, 'Pelea no encontrada');
  return fight;
};

/** Nombre de una arena de la lista o la dirección https de una imagen. */
const parseArena = (value) => {
  if (value == null || value === '') return 'default';
  if (ARENAS.includes(value)) return value;
  if (typeof value === 'string' && value.length <= 500 && URL.canParse(value) && new URL(value).protocol === 'https:') return value;
  throw new RequestError(400, 'El fondo tiene que ser una arena de la lista o un enlace https a una imagen');
};

const parseExercises = (value = ['pullups', 'pushups', 'dips']) => {
  const exercises = Array.isArray(value) ? [...new Set(value)] : [];
  if (exercises.length === 0 || exercises.some(exercise => !PVP_EXERCISES.includes(exercise))) {
    throw new RequestError(400, 'Elige al menos un ejercicio de la lista');
  }
  return exercises;
};

const parseLimit = (value, fallback, { min, max }, name) => {
  const number = value == null ? fallback : parseInteger(value, { min, max });
  if (number === null) throw new RequestError(400, `${name} tiene que estar entre ${min} y ${max}`);
  return number;
};

// 0. Get My Fights
router.get('/my-fights', authenticate, async (req, res) => {
  triggerFightCleanup();
  try {
    const result = await query(
      `SELECT f.id, f.challenger_id, f.challenged_id, f.status, f.hp1, f.hp2, f.max_hp, f.time_limit, f.battlefield,
              f.allowed_exercises, f.anticheat_enabled, f.winner_id, f.damage1, f.damage2,
              f.created_at, f.started_at, f.ended_at,
              u1.name as challenger_name, u1.avatar_url as challenger_avatar,
              u2.name as challenged_name, u2.avatar_url as challenged_avatar
       FROM pvp_fights f
       JOIN users u1 ON f.challenger_id = u1.id
       JOIN users u2 ON f.challenged_id = u2.id
       WHERE f.challenger_id = $1 OR f.challenged_id = $1
       ORDER BY f.created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    sendError(res, error, 'Error al cargar los combates');
  }
});

// 1. Create Challenge
router.post('/challenge', authenticate, economyLimiter, async (req, res) => {
  const challengerId = req.user.id;
  try {
    const body = req.body || {};
    if (challengerId === body.challengedId) throw new RequestError(400, 'No puedes retarte a ti mismo');
    const arena = parseArena(body.battlefield);
    const exercises = parseExercises(body.allowedExercises);
    const maxHp = parseLimit(body.maxHp, 5000, LIMITS.maxHp, 'La vida');
    const timeLimit = parseLimit(body.timeLimit, 60, LIMITS.timeLimit, 'El tiempo en segundos');
    const rival = await findReachableUser(challengerId, body.challengedId);
    if (!rival) throw new RequestError(404, 'Ese atleta no existe');

    const fight = await withTransaction(async (client) => {
      // Las dos filas, siempre en el mismo orden: dos retos cruzados a la vez no se duplican.
      await client.query('SELECT 1 FROM users WHERE id = ANY($1) ORDER BY id FOR NO KEY UPDATE', [[challengerId, rival.id]]);
      const { rows: [{ between, sent }] } = await client.query(
        `SELECT COUNT(*) FILTER (WHERE challenger_id IN ($1, $2) AND challenged_id IN ($1, $2))::int AS between,
                COUNT(*) FILTER (WHERE challenger_id = $1 AND status = 'pending')::int AS sent
         FROM pvp_fights
         WHERE (challenger_id = $1 OR challenged_id = $1)
           AND (status = 'pending' OR (status = 'active' AND started_at + make_interval(secs => time_limit) > CURRENT_TIMESTAMP))`,
        [challengerId, rival.id]);
      if (between > 0) throw new RequestError(409, 'Ya tenéis un duelo pendiente o en marcha');
      if (sent >= MAX_PENDING_SENT) throw new RequestError(429, 'Tienes demasiados retos sin contestar. Cancela alguno antes de enviar más.');

      // La semilla decide los críticos: aleatoria de verdad y nunca sale del servidor.
      const { rows: [row] } = await client.query(
        `INSERT INTO pvp_fights (challenger_id, challenged_id, status, max_hp, time_limit, battlefield, allowed_exercises, anticheat_enabled, hp1, hp2, seed)
         VALUES ($1, $2, 'pending', $3, $4, $5, $6, $7, $3, $3, $8)
         RETURNING id, challenger_id, challenged_id, status, max_hp, time_limit, battlefield, allowed_exercises, anticheat_enabled, created_at`,
        [challengerId, rival.id, maxHp, timeLimit, arena, JSON.stringify(exercises), body.anticheatEnabled !== false,
          crypto.randomBytes(16).toString('hex')]);
      return row;
    });

    await createNotification(rival.id, 'PVP_CHALLENGE', challengerId, 'te ha retado a un duelo PvP ⚔', fight.id, rival.id);
    res.json(fight);
  } catch (error) {
    sendError(res, error, 'Error al enviar el reto');
  }
});

// 2. Accept & Start Challenge
router.post('/:id/accept', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    const id = fightId(req);
    // El propio UPDATE decide: aceptar dos veces a la vez no reinicia el reloj.
    const { rows: [started] } = await query(
      `UPDATE pvp_fights SET status = 'active', started_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND challenged_id = $2 AND status = 'pending'
       RETURNING challenger_id`, [id, userId]);
    if (!started) {
      const fight = await visibleFight(req);
      if (fight.challenged_id !== userId) throw new RequestError(403, 'No eres el destinatario de este reto');
      throw new RequestError(409, 'El reto ya no está pendiente');
    }

    await query('INSERT INTO pvp_events (fight_id, user_id, type) VALUES ($1, $2, $3)', [id, userId, 'start']);
    broadcastPvP(id, 'start', { userId });
    // El reloj ya corre: quien retó tiene que enterarse aunque no esté en la pantalla del duelo.
    await createNotification(started.challenger_id, 'PVP_ACCEPTED', userId, 'ha aceptado tu duelo ⚔ ¡Ya ha empezado!', id, started.challenger_id);
    res.json(await visibleFight(req));
  } catch (error) {
    sendError(res, error, 'Error al aceptar el reto');
  }
});

// 3. Rechazar (quien lo recibe) o cancelar (quien lo envió). Solo mientras está pendiente.
router.post('/:id/decline', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    const id = fightId(req);
    const { rows: [closed] } = await query(
      `UPDATE pvp_fights
       SET status = CASE WHEN challenged_id = $2 THEN 'declined' ELSE 'cancelled' END, ended_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND status = 'pending' AND (challenger_id = $2 OR challenged_id = $2)
       RETURNING status`, [id, userId]);
    if (!closed) throw new RequestError(409, 'El reto ya no está pendiente');
    broadcastPvP(id, closed.status, { userId });
    res.json(closed);
  } catch (error) {
    sendError(res, error, 'Error al rechazar el reto');
  }
});

// 4. Get Fight Status
router.get('/:id', authenticate, async (req, res) => {
  try {
    res.json(await visibleFight(req));
  } catch (error) {
    sendError(res, error, 'Error al cargar el combate');
  }
});

// 5. Log Set (Authoritative)
router.post('/:id/log-set', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    const id = fightId(req);
    const { exercise } = req.body || {};
    const reps = parseInteger(req.body?.reps, { min: 1, max: MAX_REPS_PER_SET });
    if (reps === null) throw new RequestError(400, `Las repeticiones tienen que ser un número entre 1 y ${MAX_REPS_PER_SET}`);

    const hit = await withTransaction(async (client) => {
      const { rows: [fight] } = await client.query(
        `SELECT *, clock_timestamp() >= started_at + make_interval(secs => time_limit) AS is_over
         FROM pvp_fights WHERE id = $1 FOR UPDATE`, [id]);
      const isChallenger = fight?.challenger_id === userId;
      if (!isChallenger && fight?.challenged_id !== userId) throw new RequestError(404, 'No participas en esta pelea');
      if (fight.status !== 'active') throw new RequestError(409, 'La pelea no está activa');
      if (fight.is_over) throw new RequestError(409, 'Se acabó el tiempo');

      const wait = await pvpCooldownLeft(client, id, userId);
      if (wait > 0) throw new RequestError(429, `Recupera el aliento: espera ${wait} s`);

      const { rows: [user] } = await client.query('SELECT * FROM users WHERE id = $1', [userId]);
      const { damage, isCrit, error, flags } = calculatePvpDamage(user, exercise, reps, fight);
      if (error) throw new RequestError(400, error);

      const lastHit = JSON.stringify({ userId, damage, isCrit, timestamp: Date.now(), flags });
      const { rows: [state] } = await client.query(
        isChallenger
          ? `UPDATE pvp_fights
             SET hp2 = GREATEST(0, hp2 - $1), damage1 = damage1 + $1, set_count1 = COALESCE(set_count1, 0) + 1,
                 state = jsonb_set(COALESCE(state, '{}'), '{last_hit}', $2)
             WHERE id = $3 RETURNING hp1, hp2, damage1, damage2`
          : `UPDATE pvp_fights
             SET hp1 = GREATEST(0, hp1 - $1), damage2 = damage2 + $1, set_count2 = COALESCE(set_count2, 0) + 1,
                 state = jsonb_set(COALESCE(state, '{}'), '{last_hit}', $2)
             WHERE id = $3 RETURNING hp1, hp2, damage1, damage2`,
        [damage, lastHit, id]);
      const opponentHp = isChallenger ? state.hp2 : state.hp1;

      await client.query(
        'INSERT INTO pvp_events (fight_id, user_id, type, payload) VALUES ($1, $2, $3, $4)',
        [id, userId, 'set', JSON.stringify({ exercise, reps, damage, isCrit })]);
      if (opponentHp <= 0) {
        await client.query(
          `UPDATE pvp_fights SET status = 'completed', winner_id = $1, ended_at = CURRENT_TIMESTAMP WHERE id = $2`, [userId, id]);
        await client.query(
          'INSERT INTO pvp_events (fight_id, user_id, type, payload) VALUES ($1, $2, $3, $4)',
          [id, userId, 'finish', JSON.stringify({ winnerId: userId })]);
      }
      return { damage, isCrit, opponentHp, state };
    });

    broadcastPvP(id, 'set', { userId, exercise, reps, damage: hit.damage, isCrit: hit.isCrit, ...hit.state });
    if (hit.opponentHp <= 0) broadcastPvP(id, 'finish', { winnerId: userId });
    res.json({ damage: hit.damage, isCrit: hit.isCrit, opponentHp: hit.opponentHp, ...hit.state });
  } catch (error) {
    sendError(res, error, 'Error al registrar la serie');
  }
});

// 6. Send Confetti — los que pelean, durante el duelo y una vez cada 5 segundos.
router.post('/:id/confetti', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    const id = fightId(req);
    const { rowCount } = await query(
      `INSERT INTO pvp_events (fight_id, user_id, type)
       SELECT f.id, u.id, 'confetti'
       FROM pvp_fights f JOIN users u ON u.id = $2 AND u.id IN (f.challenger_id, f.challenged_id)
       WHERE f.id = $1 AND f.status = 'active'
         AND NOT EXISTS (SELECT 1 FROM pvp_events e
                         WHERE e.fight_id = f.id AND e.user_id = u.id AND e.type = 'confetti'
                           AND e.created_at > CURRENT_TIMESTAMP - INTERVAL '5 seconds')`,
      [id, userId]);
    if (rowCount === 0) throw new RequestError(409, 'Ahora no puedes lanzar confeti');
    broadcastPvP(id, 'confetti', { userId });
    res.json({ message: 'Confetti sent!' });
  } catch (error) {
    sendError(res, error, 'Error al lanzar confeti');
  }
});

// 7. Get Events (Polling). `since`: fecha ISO del último que ya se tiene.
router.get('/:id/events', authenticate, async (req, res) => {
  try {
    const fight = await visibleFight(req);
    const since = new Date(String(req.query.since));
    const { rows } = await query(
      `SELECT * FROM pvp_events
       WHERE fight_id = $1 AND ($2::timestamptz IS NULL OR created_at > $2)
       ORDER BY created_at ASC LIMIT 1000`,
      [fight.id, Number.isNaN(since.getTime()) ? null : since]);
    res.json(rows);
  } catch (error) {
    sendError(res, error, 'Error al cargar los golpes');
  }
});

// 8. Finish Fight — cuando se acaba el tiempo lo pide cualquiera de los dos (y si no, el cron).
// Antes de tiempo no se puede: quien iba ganando cerraba el duelo. Repetirlo es inocuo.
router.post('/:id/finish', authenticate, async (req, res) => {
  try {
    let fight = await visibleFight(req);
    if (![fight.challenger_id, fight.challenged_id].includes(req.user.id)) {
      throw new RequestError(403, 'No participas en esta pelea');
    }
    if (fight.status === 'active') {
      await settleExpiredFights(fight.id);
      fight = await visibleFight(req);
    }
    if (fight.status === 'active') {
      throw new RequestError(409, 'El duelo aún no ha terminado', { seconds_left: fight.seconds_left });
    }
    if (fight.status !== 'completed') throw new RequestError(409, 'La pelea no está activa');
    res.json({ winnerId: fight.winner_id });
  } catch (error) {
    sendError(res, error, 'Error al cerrar el combate');
  }
});

export default router;
