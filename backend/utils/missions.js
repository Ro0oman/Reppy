import { query } from '../db.js';
import { createNotification } from './notifications.js';
import { MAX_INT, toInt } from './input.js';

/**
 * Aplica progreso a las misiones ACTIVAS y sin completar de un usuario.
 *
 * Un solo UPDATE para todos los tipos: suma sobre el valor que tiene la fila en
 * ese momento, así que dos registros a la vez no se pisan (antes se leía, se
 * sumaba en JS y se escribía, y uno de los dos se perdía). `is_completed` solo
 * puede pasar a TRUE una vez, de modo que el aviso tampoco se duplica.
 *
 * Usa su propia conexión: llámalo DESPUÉS del COMMIT, nunca con un `client` abierto.
 *
 * @param {string} userId
 * @param {Record<string, number>} progress  p. ej. { reps: 20, damage: 340 }
 * @param {{incremental?: boolean}} [options] false = fija el valor en vez de sumarlo
 */
export const updateMissions = async (userId, progress, { incremental = true } = {}) => {
  const entries = Object.entries(progress)
    .filter(([, value]) => Number.isFinite(Number(value)))
    .map(([type, value]) => [type, toInt(value)]);
  if (entries.length === 0) return;

  try {
    const { rows } = await query(`
      UPDATE user_missions um
      SET current_value = LEAST(${MAX_INT}, CASE WHEN $4::boolean THEN COALESCE(um.current_value, 0)::bigint ELSE 0 END + p.value),
          is_completed = CASE WHEN $4::boolean THEN COALESCE(um.current_value, 0)::bigint ELSE 0 END + p.value >= m.goal_value,
          last_updated = CURRENT_TIMESTAMP
      FROM missions m
      JOIN unnest($2::text[], $3::int[]) AS p(goal_type, value) ON p.goal_type = m.goal_type
      WHERE um.mission_id = m.id
        AND um.user_id = $1
        AND um.is_active = TRUE
        AND um.is_completed IS NOT TRUE
        AND ($4::boolean OR um.current_value IS DISTINCT FROM p.value)
      RETURNING m.id, um.is_completed
    `, [userId, entries.map(([type]) => type), entries.map(([, value]) => value), incremental]);

    for (const mission of rows.filter(row => row.is_completed)) {
      await createNotification(
        userId,
        'MISSION_COMPLETED',
        null,
        'Misión completada: ¡Reclama tu recompensa!',
        mission.id
      );
    }
  } catch (err) {
    console.error('[MISSIONS] Error updating progress:', err);
  }
};

/**
 * Atajo para un único tipo de objetivo.
 * @param {string} userId
 * @param {string} goalType  'reps', 'streak', 'damage'…
 * @param {number} value
 * @param {boolean} isIncremental true suma, false fija el valor
 */
export const updateMissionProgress = (userId, goalType, value, isIncremental = true) =>
  updateMissions(userId, { [goalType]: value }, { incremental: isIncremental });
