import express from 'express';
import { query } from './db.js';
import { authenticate } from './middleware.js';
import { prestigeSql } from './utils/prestige.js';

const router = express.Router();

// Global leaderboard
router.get('/global', async (req, res) => {
  const { timeframe, type = 'pullups' } = req.query;

  try {
    let dateFilter = '';
    switch (timeframe) {
      case 'today': dateFilter = 'AND r.date = CURRENT_DATE'; break;
      case 'week': dateFilter = "AND r.date >= date_trunc('week', CURRENT_DATE)"; break;
      case 'month': dateFilter = "AND r.date >= date_trunc('month', CURRENT_DATE)"; break;
      case 'year': dateFilter = "AND r.date >= date_trunc('year', CURRENT_DATE)"; break;
    }

    const typeFilter = type === 'all' ? '' : 'AND r.exercise_type = $1';
    const queryParams = type === 'all' ? [] : [type];

    // Timed exercises (unit = 'seconds') store duration-in-seconds in r.count.
    // In the "all" aggregate they must NOT be summed as reps (a 600s plank is
    // not 600 reps) — mirrors the canonical rule in stats.js / getRepCountForTotals.
    // For a single timed exercise the leaderboard is internally consistent, so we
    // keep the raw count there.
    const repsExpr = type === 'all'
      ? `SUM(CASE WHEN COALESCE(e.unit, 'reps') = 'seconds' THEN 0 ELSE r.count END)`
      : `SUM(r.count)`;
    const volumeExpr = type === 'all'
      ? `SUM(CASE WHEN COALESCE(e.unit, 'reps') = 'seconds' THEN 0 ELSE r.count * (COALESCE(u.body_weight, 75.0) + COALESCE(r.added_weight, 0)) END)`
      : `SUM(r.count * (COALESCE(u.body_weight, 75.0) + COALESCE(r.added_weight, 0)))`;

    const queryStr = `
      SELECT u.id, u.name, u.avatar_url, u.reppy_coins,
             COALESCE(${repsExpr}, 0) as total_reps,
             COALESCE(${volumeExpr}, 0) as total_volume,
             t.name as title_name, t.css_value as title_css,
             b.css_value as border_css,
             ${prestigeSql('u')},
             a.css_value as avatar_css,
             u.current_level
      FROM users u
      LEFT JOIN reps r ON u.id = r.user_id ${typeFilter} ${dateFilter}
      LEFT JOIN exercises e ON e.slug = r.exercise_type
      LEFT JOIN items t ON u.equipped_title_id = t.id
      LEFT JOIN items b ON u.equipped_border_id = b.id
      LEFT JOIN items a ON u.equipped_avatar_id = a.id
      WHERE u.is_private = false
      GROUP BY u.id, u.name, u.avatar_url, u.reppy_coins, t.name, t.css_value, b.css_value, a.css_value, u.current_level
      HAVING COALESCE(${repsExpr}, 0) > 0
      ORDER BY total_reps DESC
      LIMIT 20
    `;

    const result = await query(queryStr, queryParams);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching global leaderboard:', error);
    res.status(500).json({ message: 'Error fetching leaderboard' });
  }
});

// Friends leaderboard
router.get('/friends', authenticate, async (req, res) => {
  const { timeframe, type = 'pullups' } = req.query;

  try {
    let dateFilter = '';
    switch (timeframe) {
      case 'today': dateFilter = 'AND r.date = CURRENT_DATE'; break;
      case 'week': dateFilter = "AND r.date >= date_trunc('week', CURRENT_DATE)"; break;
      case 'month': dateFilter = "AND r.date >= date_trunc('month', CURRENT_DATE)"; break;
      case 'year': dateFilter = "AND r.date >= date_trunc('year', CURRENT_DATE)"; break;
    }

    const typeFilter = type === 'all' ? '' : 'AND r.exercise_type = $2';
    const queryParams = type === 'all' ? [req.user.id] : [req.user.id, type];

    // See note in /global: timed (seconds) exercises must not inflate the
    // reps total in the "all" aggregate.
    const repsExpr = type === 'all'
      ? `SUM(CASE WHEN COALESCE(e.unit, 'reps') = 'seconds' THEN 0 ELSE r.count END)`
      : `SUM(r.count)`;
    const volumeExpr = type === 'all'
      ? `SUM(CASE WHEN COALESCE(e.unit, 'reps') = 'seconds' THEN 0 ELSE r.count * (COALESCE(u.body_weight, 75.0) + COALESCE(r.added_weight, 0)) END)`
      : `SUM(r.count * (COALESCE(u.body_weight, 75.0) + COALESCE(r.added_weight, 0)))`;

    const queryStr = `
      SELECT u.id, u.name, u.avatar_url, u.reppy_coins,
             COALESCE(${repsExpr}, 0) as total_reps,
             COALESCE(${volumeExpr}, 0) as total_volume,
             t.name as title_name, t.css_value as title_css,
             b.css_value as border_css,
             ${prestigeSql('u')},
             a.css_value as avatar_css,
             u.current_level
      FROM users u
      LEFT JOIN reps r ON u.id = r.user_id ${typeFilter} ${dateFilter}
      LEFT JOIN exercises e ON e.slug = r.exercise_type
      LEFT JOIN items t ON u.equipped_title_id = t.id
      LEFT JOIN items b ON u.equipped_border_id = b.id
      LEFT JOIN items a ON u.equipped_avatar_id = a.id
      WHERE u.id = $1 OR u.id IN (
        SELECT user_id_1 FROM friendships WHERE user_id_2 = $1
        UNION
        SELECT user_id_2 FROM friendships WHERE user_id_1 = $1
      )
      GROUP BY u.id, u.name, u.avatar_url, u.reppy_coins, t.name, t.css_value, b.css_value, a.css_value, u.current_level
      HAVING COALESCE(${repsExpr}, 0) > 0
      ORDER BY total_reps DESC
      LIMIT 50
    `;

    const result = await query(queryStr, queryParams);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching friends leaderboard:', error);
    res.status(500).json({ message: 'Error fetching leaderboard' });
  }
});

// Rankings de progreso (no de repeticiones): `milestones` ordena por prestigio, nivel y logros;
// `wealth` por monedas actuales (el prestigio las pone a cero, así que es un patrimonio vivo).
// `scope=friends` limita a tus amigos y a ti; global solo muestra perfiles públicos.
const PROGRESS_ORDER = {
  milestones: 'prestige_level DESC, u.current_level DESC, achievements_count DESC, u.total_reps DESC',
  wealth: 'u.reppy_coins DESC, u.current_level DESC',
};

async function progressBoard(req, res, scope) {
  const metric = Object.hasOwn(PROGRESS_ORDER, req.query.metric) ? req.query.metric : 'milestones';
  const friends = scope === 'friends';
  try {
    const result = await query(
      `SELECT u.id, u.name, u.avatar_url, u.reppy_coins, u.current_level,
              ${prestigeSql('u')},
              (SELECT COUNT(*)::int FROM user_achievements ua WHERE ua.user_id = u.id) AS achievements_count,
              t.name AS title_name, t.css_value AS title_css,
              b.css_value AS border_css, a.css_value AS avatar_css
       FROM users u
       LEFT JOIN items t ON u.equipped_title_id = t.id
       LEFT JOIN items b ON u.equipped_border_id = b.id
       LEFT JOIN items a ON u.equipped_avatar_id = a.id
       WHERE ${friends
         ? `u.id = $1 OR u.id IN (SELECT user_id_1 FROM friendships WHERE user_id_2 = $1
                                  UNION SELECT user_id_2 FROM friendships WHERE user_id_1 = $1)`
         : 'u.is_private = false'}
       ORDER BY ${PROGRESS_ORDER[metric]}
       LIMIT ${friends ? 50 : 20}`,
      friends ? [req.user.id] : []);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching progress leaderboard:', error);
    res.status(500).json({ message: 'Error fetching leaderboard' });
  }
}

router.get('/progress/global', (req, res) => progressBoard(req, res, 'global'));
router.get('/progress/friends', authenticate, (req, res) => progressBoard(req, res, 'friends'));

export default router;
