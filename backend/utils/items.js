// Objetos: qué tipos hay y cuánto cambia tu daño con cada pieza de equipo.
import { calculateDamage } from './damage.js';
import { loadExercise, REFERENCE_EXERCISE } from './exercises.js';
import { augmentUserWithLevels } from './stats.js';

/** Equipo de combate, por hueco. Lo que llevas llega en `${hueco}_stats` (ver utils/user.js). */
export const GEAR_TYPES = ['head', 'weapon', 'armor', 'boots'];

/**
 * Lo que solo cambia tu aspecto. Manda el tipo y no la columna `is_customizable`: los objetos
 * creados desde el panel de administración no la llevan y no salían en ninguna parte.
 */
export const COSMETIC_TYPES = ['title', 'border', 'background', 'post_background', 'avatar'];

// Mil dominadas, para que el redondeo no se note. Sin pociones: lo que dure una hora no debe
// cambiar qué pieza es mejor.
const averageDamage = (user, exercise) =>
  calculateDamage(augmentUserWithLevels({ ...user, stat_buffs: {} }), 1000, exercise.slug, null, true, true, exercise.diffMult).avgDamage;

/**
 * Añade a cada pieza de equipo `damage_change`: cuánto cambiaría tu daño medio, en %, si te la
 * pusieras en lugar de lo que llevas en ese hueco. Lo demás (pociones, cosméticos) sale igual.
 *
 * @param {object} user   usuario con su equipo, como lo devuelve getUserWithGear
 * @param {object[]} items filas con `type` y `stats`
 */
export async function withDamageChange(user, items) {
  const exercise = await loadExercise(REFERENCE_EXERCISE);
  const now = averageDamage(user, exercise);
  return items.map((item) => {
    if (!GEAR_TYPES.includes(item.type)) return item;
    const then = averageDamage({ ...user, [`${item.type}_stats`]: item.stats || {} }, exercise);
    return { ...item, damage_change: Math.round((then / now - 1) * 1000) / 10 };
  });
}
