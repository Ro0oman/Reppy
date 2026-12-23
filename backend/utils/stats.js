import { query, withTransaction } from '../db.js';
import { createNotification } from './notifications.js';
import { getLocalDateString } from './date.js';
import { getCurrentStreak } from './streak.js';
import { getPerkBonuses } from './perks.js';
import { updateMissions } from './missions.js';

/**
 * Quadratic level formula for stats (base factor 100)
 */
export const getStatLevel = (xp) => {
  if (!xp || xp <= 0) return 1;
  const level = (1 + Math.sqrt(1 + 0.08 * xp)) / 2;
  return Math.floor(level);
};

/**
 * Quadratic level formula for global character level (base factor 1000)
 */
export const getGlobalLevel = (xp) => {
  if (!xp || xp <= 0) return 1;
  // L = (1 + sqrt(1 + 8 * XP / 1000)) / 2
  const level = (1 + Math.sqrt(1 + 0.008 * xp)) / 2;
  return Math.floor(level);
};

export const getXPForLevel = (level, factor = 100) => {
  if (level <= 1) return 0;
  return (factor * (level - 1) * level) / 2;
};

/**
 * Augments a user object from the DB with calculated level fields.
 */
export const augmentUserWithLevels = (user) => {
  if (!user) return null;
  
  const level = user.current_level || getGlobalLevel(user.total_xp);
  const totalXp = user.total_xp || 0;
  const xpCurrentLevelStart = getXPForLevel(level, 1000);
  const xpNextLevelStart = getXPForLevel(level + 1, 1000);

  const stats = ['str', 'dex', 'end', 'vig', 'int', 'fth'];
  const augmented = {
    ...user,
    current_level: level,
    xp_into_level: totalXp - xpCurrentLevelStart,
    xp_for_next_level: xpNextLevelStart - xpCurrentLevelStart
  };

  // Calculate Item Bonuses from fields like head_stats, weapon_stats, etc.
  const itemBonuses = { str: 0, dex: 0, end: 0, vig: 0, int: 0, fth: 0, cha: 0 };
  ['head', 'weapon', 'armor', 'boots'].forEach(slot => {
    const stats = user[`${slot}_stats`] || {};
    Object.keys(stats).forEach(key => {
      const k = key.toLowerCase();
      if (itemBonuses[k] !== undefined) {
        itemBonuses[k] += (stats[key] || 0);
      }
    });
  });

  // Temporary consumable buffs live in users.stat_buffs as
  // { "str": { value, expiry }, "dex": {...}, ... }. node-postgres returns JSONB
  // as an object, but parse defensively in case a caller passes a raw string.
  let statBuffs = user.stat_buffs || {};
  if (typeof statBuffs === 'string') {
    try { statBuffs = JSON.parse(statBuffs); } catch { statBuffs = {}; }
  }
  const nowTs = new Date();

  stats.forEach(stat => {
    const xp = user[`${stat}_xp`] || 0;
    const baseLvl = getStatLevel(xp);
    let itemBonus = itemBonuses[stat] || 0;

    // Add any active temporary stat bonus from a consumable (counts as levels,
    // exactly like gear bonuses, so the damage engine picks it up via *_lvl).
    const buff = statBuffs[stat];
    if (buff && buff.expiry && new Date(buff.expiry) > nowTs) {
      itemBonus += Number(buff.value) || 0;
    }

    const totalLvl = baseLvl + itemBonus;
    
    const lvlStart = getXPForLevel(baseLvl, 100);
    const lvlNext = getXPForLevel(baseLvl + 1, 100);
    
    augmented[`base_${stat}_lvl`] = baseLvl;
    augmented[`${stat}_lvl`] = totalLvl;
    augmented[`${stat}_bonus_lvl`] = itemBonus;
    augmented[`${stat}_xp_into_level`] = xp - lvlStart;
    augmented[`${stat}_xp_for_next_level`] = lvlNext - lvlStart;
  });

  // Include charisma
  const chaXp = user.cha_xp || 0;
  const baseChaLvl = getStatLevel(chaXp);
  const itemChaBonus = itemBonuses.cha || 0;
  const totalChaLvl = baseChaLvl + itemChaBonus;
  
  const chaStart = getXPForLevel(baseChaLvl, 100);
  const chaNext = getXPForLevel(baseChaLvl + 1, 100);
  
  augmented.base_cha_lvl = baseChaLvl;
  augmented.cha_lvl = totalChaLvl;
  augmented.cha_bonus_lvl = itemChaBonus;
  augmented.cha_xp_into_level = chaXp - chaStart;
  augmented.cha_xp_for_next_level = chaNext - chaStart;

  return augmented;
};

// Lo único que sale de aquí: progreso. NUNCA la fila entera de `users`, porque el
// perfil público reenvía este resultado al navegador (contraseña, email, claves…).
const PROGRESS_COLUMNS = [
  'total_reps', 'str_xp', 'dex_xp', 'end_xp', 'vig_xp', 'int_xp', 'fth_xp', 'cha_xp',
  'total_xp', 'current_level',
];

const toStatsResult = (row, { streak, totalVolume }) => {
  const level = row.current_level || 1;
  const levelStart = getXPForLevel(level, 1000);
  return {
    ...Object.fromEntries(PROGRESS_COLUMNS.map(column => [column, row[column] ?? 0])),
    xp_into_level: (row.total_xp || 0) - levelStart,
    xp_for_next_level: getXPForLevel(level + 1, 1000) - levelStart,
    streak,
    total_volume: totalVolume,
  };
};

// Tope de las columnas INTEGER de `users`.
const MAX_INT = 2147483647;
const toInt = (value) => Math.min(MAX_INT, Math.max(0, Math.floor(Number(value) || 0)));

// userId -> { at, streak, totalVolume }: lo que no está guardado en `users`.
const recalcCache = new Map();

/**
 * Recalcula las stats de un usuario a partir de todo su historial (así también
 * bajan si borra un registro) y paga lo que se deriva de ellas: puntos de
 * habilidad por nivel y monedas de racha, una vez al día.
 *
 * La fila del usuario queda bloqueada desde la lectura hasta la escritura: dos
 * recálculos a la vez pagaban dos veces la racha y los puntos. No la llames con una
 * transacción abierta que ya haya tocado esa fila: se esperaría a sí misma.
 *
 * Fórmulas:
 * - STR: volumen (kg) × 0,05 · DEX: reps explosivas × (10 + lastre) · END: reps × 5
 * - VIG: racha × 100 + variedad × 50 · INT: artículos leídos × 100 · FTH: daño a bosses / 50
 *
 * @param {string} userId
 * @param {{maxAgeMs?: number}} [options] Solo para LEER: si hay un cálculo más
 *   reciente que `maxAgeMs`, no lo repite. Tras escribir datos, sin opciones.
 */
export const recalculateUserStats = async (userId, { maxAgeMs = 0 } = {}) => {
  const cached = recalcCache.get(userId);
  if (cached && Date.now() - cached.at < maxAgeMs) {
    const { rows } = await query(`SELECT ${PROGRESS_COLUMNS.join(', ')} FROM users WHERE id = $1`, [userId]);
    return rows[0] ? toStatsResult(rows[0], cached) : undefined;
  }

  const outcome = await withTransaction(async (client) => {
    const { rows: [user] } = await client.query(`
      SELECT body_weight, current_level, level_chests_claimed, cha_xp, last_streak_reward_date,
             skill_points_claimed, skill_perks
      FROM users WHERE id = $1
      FOR NO KEY UPDATE
    `, [userId]);
    if (!user) return null;

    const { rows: [totals] } = await client.query(`
      SELECT
        COALESCE(SUM(CASE WHEN COALESCE(e.unit, 'reps') = 'seconds' THEN 0 ELSE r.count END), 0) AS total_reps,
        COALESCE(SUM(CASE WHEN COALESCE(e.unit, 'reps') = 'seconds' THEN 0 ELSE r.count * (COALESCE(r.added_weight, 0) + $2) END), 0) AS total_volume,
        COALESCE(SUM(CASE
          WHEN r.exercise_type IN ('muscleups', 'weighted_pullups') OR COALESCE(e.stat_type, '') = 'pwr_xp'
          THEN r.count * (10 + COALESCE(r.added_weight, 0))
          ELSE 0
        END), 0) AS explosive_xp,
        COUNT(DISTINCT r.exercise_type) AS variety_count,
        (SELECT COUNT(*) FROM user_read_blogs WHERE user_id = $1) AS read_count,
        (SELECT COALESCE(SUM(damage_dealt), 0) FROM event_participants WHERE user_id = $1) AS boss_damage
      FROM reps r
      LEFT JOIN exercises e ON e.slug = r.exercise_type
      WHERE r.user_id = $1
    `, [userId, parseFloat(user.body_weight) || 75.0]);

    // Los días congelados o de descanso cuentan como activos.
    const streak = await getCurrentStreak(userId, (text, params) => client.query(text, params));

    const totalReps = toInt(totals.total_reps);
    const totalVolume = Number(totals.total_volume);
    const intXP = toInt(totals.read_count) * 100;
    const fthXP = toInt(Number(totals.boss_damage) / 50);
    const chaXP = user.cha_xp || 0;

    // INT acelera el entrenamiento: +5 % de XP por nivel por encima de 1.
    const intBonus = 1 + ((getStatLevel(intXP) - 1) * 0.05);
    const withIntBonus = (xp) => toInt(Math.round(Math.floor(xp) * intBonus));
    const strXP = withIntBonus(totalVolume * 0.05);
    const dexXP = withIntBonus(Math.round(Number(totals.explosive_xp)));
    const endXP = withIntBonus(totalReps * 5);
    const vigXP = withIntBonus((streak * 100) + (Number(totals.variety_count) * 50));

    // `scholar` sube la XP global del personaje (el nivel), no la de cada stat.
    const perks = getPerkBonuses(user.skill_perks);
    const totalXP = toInt((strXP + dexXP + endXP + vigXP + intXP + fthXP + chaXP) * (1 + perks.xpPct));
    const newLevel = getGlobalLevel(totalXP);

    // Subir de nivel ya no regala cofre: el premio es el punto de habilidad.
    // `level_chests_claimed` se conserva para avisar una sola vez de cada nivel.
    const leveledUp = newLevel > (user.level_chests_claimed || 1);

    let skillPoints = 0;
    const levelsGained = Math.max(0, newLevel - (user.skill_points_claimed || 1));
    if (levelsGained > 0) {
      skillPoints = levelsGained * (1 + perks.levelupPoints);          // ascension: +N por nivel
      for (let i = 0; i < levelsGained; i++) {
        if (Math.random() < perks.pointChance) skillPoints++;          // mentor: tirada por nivel
      }
    }

    // Racha: 50 + 5 por día hasta 30 días (55 → 200), una vez al día. Con tope para
    // que mantener la racha no pague más que entrenar (auditoría 2026-07).
    const today = getLocalDateString();
    const lastRewardDate = user.last_streak_reward_date ? getLocalDateString(user.last_streak_reward_date) : null;
    const streakCoins = streak > 0 && lastRewardDate !== today ? 50 + 5 * Math.min(streak, 30) : 0;

    const { rows: [saved] } = await client.query(`
      UPDATE users
      SET total_reps = $2, str_xp = $3, dex_xp = $4, end_xp = $5, vig_xp = $6, int_xp = $7, fth_xp = $8,
          total_xp = $9,
          current_level = $10,
          level_chests_claimed = GREATEST(COALESCE(level_chests_claimed, 1), $10),
          reppy_coins = reppy_coins + $11,
          last_streak_reward_date = CASE WHEN $11 > 0 THEN $12::date ELSE last_streak_reward_date END,
          skill_points = COALESCE(skill_points, 0) + $13,
          skill_points_claimed = GREATEST(COALESCE(skill_points_claimed, 1), $10)
      WHERE id = $1
      RETURNING ${PROGRESS_COLUMNS.join(', ')}
    `, [
      userId, totalReps, strXP, dexXP, endXP, vigXP, intXP, fthXP, totalXP, newLevel,
      streakCoins, today, skillPoints,
    ]);

    return { saved, streak, totalVolume, leveledUp, streakCoins, previousLevel: user.current_level || 0 };
  });

  if (!outcome) return undefined;
  const { saved, streak, totalVolume, leveledUp, streakCoins, previousLevel } = outcome;
  recalcCache.set(userId, { at: Date.now(), streak, totalVolume });

  // Avisos y misiones, ya con todo guardado: si fallan no deshacen el progreso.
  if (leveledUp) {
    await createNotification(userId, 'LEVEL_UP', null, `¡Has alcanzado el nivel ${saved.current_level}!`, String(saved.current_level));
  }
  if (streakCoins > 0) {
    await createNotification(userId, 'STREAK_REWARD', null, `¡Racha de ${streak} días! Has ganado ${streakCoins} Reppy Coins`, String(streak));
  }
  await updateMissions(userId, {
    streak,
    xp_str: saved.str_xp,
    xp_pwr: saved.dex_xp,   // pwr y agi son los nombres antiguos de dex
    xp_agi: saved.dex_xp,
    xp_end: saved.end_xp,
  }, { incremental: false });
  if (saved.current_level - previousLevel >= 2) await updateMissions(userId, { level_up_2: 1 });

  return toStatsResult(saved, { streak, totalVolume });
};
