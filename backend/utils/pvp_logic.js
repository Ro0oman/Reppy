import { query } from '../db.js';
import { augmentUserWithLevels } from './stats.js';

// Daño por repetición de cada ejercicio de duelo y repeticiones máximas por serie con el
// AntiCheat puesto.
const EXERCISES = {
  pullups: { damage: 18, maxPerSet: 15 },
  pushups: { damage: 8, maxPerSet: 40 },
  dips: { damage: 14, maxPerSet: 25 },
  legs: { damage: 10, maxPerSet: 50 },
  muscleups: { damage: 35, maxPerSet: 10 },
  weighted_pullups: { damage: 25, maxPerSet: 12 },
};
/** Ejercicios que admite un duelo (los elige PvpConfigModal.vue). */
export const PVP_EXERCISES = Object.keys(EXERCISES);

/** Segundos entre dos series de la misma persona. */
const SET_COOLDOWN_SECONDS = 3;

/**
 * Un duelo tal como puede verlo `viewerId`, o null. Quienes pelean lo ven siempre; los demás,
 * solo cuando ya ha empezado y si ninguno de los dos tiene el perfil privado.
 *
 * Sin `seed` (con ella se sabe qué series serán críticas) ni `state`. `seconds_left` lo calcula
 * la base de datos: el reloj del móvil puede ir adelantado.
 */
export async function getVisibleFight(fightId, viewerId) {
  const { rows: [fight] } = await query(
    `SELECT f.id, f.challenger_id, f.challenged_id, f.status, f.hp1, f.hp2, f.max_hp, f.time_limit, f.battlefield,
            f.allowed_exercises, f.anticheat_enabled, f.winner_id, f.damage1, f.damage2,
            f.created_at, f.started_at, f.ended_at,
            CASE WHEN f.status = 'active' THEN GREATEST(0, CEIL(f.time_limit - EXTRACT(EPOCH FROM clock_timestamp() - f.started_at)))::int END AS seconds_left,
            u1.name AS challenger_name, u1.avatar_url AS challenger_avatar,
            u2.name AS challenged_name, u2.avatar_url AS challenged_avatar
     FROM pvp_fights f
     JOIN users u1 ON f.challenger_id = u1.id
     JOIN users u2 ON f.challenged_id = u2.id
     WHERE f.id = $1
       AND ($2 IN (f.challenger_id, f.challenged_id)
            OR (f.status IN ('active', 'completed') AND u1.is_private IS NOT TRUE AND u2.is_private IS NOT TRUE))`,
    [fightId, viewerId]);
  return fight || null;
}

/**
 * Deterministic PRNG based on a seed (string or number)
 */
function seededRandom(seed) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(31, h) + seed.charCodeAt(i) | 0;
  }
  return function() {
    h = Math.imul(h ^ h >>> 16, 0x85ebca6b);
    h = Math.imul(h ^ h >>> 13, 0xc2b2ae35);
    h = (h ^= h >>> 16) >>> 0;
    return h / 4294967296;
  };
}

/**
 * Centralized PvP Damage Calculation (DETERMINISTIC)
 * @param {Object} user - Raw user row from DB
 * @param {string} exercise - Exercise type
 * @param {number} reps - Number of repetitions
 * @param {Object} fight - Fight data (including seed, set_count1, set_count2)
 * @returns {Object} - { damage, isCrit, error, flags }
 */
export function calculatePvpDamage(user, exercise, reps, fight) {
  // 1. Basic Validation
  const allowed = Array.isArray(fight.allowed_exercises) ? fight.allowed_exercises : [];
  if (!allowed.includes(exercise)) return { error: 'Ese ejercicio no está permitido en este combate' };
  const { damage: baseDmg, maxPerSet } = EXERCISES[exercise] || { damage: 10, maxPerSet: 50 };

  const flags = [];
  if (fight.anticheat_enabled) {
    if (reps > maxPerSet) return { error: `AntiCheat: máximo ${maxPerSet} repeticiones por serie en este ejercicio` };
    // Heuristic: Abnormal volume in a single set
    if (reps > maxPerSet * 0.8) flags.push('high_volume_burst');
  }

  // 2. Deterministic "Luck" Check
  const isChallenger = fight.challenger_id === user.id;
  const setIndex = isChallenger ? (fight.set_count1 || 0) : (fight.set_count2 || 0);

  // Unique roll seed: fightSeed + userId + currentSetNumber
  const luckRoll = seededRandom(`${fight.seed}_${user.id}_${setIndex}`)();

  // 3. Damage Calculation Logic
  const augmentedUser = augmentUserWithLevels(user);
  const strBonus = (augmentedUser.str_lvl || 1) * 2;
  const agiBonus = (augmentedUser.agi_lvl || 1) * 0.5;

  // Crit chance based on Dex: 1.5% per level, capped at 30%
  const critChance = (augmentedUser.dex_lvl || 1) * 1.5;
  const isCrit = (luckRoll * 100) < Math.min(30, critChance);
  const critMult = isCrit ? 1.5 : 1.0;

  const damage = Math.round(((reps * baseDmg) + strBonus + agiBonus) * critMult);

  return { damage, isCrit, flags };
}

/** Segundos que le quedan a `userId` para poder apuntar otra serie (0 = ya puede). */
export async function pvpCooldownLeft(client, fightId, userId) {
  const { rows: [{ since }] } = await client.query(
    `SELECT EXTRACT(EPOCH FROM clock_timestamp() - MAX(created_at))::float AS since
     FROM pvp_events WHERE fight_id = $1 AND user_id = $2 AND type = 'set'`,
    [fightId, userId]);
  return since === null ? 0 : Math.max(0, Math.ceil(SET_COOLDOWN_SECONDS - since));
}
