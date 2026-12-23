/**
 * Registrar una serie: el único sitio donde un ejercicio se convierte en monedas, daño y
 * progreso. Lo usan el registro manual (reps.js), las rutinas guiadas (training.js) y Hevy
 * (utils/hevyIngest.js), que antes tenían cada uno su copia de las reglas.
 *
 * Va en dos fases y el orden importa:
 *
 *   1. `recordSet` DENTRO de la transacción, solo con su `client`. Pedir otra conexión al
 *      pool con la transacción abierta colgaba el servidor entero en cuanto diez personas
 *      registraban a la vez: cada una esperaba la conexión que tenía otra.
 *   2. `finishLog` DESPUÉS del COMMIT: misiones, retos, premios y stats. Si algo de esto
 *      falla se anota en el log, pero la serie ya está guardada y la petición responde bien.
 *
 * Los bloqueos van siempre en el mismo orden (usuario → sus reps → campaña → jefe), así que
 * dos registros a la vez no pueden bloquearse entre sí.
 */
import { query, withTransaction } from '../db.js';
import { broadcastDamage } from '../socketManager.js';
import { settleBossKill } from './bossRewards.js';
import { applyCampaignDamage } from './campaignEngine.js';
import { updateChallengeScores } from './challenges.js';
import { applyBossDamage, refundBossDamage } from './combat.js';
import { getLocalDateString } from './date.js';
import { getExerciseCombatStat } from './exerciseCombat.js';
import { getDamageCount, getRewardExerciseCount, isTimedExerciseUnit } from './exerciseUnits.js';
import { awardFirstHit } from './firstHit.js';
import { MAX_INT, RequestError, toInt } from './input.js';
import { getPerkBonuses } from './perks.js';
import { prestigeCoinMultiplier } from './prestigeRules.js';
import { emitProgress } from './progressEvents.js';
import { getExerciseRewards } from './rewards.js';
import { recalculateUserStats } from './stats.js';
import { getJackpotWeekKey, getWeeklyActiveDays, JACKPOT_DAYS_REQUIRED, JACKPOT_REWARD_COINS } from './streak.js';
import { lockUserWithGear } from './user.js';

/**
 * Tope por ejercicio y día. `count` también lleva segundos en los ejercicios por tiempo, así
 * que es amplio (100.000 s ≈ 27 h), pero corta los valores absurdos: sin él, una sola
 * petición daba monedas ilimitadas y bloqueaba el servidor calculando críticos.
 */
export const MAX_COUNT = 100000;
/** Lastre máximo en kg. Muy por encima de cualquier récord real, también en máquinas. */
export const MAX_ADDED_WEIGHT = 1000;
/**
 * Gemas al día con la mejora «Veta de gemas». Con el máximo (10 % por serie) harían falta
 * unas 50 series diarias para llegar: solo frena a quien registra de una en una sin parar.
 */
export const GEM_VEIN_DAILY_CAP = 5;
const REFERRAL_REWARD_GEMS = 50;

// Los que existen aunque la tabla `exercises` esté vacía: tienen sus valores en el código.
const BUILT_IN_EXERCISES = new Set(['pullups', 'pushups', 'dips', 'muscleups', 'weighted_pullups', 'legs']);

/** ¿Es un ejercicio del catálogo? Sin esto cualquier texto acababa en el feed público. */
export async function exerciseExists(slug) {
  if (typeof slug !== 'string') return false;
  if (BUILT_IN_EXERCISES.has(slug)) return true;
  return (await query('SELECT 1 FROM exercises WHERE slug = $1', [slug])).rowCount > 0;
}

async function loadExercise(client, slug) {
  const { rows: [row] } = await client.query(
    'SELECT difficulty_multiplier, coin_multiplier, unit, stat_type, primary_muscle_group FROM exercises WHERE slug = $1',
    [slug]
  );
  const numberOrNull = (value) => (value == null ? null : Number(value));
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

const baseCoins = (exercise, count) => {
  const units = getRewardExerciseCount(count, exercise.unit);
  return exercise.coinMult != null
    ? Math.round(units * exercise.coinMult)
    : getExerciseRewards(exercise.slug, units, exercise.statType).coins;
};

/** Monedas de una serie: las del ejercicio, más el árbol de habilidades, por el prestigio. */
const coinsFor = (user, exercise, count, { secondSession }) => {
  const { coinPct, coinFlatPerRep, dailyCoinPct } = getPerkBonuses(user.skill_perks);
  const bonus = 1 + coinPct + (secondSession ? dailyCoinPct : 0);
  const flat = coinFlatPerRep * getRewardExerciseCount(count, exercise.unit);
  return toInt((baseCoins(exercise, count) * bonus + flat) * prestigeCoinMultiplier(user.prestige_lap));
};

/** Mejora «Veta de gemas»: una tirada por serie, con tope diario. */
async function rollGemVein(client, user) {
  const { gemChance } = getPerkBonuses(user.skill_perks);
  if (gemChance <= 0 || Math.random() >= gemChance) return 0;
  const { rows: [{ today }] } = await client.query(
    `SELECT COUNT(*)::int AS today FROM gem_transactions
     WHERE user_id = $1 AND source = 'skill_gem_vein' AND created_at >= CURRENT_DATE`, [user.id]);
  if (today >= GEM_VEIN_DAILY_CAP) return 0;
  await client.query('UPDATE users SET reppy_gems = reppy_gems + 1 WHERE id = $1', [user.id]);
  await client.query(
    "INSERT INTO gem_transactions (user_id, amount, source, description) VALUES ($1, 1, 'skill_gem_vein', 'Veta de gemas')",
    [user.id]
  );
  return 1;
}

/**
 * Guarda una serie y aplica todo lo que tiene que ser atómico con ella: monedas, gema,
 * daño a la campaña y daño al jefe.
 *
 * @param {object} client  transacción abierta
 * @param {object} user    de `lockUserWithGear(client, …)`: su fila ya está bloqueada
 * @param {object} set
 * @param {string} set.exerciseType
 * @param {number} set.count          repeticiones, o segundos si el ejercicio es por tiempo
 * @param {string} [set.date]         YYYY-MM-DD (hoy por defecto)
 * @param {number} [set.addedWeight]  lastre en kg
 * @param {boolean} [set.weightBoostsDamage]  false en Hevy: su peso cuenta como volumen, no como daño
 * @param {boolean} [set.isCorrection] subir un registro ya hecho: paga la diferencia y pega al
 *        jefe, pero no repite premios de azar ni daño de campaña (que nunca se revierte)
 */
export async function recordSet(client, user, {
  exerciseType, count, date = getLocalDateString(), addedWeight = 0, weightBoostsDamage = true, isCorrection = false,
}) {
  const exercise = await loadExercise(client, exerciseType);

  // «Bendición diaria» paga más desde la segunda sesión del día: se mira antes de insertar.
  const { rowCount: earlierToday } = await client.query(
    'SELECT 1 FROM reps WHERE user_id = $1 AND date = $2 AND count > 0 LIMIT 1', [user.id, date]);
  const coins = coinsFor(user, exercise, count, { secondSession: earlierToday > 0 && !isCorrection });

  // Una fila por día y ejercicio. El lastre es la media ponderada de las series: antes la
  // última pisaba el de todo el día y el volumen (y la XP de Fuerza) salía mal.
  const { rows: [row] } = await client.query(
    `INSERT INTO reps (user_id, count, date, exercise_type, added_weight, coins_earned)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (user_id, date, exercise_type) DO UPDATE SET
       count = reps.count + EXCLUDED.count,
       added_weight = ROUND((reps.count * COALESCE(reps.added_weight, 0) + EXCLUDED.count * EXCLUDED.added_weight)
                            / GREATEST(1, reps.count + EXCLUDED.count), 2),
       coins_earned = reps.coins_earned + EXCLUDED.coins_earned
     RETURNING id, count`,
    [user.id, count, date, exerciseType, addedWeight, coins]
  );
  if (row.count > MAX_COUNT) {
    throw new RequestError(400, `Has llegado al máximo de este ejercicio por hoy (${MAX_COUNT.toLocaleString('es-ES')})`);
  }

  await client.query('UPDATE users SET reppy_coins = reppy_coins + $1 WHERE id = $2', [coins, user.id]);
  const gems = isCorrection ? 0 : await rollGemVein(client, user);

  const strike = {
    user,
    effectiveCount: getDamageCount(count, exercise.unit),
    exerciseType,
    diffMult: exercise.diffMult,
    addedWeight: weightBoostsDamage ? addedWeight : 0,
    exerciseStat: exercise.combatStat,
  };
  const campaign = isCorrection ? null : await applyCampaignDamage(client, strike);
  const { boss, damage, hit, killed } = await applyBossDamage(client, strike);

  const add = (column, param) => `${column} = LEAST(${MAX_INT}, COALESCE(${column}, 0)::bigint + ${param})`;
  const { rows: [rep] } = await client.query(
    `UPDATE reps SET
       ${add('boss_damage_dealt', '$2')},
       ${add('base_damage', '$3')},
       ${add('gear_bonus', '$4')},
       ${add('buff_bonus', '$5')},
       active_multiplier = $6,
       is_crit = COALESCE(is_crit, FALSE) OR $7,
       boss_fight_id = COALESCE($8, boss_fight_id)
     WHERE id = $1
     RETURNING *`,
    [row.id, damage, toInt(hit.baseDamage), toInt(hit.gearBonus), toInt(hit.buffBonus), hit.activeMultiplier, hit.isCrit, boss?.id ?? null]
  );

  const context = { exercise_type: exerciseType };
  return {
    rep,
    timed: exercise.timed,
    count,
    coins,
    gems,
    damage,
    hit,
    campaign: campaign?.result ?? null,
    killedBoss: killed ? boss : null,
    events: [
      ...(exercise.timed ? [] : [{ type: 'reps', value: count, context }]),
      ...(damage > 0 ? [{ type: 'damage', value: damage, context }] : []),
      ...(campaign?.events ?? []),
    ],
  };
}

/** Bloquea un registro del usuario para corregirlo, o null si no es suyo o ya no existe. */
const lockRep = async (client, userId, repId) => (await client.query(
  'SELECT * FROM reps WHERE id = $1 AND user_id = $2 FOR UPDATE', [repId, userId])).rows[0] ?? null;

/**
 * Baja un registro a `count` (0 = lo borra) y devuelve la parte proporcional de lo que dio:
 * las monedas que pagó de verdad y el daño al jefe. El de campaña es definitivo (regla R4).
 */
async function shrinkSet(client, user, rep, count) {
  const exercise = await loadExercise(client, rep.exercise_type);
  const ratio = rep.count > 0 ? count / rep.count : 0;
  const keep = (value) => Math.round((value || 0) * ratio);

  // Las filas anteriores a `coins_earned` no saben cuánto pagaron: se usa la tarifa base.
  const paid = rep.coins_earned ?? baseCoins(exercise, rep.count);
  const damage = (rep.boss_damage_dealt || 0) - keep(rep.boss_damage_dealt);

  await client.query(
    `UPDATE users SET
       reppy_coins = GREATEST(0, reppy_coins - $2),
       daily_boss_damage = CASE WHEN last_boss_damage_date = $4 THEN GREATEST(0, daily_boss_damage - $3) ELSE daily_boss_damage END
     WHERE id = $1`,
    [user.id, paid - keep(paid), damage, rep.date]
  );

  let saved = null;
  if (count > 0) {
    ({ rows: [saved] } = await client.query(
      `UPDATE reps SET count = $2, coins_earned = $3, boss_damage_dealt = $4, base_damage = $5, gear_bonus = $6, buff_bonus = $7
       WHERE id = $1 RETURNING *`,
      [rep.id, count, keep(paid), keep(rep.boss_damage_dealt), keep(rep.base_damage), keep(rep.gear_bonus), keep(rep.buff_bonus)]
    ));
  } else {
    await client.query('DELETE FROM reps WHERE id = $1', [rep.id]);
    // Sin nada registrado ese día, su publicación y sus fotos tampoco tienen sentido.
    const { rowCount: othersThatDay } = await client.query(
      'SELECT 1 FROM reps WHERE user_id = $1 AND date = $2 AND count > 0 LIMIT 1', [user.id, rep.date]);
    if (othersThatDay === 0) {
      await client.query('DELETE FROM daily_summaries WHERE user_id = $1 AND date = $2', [user.id, rep.date]);
      await client.query('DELETE FROM workout_photos WHERE user_id = $1 AND date = $2', [user.id, rep.date]);
    }
  }

  await refundBossDamage(client, { userId: user.id, bossId: rep.boss_fight_id, date: rep.date, damage });
  return saved;
}

/**
 * Cambia la cantidad de un registro ya hecho. Bajarla deshace esa parte; subirla vale lo
 * mismo que registrar la diferencia (antes se volvía a tirar el daño de la serie entera con
 * el nivel actual, y alternando 100 y 101 se repetía hasta sacar la tirada máxima).
 *
 * @param {number} count nueva cantidad; 0 borra el registro
 * @returns {Promise<object|null>} el registro como queda, o null si no existe
 */
export async function correctSet(userId, repId, count) {
  const outcome = await withTransaction(async (client) => {
    const user = await lockUserWithGear(client, userId);
    const rep = await lockRep(client, userId, repId);
    if (!rep) return null;
    if (count > rep.count) {
      const log = await recordSet(client, user, {
        exerciseType: rep.exercise_type,
        count: count - rep.count,
        date: rep.date,
        addedWeight: Number(rep.added_weight) || 0,
        isCorrection: true,
      });
      return { user, log, rep: log.rep };
    }
    if (count === rep.count && count > 0) return { user, rep, unchanged: true };
    return { user, rep: await shrinkSet(client, user, rep, count) ?? { ...rep, count: 0, boss_damage_dealt: 0 } };
  });

  if (!outcome) return null;
  if (!outcome.unchanged) {
    if (outcome.log?.killedBoss) await attempt('jefe caído', () => settleBossKill(outcome.user, outcome.log.killedBoss));
    await attempt('stats', () => recalculateUserStats(userId));
  }
  return outcome.rep;
}

/** Lo de después del COMMIT nunca puede tumbar un registro que ya está guardado. */
async function attempt(what, task) {
  try {
    return await task();
  } catch (error) {
    console.error(`[log] ${what}:`, error);
    return null;
  }
}

/** ¿El total de ese día supera al de cualquier día anterior? (los segundos no son reps) */
const isDailyRecord = async (userId, date) => {
  const { rows: [{ record }] } = await query(
    `WITH days AS (
       SELECT r.date, SUM(r.count) AS total
       FROM reps r LEFT JOIN exercises e ON e.slug = r.exercise_type
       WHERE r.user_id = $1 AND r.date <= $2 AND COALESCE(e.unit, 'reps') != 'seconds'
       GROUP BY r.date
     )
     SELECT COALESCE((SELECT total FROM days WHERE date = $2), 0)
          > COALESCE((SELECT MAX(total) FROM days WHERE date < $2), 0) AS record`,
    [userId, date]
  );
  return record;
};

/** Bonus por entrenar 5 días de la semana (de lunes a domingo), una vez por semana. */
async function awardWeeklyJackpot(user) {
  const week = getJackpotWeekKey();
  if (user.last_jackpot_week === week) return 0;
  if (await getWeeklyActiveDays(user.id) < JACKPOT_DAYS_REQUIRED) return 0;
  const { rowCount } = await query(
    `UPDATE users SET reppy_coins = reppy_coins + $1, last_jackpot_week = $2
     WHERE id = $3 AND last_jackpot_week IS DISTINCT FROM $2`,
    [JACKPOT_REWARD_COINS, week, user.id]
  );
  return rowCount > 0 ? JACKPOT_REWARD_COINS : 0;
}

/** Gemas para quien invitó a este usuario, la primera vez que entrena. */
async function payReferrer(user) {
  if (user.referral_reward_given || !user.referred_by) return;
  await withTransaction(async (client) => {
    // El UPDATE condicional es la puerta: dos primeras series a la vez no pagan dos veces.
    const { rows: [claim] } = await client.query(
      `UPDATE users SET referral_reward_given = TRUE
       WHERE id = $1 AND referral_reward_given IS NOT TRUE AND referred_by IS NOT NULL
       RETURNING referred_by`, [user.id]);
    if (!claim) return;
    await client.query('UPDATE users SET reppy_gems = reppy_gems + $1 WHERE id = $2', [REFERRAL_REWARD_GEMS, claim.referred_by]);
    await client.query(
      "INSERT INTO gem_transactions (user_id, amount, source, description) VALUES ($1, $2, 'referral_activated', 'Bonus por referido activado')",
      [claim.referred_by, REFERRAL_REWARD_GEMS]
    );
  });
}

/**
 * Todo lo que viene después del COMMIT de un registro. No lanza nunca.
 *
 * @param {object} user  el de la transacción
 * @param {Array<Awaited<ReturnType<typeof recordSet>>>} logs  las series registradas juntas
 * @param {{date?: string}} [options]
 * @returns {Promise<{jackpotCoins: number, firstHit: {coins: number, gems: number}|null}>}
 */
export async function finishLog(user, logs, { date = getLocalDateString() } = {}) {
  if (logs.length === 0) return { jackpotCoins: 0, firstHit: null };
  const total = (pick) => logs.reduce((sum, log) => sum + pick(log), 0);
  const events = logs.flatMap(log => log.events);

  for (const { killedBoss } of logs) {
    if (killedBoss && await attempt('jefe caído', () => settleBossKill(user, killedBoss))) events.push({ type: 'boss_last_hit' });
  }
  const hour = new Date().getHours();
  if (hour >= 22 || hour < 5) events.push({ type: 'night_owl' });
  if (await attempt('récord', () => isDailyRecord(user.id, date))) events.push({ type: 'personal_record' });

  await attempt('misiones', () => emitProgress(user.id, events));
  await attempt('retos', () => updateChallengeScores(user.id, {
    reps: total(log => (log.timed ? 0 : log.count)),
    damage: total(log => log.damage),
  }));
  await attempt('referido', () => payReferrer(user));
  await attempt('stats', () => recalculateUserStats(user.id));
  const jackpotCoins = await attempt('bonus semanal', () => awardWeeklyJackpot(user)) || 0;
  const firstHit = await awardFirstHit(user.id);

  // El daño se ve en directo en las pantallas de los demás. El de un perfil privado no.
  if (!user.is_private) {
    for (const { damage, hit, rep } of logs) {
      if (damage > 0) broadcastDamage({ userId: user.id, userName: user.name, amount: damage, exerciseType: rep.exercise_type, isCrit: hit.isCrit });
    }
  }
  return { jackpotCoins, firstHit };
}
