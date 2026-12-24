// Un ejercicio del catálogo con lo que decide cuánto paga y cuánto pega. Lo que se anuncia
// (panel, tienda) y lo que se hace al registrar salen de aquí: cuando cada uno tenía sus
// multiplicadores, el panel anunciaba el triple.
import { query } from '../db.js';
import { getExerciseCombatStat } from './exerciseCombat.js';
import { isTimedExerciseUnit } from './exerciseUnits.js';

/** Con qué ejercicio se comparan las piezas de equipo y se dice «tu golpe medio». */
export const REFERENCE_EXERCISE = 'pullups';

const numberOrNull = (value) => (value == null ? null : Number(value));

/** @param {{query: Function}} [client] la transacción abierta, si la hay */
export async function loadExercise(slug, client = { query }) {
  const { rows: [row] } = await client.query(
    'SELECT difficulty_multiplier, coin_multiplier, unit, stat_type, primary_muscle_group FROM exercises WHERE slug = $1',
    [slug]);
  return {
    slug,
    unit: row?.unit || 'reps',
    timed: isTimedExerciseUnit(row?.unit),
    diffMult: numberOrNull(row?.difficulty_multiplier),
    coinMult: numberOrNull(row?.coin_multiplier),
    statType: row?.stat_type || null,
    combatStat: getExerciseCombatStat(row),
  };
}
