// Lo que hará una serie, de media. La fórmula vive en el servidor (backend/utils/damage.js),
// que manda ya calculado lo que depende de tu personaje (`rates`); aquí solo se cuentan el
// ejercicio, el lastre y las repeticiones. Una prueba del servidor compara las dos.

/** Cuánto vale una repetición: el multiplicador del ejercicio, y +1 por cada 20 kg (hasta +5). */
export const exerciseMultiplier = (exercise, weight = 0) =>
  Number(exercise?.difficulty_multiplier ?? 1) + Math.min(5, Math.max(0, Number(weight) || 0) / 20);

/** Lo que pega una cuenta recién creada, con todo a nivel 1: para enseñarlo sin sesión. */
export const NEW_ACCOUNT_RATES = { scaled: 1.7357, flat: 5.165 };

/** Repeticiones que cuentan: por tiempo, 30 s son una y media, hasta una hora. */
const damageReps = (exercise, count) =>
  exercise.unit === 'seconds' ? (Math.min(count, 3600) / 30) * 1.5 : count;

/** Contra un enemigo de campaña, el ejercicio puede dar en su debilidad o en su resistencia. */
export const matchMultiplier = (exercise, enemy) => {
  const stat = exercise?.combat_stat;
  if (!stat || !enemy) return 1;
  if (stat === enemy.weakness_stat) return 1.4;
  return stat === enemy.resist_stat ? 0.7 : 1;
};

/**
 * @param {{scaled: number, flat: number}} rates  de `combatPower` (/reps/stats) o de /campaign/status
 * @param {object} exercise  fila de GET /api/exercises
 * @param {number} count     repeticiones, o segundos
 */
export const expectedDamage = (rates, exercise, count, { weight = 0, enemy = null } = {}) => {
  if (!rates || !exercise || !(count > 0)) return 0;
  const perRep = exerciseMultiplier(exercise, weight) * rates.scaled + rates.flat;
  return Math.round(damageReps(exercise, count) * perRep * matchMultiplier(exercise, enemy));
};
