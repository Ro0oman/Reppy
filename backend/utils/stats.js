import { query } from '../db.js';
import { createNotification } from './notifications.js';
import { getLocalDateString } from './date.js';
import { getStreakStatus } from './streak.js';
import { getPerkBonuses } from './perks.js';

/**
 * Shared utility to recalculate and sync user stats (total_reps and XP levels)
 * based on the absolute history of their reps.
 * This ensures consistency and allows levels to "go down" if reps are deleted.
 * 
 * Formulas (based on profile.js):
 * - STR XP: floor(totalVolume * 0.05)
 * - PWR XP: floor(maxWeight * 25)
 * - END XP: floor(totalReps * 5)
 * - AGI XP: floor((streak * 40) + (varietyCount * 75))
 * - END XP: floor(totalReps * 5)
 * - AGI XP: floor((streak * 40) + (varietyCount * 75))
 */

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



const recalcCache = new Map();

/**
 * Shared utility to recalculate and sync user stats (total_reps and XP levels)
 * based on the absolute history of their reps.
 * @param {string} userId - The ID of the user to recalculate
 * @param {boolean} force - If true, bypasses the throttle
 * @param {number} maxAgeMs - Cuánto vale un cálculo reciente (10 s por defecto; el perfil usa más)
 */
export const recalculateUserStats = async (userId, force = false, maxAgeMs = 10000) => {
  const now = Date.now();
  if (!force && recalcCache.has(userId)) {
    const last = recalcCache.get(userId);
    if (now - last < maxAgeMs) {
       // Return current data from DB instead of recalculating
       const currentRes = await query('SELECT * FROM users WHERE id = $1', [userId]);
       return currentRes.rows[0];
    }
  }

  try {
    // 1. Get user data for level tracking
    const userRes = await query(`
      SELECT body_weight, current_level, level_chests_claimed, level_chests, cha_xp, last_streak_reward_date,
             skill_points, skill_points_claimed, skill_perks,
             equipped_head_id, equipped_weapon_id, equipped_armor_id, equipped_boots_id
      FROM users WHERE id = $1
    `, [userId]);
    if (userRes.rows.length === 0) return;
    const user = userRes.rows[0];
    const bodyWeight = parseFloat(user.body_weight) || 75.0;

    const statsRes = await query(`
      SELECT
        SUM(CASE WHEN COALESCE(e.unit, 'reps') = 'seconds' THEN 0 ELSE r.count END)::int as total_reps,
        SUM(CASE WHEN COALESCE(e.unit, 'reps') = 'seconds' THEN 0 ELSE r.count * (COALESCE(r.added_weight, 0) + $2) END) as total_volume,
        SUM(CASE
          WHEN r.exercise_type IN ('muscleups', 'weighted_pullups') OR COALESCE(e.stat_type, '') = 'pwr_xp'
          THEN (r.count * (10 + COALESCE(r.added_weight, 0)))
          ELSE 0
        END)::int as calculated_pwr_xp,
        COUNT(DISTINCT r.exercise_type) as variety_count
      FROM reps r
      LEFT JOIN exercises e ON e.slug = r.exercise_type
      WHERE r.user_id = $1
    `, [userId, bodyWeight]);

    const stats = statsRes.rows[0] || {};
    const totalReps = parseInt(stats.total_reps || 0);
    const totalVolume = parseFloat(stats.total_volume || 0);
    const pwrXP = parseInt(stats.calculated_pwr_xp || 0);
    const varietyCount = parseInt(stats.variety_count || 0);

    // 2. Calculate Streak. Freezes count as protected active days.
    const streakStatus = await getStreakStatus(userId);
    const streak = streakStatus.streak;

    // 3. New Stat Logic (6-Stat System)
    
    // INT: Knowledge (Blog Reads) - 100 XP per unique article
    const intRes = await query('SELECT COUNT(*)::int as read_count FROM user_read_blogs WHERE user_id = $1', [userId]);
    const intXP = (intRes.rows[0]?.read_count || 0) * 100;

    // FTH: Community/Faith (Total Boss Damage) - 1 XP per 50 damage dealt historically
    const fthRes = await query('SELECT SUM(damage_dealt)::bigint as total_dmg FROM event_participants WHERE user_id = $1', [userId]);
    const fthXP = Math.floor(Number(fthRes.rows[0]?.total_dmg || 0) / 50);

    // VIG: Resilience (mapped from streak and consistency)
    const baseVigXP = Math.floor((streak * 100) + (varietyCount * 50));

    // 4. Item Bonuses
    const equipmentRes = await query(`
      SELECT stats FROM items 
      WHERE id IN ($1, $2, $3, $4)
    `, [user.equipped_head_id, user.equipped_weapon_id, user.equipped_armor_id, user.equipped_boots_id]);
    
    const itemBonuses = { str: 0, dex: 0, end: 0, vig: 0, int: 0, fth: 0, cha: 0 };
    equipmentRes.rows.forEach(item => {
      const stats = item.stats || {};
      Object.keys(stats).forEach(key => {
        if (itemBonuses[key] !== undefined) {
          itemBonuses[key] += (stats[key] || 0);
        }
      });
    });

    // Core Stats (STR, END)
    const baseStrXP = Math.floor(totalVolume * 0.05);
    const baseEndXP = Math.floor(totalReps * 5);

    // INT BONUS: Knowledge makes training more efficient
    const intLvl = getStatLevel(intXP); // Base INT level
    const intBonus = 1 + ((intLvl - 1) * 0.05); // +5% XP gain per level above 1

    const strXP = Math.round(baseStrXP * intBonus);
    const dexXP = Math.round(pwrXP * intBonus);
    const endXP = Math.round(baseEndXP * intBonus);
    const vigXP = Math.round(baseVigXP * intBonus);

    // Include charisma
    const chaXP = user.cha_xp || 0;

    // Skill-tree perks that affect progression (scholar = +% XP, mentor = bonus points).
    const progressionBonuses = getPerkBonuses(user.skill_perks);

    // Total XP for Character Level. The scholar perk boosts the global character
    // XP (and thus level), not the individual stat levels.
    const rawTotalXP = strXP + dexXP + endXP + vigXP + intXP + fthXP + chaXP;
    const totalXP = Math.floor(rawTotalXP * (1 + progressionBonuses.xpPct));

    // 4. Character Level Calculation (Dynamic Quadratic: base 1000)
    // L = (1 + sqrt(1 + 8 * totalXP / 1000)) / 2
    const levelFloat = (1 + Math.sqrt(1 + 0.008 * totalXP)) / 2;
    const newLevel = Math.floor(levelFloat);
    
    const xpCurrentLevelStart = getXPForLevel(newLevel, 1000);
    const xpNextLevelStart = getXPForLevel(newLevel + 1, 1000);
    
    const xpIntoLevel = totalXP - xpCurrentLevelStart;
    const xpForNextLevel = xpNextLevelStart - xpCurrentLevelStart;

    // 5. Reward Logic. Levelling no longer grants a chest — the skill point earned
    // per level (granted below) is the reward. We still track level_chests_claimed
    // purely to detect a fresh level-up for the notification (no chests added).
    const additionalChests = 0;
    let newLevelChestsClaimed = user.level_chests_claimed || 1;

    if (newLevel > newLevelChestsClaimed) {
      newLevelChestsClaimed = newLevel;

      await createNotification(
        userId,
        'LEVEL_UP',
        null,
        `¡Has alcanzado el nivel ${newLevel}!`,
        newLevel.toString()
      );
    }

    // --- SKILL POINTS (1 per level reached) — mirrors the chest grant above ---
    let additionalSkillPoints = 0;
    let newSkillPointsClaimed = user.skill_points_claimed || 1;
    if (newLevel > newSkillPointsClaimed) {
      const levelsGained = newLevel - newSkillPointsClaimed; // base: 1 point per level
      additionalSkillPoints = levelsGained;
      newSkillPointsClaimed = newLevel;

      // ascension perk: deterministic +N extra points per level gained (max +2).
      if (progressionBonuses.levelupPoints > 0) {
        additionalSkillPoints += levelsGained * progressionBonuses.levelupPoints;
      }

      // mentor perk: each new level independently rolls for +1 bonus skill point.
      if (progressionBonuses.pointChance > 0) {
        let bonusPoints = 0;
        for (let i = 0; i < levelsGained; i++) {
          if (Math.random() < progressionBonuses.pointChance) bonusPoints++;
        }
        additionalSkillPoints += bonusPoints;
      }
    }

    // --- STREAK REWARDS ---
    const todayStr = getLocalDateString();
    let additionalCoins = 0;
    let newLastStreakRewardDate = user.last_streak_reward_date;

    // We reward if the streak is active (>0) AND it's a new day since the last reward
    // Note: streak is already calculated in step 2.
    const lastRewardDate = user.last_streak_reward_date ? getLocalDateString(user.last_streak_reward_date) : null;
    
    if (streak > 0 && lastRewardDate !== todayStr) {
      // Streak reward capped at 200 coins/day. Previously `streak * 50` grew
      // unbounded, making "just keep the streak alive" dwarf actually training
      // (auditoría 2026-07: ~85-90% del ingreso diario venía de abrir, no de
      // entrenar). Base 50 + 5 por día de racha hasta un tope de 30 días:
      //   streak 1 -> 55 · 10 -> 100 · 30+ -> 200 (cap).
      additionalCoins = 50 + 5 * Math.min(streak, 30);
      newLastStreakRewardDate = todayStr;

      await createNotification(
        userId,
        'STREAK_REWARD',
        null,
        `¡Racha de ${streak} días! Has ganado ${additionalCoins} Reppy Coins`,
        streak.toString()
      );
    }

    // 6. Final Sync to Users Table
    await query(`
      UPDATE users 
      SET 
        total_reps = $2,
        str_xp = $3,
        dex_xp = $4,
        end_xp = $5,
        vig_xp = $6,
        int_xp = $7,
        fth_xp = $8,
        total_xp = $9,
        current_level = $10,
        level_chests = COALESCE(level_chests, 0) + $11,
        level_chests_claimed = $12,
        reppy_coins = reppy_coins + $13,
        last_streak_reward_date = $14,
        skill_points = COALESCE(skill_points, 0) + $15,
        skill_points_claimed = $16
      WHERE id = $1
    `, [
      userId,
      totalReps,
      strXP, dexXP, endXP, vigXP, intXP, fthXP,
      totalXP,
      newLevel,
      additionalChests,
      newLevelChestsClaimed,
      additionalCoins,
      newLastStreakRewardDate,
      additionalSkillPoints,
      newSkillPointsClaimed
    ]);
    
    // 7. Mission Triggers (XP and Streaks are absolute values, use isIncremental = false)
    const { updateMissionProgress } = await import('./missions.js');
    await updateMissionProgress(userId, 'streak', streak, false);
    await updateMissionProgress(userId, 'xp_str', strXP, false);
    await updateMissionProgress(userId, 'xp_pwr', dexXP, false); // dexXP maps to xp_pwr goal type
    await updateMissionProgress(userId, 'xp_end', endXP, false);
    await updateMissionProgress(userId, 'xp_agi', dexXP, false); // mapping agi to dex for legacy missions
    
    if (newLevel - (user.current_level || 0) >= 2) {
      await updateMissionProgress(userId, 'level_up_2', 1);
    }

    const result = {
      total_reps: totalReps,
      str_xp: strXP,
      dex_xp: dexXP,
      end_xp: endXP,
      vig_xp: vigXP,
      int_xp: intXP,
      fth_xp: fthXP,
      cha_xp: chaXP,
      total_xp: totalXP,
      current_level: newLevel,
      xp_into_level: xpIntoLevel,
      xp_for_next_level: xpForNextLevel,
      streak,
      total_volume: totalVolume
    };

    recalcCache.set(userId, Date.now());
    return result;

  } catch (err) {
    console.error(`[STATS_UTILS] CRITICAL: Failed to recalculate stats for user ${userId}:`, err);
    throw err;
  }
};
