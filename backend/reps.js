import express from 'express';
import { query, withTransaction } from './db.js';
import { authenticate } from './middleware.js';
import { calculateDamage } from './utils/damage.js';
import { loadExercise, REFERENCE_EXERCISE } from './utils/exercises.js';
import { getLocalDateString } from './utils/date.js';
import { parseId, parseInteger, parseNumber, RequestError, sendError } from './utils/input.js';
import { correctSet, exerciseExists, finishLog, MAX_ADDED_WEIGHT, MAX_COUNT, recordSet } from './utils/logSet.js';
import { repsLimiter } from './utils/rateLimiters.js';
import { countCurrentStreak, getCurrentStreak, getStreakStatus } from './utils/streak.js';
import { getUserWithGear, lockUserWithGear } from './utils/user.js';

const router = express.Router();

const DAY_MS = 24 * 60 * 60 * 1000;

// Un ejercicio por tiempo puntúa como en las recompensas (30 s = 1), nunca por segundo.
const REP_POINTS = `CASE WHEN COALESCE(e.unit, 'reps') = 'seconds' THEN r.count / 30.0 ELSE r.count END`;

// Get reps for a user
router.get('/', authenticate, async (req, res) => {
  const { type } = req.query;
  try {
    let q = 'SELECT id, count, date, exercise_type FROM reps WHERE user_id = $1';
    let params = [req.user.id];

    if (type && type !== 'all') {
      q += ' AND exercise_type = $2';
      params.push(type);
    }

    q += ' ORDER BY date DESC';

    const repsResult = await query(q, params);
    res.json(repsResult.rows);
  } catch (error) {
    console.error('Error fetching reps:', error);
    res.status(500).json({ message: 'Error fetching reps' });
  }
});

/** Valida el cuerpo de POST /reps. Lanza un 400 con el motivo si algo no encaja. */
async function parseSet({ count: rawCount, date, exercise_type: exerciseType = 'pullups', added_weight: rawWeight } = {}) {
  const count = parseInteger(rawCount, { min: 1, max: MAX_COUNT });
  if (count === null) throw new RequestError(400, `count inválido: tiene que ser un número entero entre 1 y ${MAX_COUNT}`);

  const addedWeight = parseNumber(rawWeight ?? 0, { max: MAX_ADDED_WEIGHT });
  if (addedWeight === null) throw new RequestError(400, `El lastre tiene que estar entre 0 y ${MAX_ADDED_WEIGHT} kg`);

  // Solo hoy o ayer, para que no se puedan inventar rachas. Se tolera mañana: el cliente
  // manda su fecha local y el servidor (UTC) va por detrás entre las 00:00 y las 02:00 en España.
  if (date) {
    const allowed = [-1, 0, 1].map(days => getLocalDateString(new Date(Date.now() + days * DAY_MS)));
    if (!allowed.includes(date)) throw new RequestError(400, 'date solo puede ser hoy o ayer');
  }

  if (!await exerciseExists(exerciseType)) throw new RequestError(400, 'Ese ejercicio no existe');
  return { exerciseType, count, addedWeight, date: date || getLocalDateString() };
}

// Registra una serie. Las reglas (monedas, daño, premios) están en utils/logSet.js.
router.post('/', authenticate, repsLimiter, async (req, res) => {
  try {
    const set = await parseSet(req.body);
    const { user, log } = await withTransaction(async (client) => {
      const user = await lockUserWithGear(client, req.user.id);
      return { user, log: await recordSet(client, user, set) };
    });
    const { jackpotCoins, firstHit } = await finishLog(user, [log], { date: set.date });

    res.json({
      ...log.rep,
      first_hit: firstHit,
      earnedCoins: log.coins,
      is_crit: log.hit.isCrit, // el de esta serie; el de la fila es el del día entero
      damage_dealt_this_set: log.damage,
      jackpot_awarded: jackpotCoins > 0,
      jackpot_coins: jackpotCoins,
      gem_dropped: log.gems,
      campaign: log.campaign,
    });
  } catch (error) {
    sendError(res, error, 'Error adding reps');
  }
});

// Get heatmap data (reps per day for the last year, filtered by type)
router.get('/heatmap', authenticate, async (req, res) => {
  const { type } = req.query;
  const userId = req.user.id;
  const year = req.query.year ? parseInteger(req.query.year, { min: 1970, max: 9999 }) : null;
  if (req.query.year && year === null) return res.status(400).json({ message: 'Año inválido' });
  try {
    const isGlobal = !type || type === 'all' || type === 'undefined';

    let q = `SELECT TO_CHAR(r.date, 'YYYY-MM-DD') AS date, r.exercise_type,
                    COALESCE(e.title_key, r.exercise_type) AS title_key,
                    COALESCE(e.unit, 'reps') AS unit,
                    SUM(r.count)::int as count
             FROM reps r
             LEFT JOIN exercises e ON e.slug = r.exercise_type
             WHERE r.user_id = $1`;
    let params = [userId];

    if (!isGlobal) {
      q += ' AND r.exercise_type = $2';
      params.push(type);
    }

    if (year) {
      params.push(`${year}-01-01`, `${year}-12-31`);
      q += ` AND r.date BETWEEN $${params.length - 1} AND $${params.length}`;
    }
    // No date limit when no year specified — show full history

    q += ' GROUP BY r.date, r.exercise_type, e.title_key, e.unit ORDER BY date ASC';

    const result = await query(q, params);

    const formattedRows = result.rows.map(row => ({
      ...row,
      count: Number(row.count)
    }));
    res.json(formattedRows);
  } catch (error) {
    console.error('Error fetching heatmap:', error);
    res.status(500).json({ message: 'Error fetching heatmap' });
  }
});

/** Racha del panel: la global (con días protegidos) o la de un solo ejercicio. */
const streakFor = async (userId, type) => {
  if (!type) return getCurrentStreak(userId);
  const { rows } = await query(
    'SELECT date FROM reps WHERE user_id = $1 AND exercise_type = $2 AND count > 0', [userId, type]);
  return countCurrentStreak(new Set(rows.map(row => getLocalDateString(row.date))));
};

// Get stats for dashboard
router.get('/stats', authenticate, async (req, res) => {
  const userId = req.user.id;
  const { type } = req.query;
  try {
    const isGlobal = !type || type === 'all';
    const typeFilter = isGlobal ? '' : 'AND r.exercise_type = $2';
    const params = isGlobal ? [userId] : [userId, type];

    const totalRes = await query(
      `SELECT ROUND(SUM(${REP_POINTS}))::int as total FROM reps r LEFT JOIN exercises e ON e.slug = r.exercise_type WHERE r.user_id = $1 ${typeFilter}`,
      params
    );
    const totalReps = parseInt(totalRes.rows[0]?.total) || 0;

    // 2. Daily Goal & Body Weight
    const userRes = await query('SELECT daily_goal, body_weight FROM users WHERE id = $1', [userId]);
    const { daily_goal, body_weight = 75 } = userRes.rows[0];

    // 3. Top Month for this exercise (or all)
    const topMonthRes = await query(
      `SELECT TO_CHAR(date, 'Month') as month, ROUND(SUM(${REP_POINTS})) as total
       FROM reps r LEFT JOIN exercises e ON e.slug = r.exercise_type
       WHERE r.user_id = $1 ${typeFilter}
       GROUP BY TO_CHAR(date, 'Month'), date_trunc('month', date)
       ORDER BY total DESC, date_trunc('month', date) DESC
       LIMIT 1`,
      params
    );
    const topMonth = topMonthRes.rows[0]?.month?.trim() || 'N/A';
    const topMonthCount = parseInt(topMonthRes.rows[0]?.total) || 0;

    // 4. Current Streak for this exercise (or all)
    const streak = await streakFor(userId, isGlobal ? null : type);

    // 5. Total Volume (Kg moved) for this exercise (or all)
    // IMPORTANT: Fix parameter indices here to avoid conflicts
    let volumeQuery = "SELECT SUM(CASE WHEN e.unit = 'seconds' THEN 0 ELSE r.count * (COALESCE($2, 75.0) + r.added_weight) END)::float as volume FROM reps r LEFT JOIN exercises e ON e.slug = r.exercise_type WHERE r.user_id = $1";
    let volumeParams = [userId, body_weight];

    if (!isGlobal) {
      volumeQuery += ' AND r.exercise_type = $3';
      volumeParams.push(type);
    }

    const volumeRes = await query(volumeQuery, volumeParams);
    const totalVolume = parseFloat(volumeRes.rows[0]?.volume) || 0;

    // 5b. Totales de TODOS los ejercicios, vengan o no filtradas las cifras de arriba:
    // el anillo del día y las tarjetas del panel son globales, no del ejercicio elegido.
    // `today` lo manda el cliente (su fecha local); sin él, la del servidor.
    const todayParam = /^\d{4}-\d{2}-\d{2}$/.test(req.query.today || '') ? req.query.today : getLocalDateString();
    const overallRes = await query(
      `SELECT COALESCE(ROUND(SUM(${REP_POINTS})), 0)::int AS total_reps,
              COALESCE(SUM(CASE WHEN e.unit = 'seconds' THEN 0 ELSE r.count * (COALESCE($2, 75.0) + r.added_weight) END), 0)::float AS volume,
              COALESCE(ROUND(SUM(${REP_POINTS}) FILTER (WHERE r.date = $3::date)), 0)::int AS today_reps
       FROM reps r LEFT JOIN exercises e ON e.slug = r.exercise_type WHERE r.user_id = $1`,
      [userId, body_weight, todayParam]
    );
    const overall = {
      totalReps: overallRes.rows[0].total_reps,
      totalVolume: overallRes.rows[0].volume,
      todayReps: overallRes.rows[0].today_reps,
    };

    // 6. Lo que pega una dominada, y de qué se compone. No depende del ejercicio elegido: el
    // de cada uno sale de `rates` y su multiplicador.
    const reference = await loadExercise(REFERENCE_EXERCISE);
    const dmgPerRep = calculateDamage(await getUserWithGear(userId), 1, reference.slug, null, false, true, reference.diffMult);

    res.json({
      totalReps,
      streak,
      topMonth,
      topMonthCount,
      dailyGoal: daily_goal,
      bodyWeight: body_weight,
      totalVolume,
      overall,
      combatPower: {
        total: dmgPerRep.totalDamage,
        average: dmgPerRep.avgDamage,
        rates: dmgPerRep.rates,
        exerciseMultiplier: dmgPerRep.exerciseMultiplier,
        factors: dmgPerRep.factors,
        base: dmgPerRep.baseDamage,
        gear: dmgPerRep.gearBonus,
        buff: dmgPerRep.buffBonus,
        multiplier: dmgPerRep.activeMultiplier,
        critChance: dmgPerRep.critChance,
        critMultiplier: dmgPerRep.critMultiplier,
        minDamage: dmgPerRep.minDamage,
        maxDamage: dmgPerRep.maxDamage
      }
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ message: 'Error fetching stats' });
  }
});

// Weekly summary for share card (last full ISO week: Mon-Sun)
router.get('/weekly-summary', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    // Compute last full ISO week (Monday to Sunday)
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0=Sun
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const thisMonday = new Date(now);
    thisMonday.setDate(now.getDate() + mondayOffset);
    thisMonday.setHours(0, 0, 0, 0);
    const lastMonday = new Date(thisMonday);
    lastMonday.setDate(thisMonday.getDate() - 7);
    const lastSunday = new Date(thisMonday);
    lastSunday.setDate(thisMonday.getDate() - 1);

    const weekStart = getLocalDateString(lastMonday);
    const weekEnd = getLocalDateString(lastSunday);

    const [repsRes, userRes, streakStatus, rankingRes] = await Promise.all([
      query(
        `SELECT ROUND(SUM(${REP_POINTS}))::int AS total_reps,
                SUM(r.boss_damage_dealt)::int  AS boss_damage,
                r.exercise_type
         FROM reps r
         LEFT JOIN exercises e ON e.slug = r.exercise_type
         WHERE r.user_id = $1 AND r.date >= $2 AND r.date <= $3
         GROUP BY r.exercise_type`,
        [userId, weekStart, weekEnd]
      ),
      query(
        `SELECT
           u.current_level,
           u.level_chests,
           u.damage_multiplier,
           u.damage_multiplier_expiry,
           u.total_reps         AS all_time_reps,
           u.is_private,
           iw.name  AS weapon_name,  iw.rarity AS weapon_rarity,
           ia.name  AS armor_name,   ia.rarity AS armor_rarity
         FROM users u
         LEFT JOIN items iw ON u.equipped_weapon_id = iw.id
         LEFT JOIN items ia ON u.equipped_armor_id  = ia.id
         WHERE u.id = $1`,
        [userId]
      ),
      getStreakStatus(userId),
      // Global rank by all-time total_reps (public users only)
      query(
        `SELECT (COUNT(*) + 1)::int AS global_rank,
                (SELECT COUNT(*)::int FROM users WHERE is_private = false AND total_reps > 0) AS total_players
         FROM users
         WHERE is_private = false
           AND total_reps > (SELECT total_reps FROM users WHERE id = $1)`,
        [userId]
      ),
    ]);

    const rows = repsRes.rows;
    const totalReps = rows.reduce((s, r) => s + (r.total_reps || 0), 0);
    const bossDamage = rows.reduce((s, r) => s + (r.boss_damage || 0), 0);

    // Star exercise: exercise_type with most reps
    let starExercise = null;
    let starCount = 0;
    for (const r of rows) {
      if (r.exercise_type && r.total_reps > starCount) {
        starCount = r.total_reps;
        starExercise = r.exercise_type;
      }
    }

    const user = userRes.rows[0] || {};

    // Active damage buff
    const buffActive = user.damage_multiplier_expiry
      && new Date(user.damage_multiplier_expiry) > new Date();
    const activeBuff = buffActive
      ? { multiplier: Number(user.damage_multiplier) }
      : null;

    const rankRow = rankingRes.rows[0] || {};
    const globalRank = rankRow.global_rank || null;
    const totalPlayers = rankRow.total_players || null;

    res.json({
      weekStart,
      weekEnd,
      totalReps,
      bossDamage,
      starExercise,
      starCount,
      streak: streakStatus.streak || 0,
      level: user.current_level || 1,
      gear: {
        weapon: user.weapon_name ? { name: user.weapon_name, rarity: user.weapon_rarity } : null,
        armor:  user.armor_name  ? { name: user.armor_name,  rarity: user.armor_rarity  } : null,
      },
      activeBuff,
      // `level_chests` son los que quedan por abrir. Restarle `level_chests_claimed` (que es
      // un nivel, no una cuenta) daba casi siempre 0.
      unclaimedChests: user.level_chests || 0,
      ranking: user.is_private ? null : { globalRank, totalPlayers },
    });
  } catch (error) {
    console.error('Error fetching weekly summary:', error);
    res.status(500).json({ message: 'Error fetching weekly summary' });
  }
});

// Corrige la cantidad de un registro; 0 lo borra. Ver utils/logSet.js#correctSet.
router.put('/:id', authenticate, repsLimiter, async (req, res) => {
  try {
    const count = parseInteger(req.body?.count, { max: MAX_COUNT });
    if (count === null) throw new RequestError(400, `count inválido: tiene que ser un número entero entre 0 y ${MAX_COUNT}`);
    const id = parseId(req.params.id);
    const rep = id && await correctSet(req.user.id, id, count);
    if (!rep) throw new RequestError(404, 'Registro no encontrado');
    res.json(rep);
  } catch (error) {
    sendError(res, error, 'Error updating reps');
  }
});

// Borra un registro y devuelve lo que dio.
router.delete('/:id', authenticate, repsLimiter, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id || !await correctSet(req.user.id, id, 0)) throw new RequestError(404, 'Registro no encontrado');
    res.json({ message: 'Rep deleted successfully' });
  } catch (error) {
    sendError(res, error, 'Error deleting reps');
  }
});

export default router;
