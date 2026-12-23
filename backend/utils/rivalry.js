// Rivalidad de la semana: cuántas repeticiones le faltan a cada persona para alcanzar a quien
// va justo por delante. Misma semana (de lunes a domingo) y misma cuenta que el ranking: solo
// perfiles públicos y sin contar los ejercicios por tiempo, que guardan segundos.
import { query } from '../db.js';

const WEEKLY_REPS = `
  SELECT u.id, u.name, SUM(r.count)::bigint AS reps
  FROM reps r
  JOIN users u ON u.id = r.user_id
  LEFT JOIN exercises e ON e.slug = r.exercise_type
  WHERE r.date >= date_trunc('week', CURRENT_DATE) AND r.count > 0
    AND u.is_private = false AND COALESCE(e.unit, 'reps') <> 'seconds'
  GROUP BY u.id, u.name`;

// Con empates por delante, `rank - 1` no existía y se quedaba sin rival.
const NEXT_AHEAD = `
  LATERAL (
    SELECT ahead.name, ahead.reps FROM weekly ahead WHERE ahead.reps > me.reps ORDER BY ahead.reps, ahead.id LIMIT 1
  ) rival`;

/**
 * @returns {Promise<{myRank: number, myWeeklyReps: number, rivalName: ?string, rivalRank: ?number, repsDiff: ?number} | null>}
 *          null si el perfil es privado o si esta semana aún no ha entrenado nadie
 */
export async function getWeeklyRivalry(userId) {
  const { rows: [row] } = await query(
    `WITH weekly AS (${WEEKLY_REPS}),
     me AS (
       SELECT COALESCE((SELECT reps FROM weekly WHERE id = $1), 0) AS reps
       FROM users WHERE id = $1 AND is_private = false
     )
     SELECT me.reps,
            (SELECT COUNT(*) FROM weekly w WHERE w.reps > me.reps) + 1 AS rank,
            rival.name AS rival_name,
            rival.reps AS rival_reps,
            (SELECT COUNT(*) FROM weekly w WHERE w.reps > rival.reps) + 1 AS rival_rank
     FROM me LEFT JOIN ${NEXT_AHEAD} ON TRUE`,
    [userId]
  );
  if (!row || (Number(row.reps) === 0 && !row.rival_name)) return null;

  const hasRival = row.rival_reps !== null;
  return {
    myRank: Number(row.rank),
    myWeeklyReps: Number(row.reps),
    rivalName: row.rival_name,
    rivalRank: hasRival ? Number(row.rival_rank) : null,
    repsDiff: hasRival ? Number(row.rival_reps) - Number(row.reps) : null,
  };
}

/** Quien ha entrenado esta semana, recibe avisos y tiene a alguien por delante. */
export async function listOvertaken() {
  const { rows } = await query(
    `WITH weekly AS (${WEEKLY_REPS})
     SELECT me.id AS user_id, rival.name AS rival_name, rival.reps - me.reps AS reps_diff
     FROM weekly me
     JOIN users u ON u.id = me.id
     JOIN ${NEXT_AHEAD} ON TRUE
     WHERE COALESCE(u.push_disabled, false) = false
       AND EXISTS (SELECT 1 FROM push_subscriptions ps WHERE ps.user_id = me.id)`
  );
  return rows;
}
