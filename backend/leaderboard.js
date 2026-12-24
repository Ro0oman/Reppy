import express from 'express';
import { query } from './db.js';
import { authenticate, optionalAuthenticate } from './middleware.js';
import { prestigeSql } from './utils/prestige.js';

const router = express.Router();

// Global: solo perfiles públicos. Amigos: tú y ellos. En todas las consultas $1 es quien mira
// (null sin sesión), y su fila sale siempre, aunque no llegue a la tabla: así sabe su puesto.
const FRIENDS_AND_ME = `(u.id = $1 OR u.id IN (SELECT user_id_1 FROM friendships WHERE user_id_2 = $1
                                       UNION SELECT user_id_2 FROM friendships WHERE user_id_1 = $1))`;
const PUBLIC_ONLY = 'u.is_private = false';
const ROWS = { global: 20, friends: 50 };

const PERIOD_START = {
  today: 'CURRENT_DATE',
  week: "date_trunc('week', CURRENT_DATE)",
  month: "date_trunc('month', CURRENT_DATE)",
  year: "date_trunc('year', CURRENT_DATE)",
};

// Ranking por repeticiones. No lleva el volumen en kg: volumen ÷ repeticiones es el
// peso corporal, que solo ve su dueño.
async function repsBoard(req, res, scope) {
  const type = String(req.query.type || 'pullups');
  const params = [req.user?.id ?? null];
  const filters = [scope === 'friends' ? FRIENDS_AND_ME : PUBLIC_ONLY];
  if (Object.hasOwn(PERIOD_START, req.query.timeframe)) {
    filters.push(`r.date >= ${PERIOD_START[req.query.timeframe]}`);
  }
  if (type !== 'all') {
    params.push(type);
    filters.push(`r.exercise_type = $${params.length}`);
  }

  // Los ejercicios por tiempo guardan segundos en `count`: en el total de todos los
  // ejercicios no suman (600 s de plancha no son 600 reps). Mismo criterio que stats.js.
  const reps = type === 'all'
    ? `SUM(CASE WHEN COALESCE(e.unit, 'reps') = 'seconds' THEN 0 ELSE r.count END)`
    : 'SUM(r.count)';

  try {
    const result = await query(
      `WITH board AS (
         SELECT u.id, ${reps} AS total_reps,
                RANK() OVER (ORDER BY ${reps} DESC)::int AS position,
                ROW_NUMBER() OVER (ORDER BY ${reps} DESC, u.id) AS row
         FROM reps r
         JOIN users u ON u.id = r.user_id
         LEFT JOIN exercises e ON e.slug = r.exercise_type
         WHERE ${filters.join(' AND ')}
         GROUP BY u.id
         HAVING ${reps} > 0
       )
       SELECT u.id, u.name, u.avatar_url, u.current_level, board.total_reps, board.position,
              ${prestigeSql('u')},
              t.name AS title_name, t.css_value AS title_css,
              b.css_value AS border_css, a.css_value AS avatar_css
       FROM board
       JOIN users u ON u.id = board.id
       LEFT JOIN items t ON u.equipped_title_id = t.id
       LEFT JOIN items b ON u.equipped_border_id = b.id
       LEFT JOIN items a ON u.equipped_avatar_id = a.id
       WHERE board.row <= ${ROWS[scope]} OR u.id = $1
       ORDER BY board.row`,
      params);
    res.json(result.rows);
  } catch (error) {
    console.error(`Error fetching ${scope} leaderboard:`, error);
    res.status(500).json({ message: 'Error fetching leaderboard' });
  }
}

router.get('/global', optionalAuthenticate, (req, res) => repsBoard(req, res, 'global'));
router.get('/friends', authenticate, (req, res) => repsBoard(req, res, 'friends'));

// Rankings de progreso (no de repeticiones): `milestones` ordena por prestigio, nivel y logros;
// `wealth` por monedas actuales (el prestigio las pone a cero, así que es un patrimonio vivo).
// `wealth` es el único que enseña las monedas: fuera de él solo las ve su dueño.
const PROGRESS_ORDER = {
  milestones: 'prestige_level DESC, current_level DESC, achievements_count DESC, total_reps DESC, id',
  wealth: 'reppy_coins DESC, current_level DESC, id',
};

async function progressBoard(req, res, scope) {
  const metric = Object.hasOwn(PROGRESS_ORDER, req.query.metric) ? req.query.metric : 'milestones';
  try {
    const result = await query(
      `WITH people AS (
         SELECT u.id, u.current_level, u.reppy_coins, u.total_reps, ${prestigeSql('u')},
                (SELECT COUNT(*)::int FROM user_achievements ua WHERE ua.user_id = u.id) AS achievements_count
         FROM users u
         WHERE ${scope === 'friends' ? FRIENDS_AND_ME : PUBLIC_ONLY}
       ), board AS (
         SELECT *, ROW_NUMBER() OVER (ORDER BY ${PROGRESS_ORDER[metric]})::int AS position FROM people
       )
       SELECT u.id, u.name, u.avatar_url, u.current_level, board.position,
              ${metric === 'wealth' ? 'u.reppy_coins,' : ''}
              board.prestige_level, board.achievements_count,
              t.name AS title_name, t.css_value AS title_css,
              b.css_value AS border_css, a.css_value AS avatar_css
       FROM board
       JOIN users u ON u.id = board.id
       LEFT JOIN items t ON u.equipped_title_id = t.id
       LEFT JOIN items b ON u.equipped_border_id = b.id
       LEFT JOIN items a ON u.equipped_avatar_id = a.id
       WHERE board.position <= ${ROWS[scope]} OR u.id = $1
       ORDER BY board.position`,
      [req.user?.id ?? null]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching progress leaderboard:', error);
    res.status(500).json({ message: 'Error fetching leaderboard' });
  }
}

router.get('/progress/global', optionalAuthenticate, (req, res) => progressBoard(req, res, 'global'));
router.get('/progress/friends', authenticate, (req, res) => progressBoard(req, res, 'friends'));

export default router;
