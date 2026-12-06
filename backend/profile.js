import express from 'express';
import { query } from './db.js';
import { recalculateUserStats, augmentUserWithLevels, getStatLevel, getGlobalLevel, getXPForLevel } from './utils/stats.js';
import { optionalAuthenticate } from './middleware.js';
import { prestigeSql } from './utils/prestige.js';

const router = express.Router();

// El esquema de `items`/`user_items` y las columnas de `users` que esta ruta
// necesita vivían aquí, creándose en la PRIMERA petición a /profile. Eso era
// DDL en el hot path (locks de tabla por request) y una cuarta fuente de
// esquema divergente. Todo eso está ahora en `schema.sql`, que se aplica al
// arrancar el backend (auditoría 2026-07, opción A).

// Top public users for SSG prerendering
router.get('/top-public', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 100, 200);
    const result = await query(
      // total_reps >= 50: only expose athletes with real activity to Google's
      // index (SSG athlete sitemap). Below this the profile is near-empty and is
      // thin content that shouldn't be crawled. (auditoría 2026-07, SEO)
      `SELECT id, name, username, avatar_url, current_level, total_reps
       FROM users
       WHERE is_private = false AND username IS NOT NULL AND total_reps >= 50
       ORDER BY total_reps DESC
       LIMIT $1`,
      [limit]
    );
    res.json(result.rows);
  } catch (e) {
    res.status(500).json({ message: 'Error fetching top users' });
  }
});

// Resolve username → user id (frontend then fetches /api/profile/:id)
router.get('/u/:username', async (req, res) => {
  try {
    const result = await query(
      'SELECT id FROM users WHERE username = $1 AND is_private = false',
      [req.params.username.toLowerCase()]
    );
    if (!result.rows[0]) return res.status(404).json({ message: 'Athlete not found' });
    res.json({ id: result.rows[0].id });
  } catch (e) {
    res.status(500).json({ message: 'Error resolving username' });
  }
});

router.get('/:id', optionalAuthenticate, async (req, res) => {
  const rawId = req.params.id;
  const { type = 'pullups' } = req.query;
  console.log(`[PROFILE_API] INCOMING - ID: ${rawId}, TYPE: ${type}`);

  try {
    // Try to find the user. If they have a 'user_' prefix or not, we want to be robust.
    let userResult = await query(`
        SELECT u.id, u.name, u.username, u.bio, u.profile_link, u.banner_url, u.avatar_url, u.reppy_coins, u.reppy_gems, u.daily_goal,
               u.str_xp, u.dex_xp, u.end_xp, u.vig_xp, u.int_xp, u.fth_xp, u.total_xp, u.body_weight, u.is_private,
               u.current_level, u.level_chests_claimed, u.level_chests,
               u.damage_multiplier, u.damage_multiplier_expiry, u.stat_buffs,
               u.equipped_title_id, u.equipped_border_id, u.equipped_background_id, u.equipped_post_background_id,
               u.equipped_head_id, u.equipped_weapon_id, u.equipped_armor_id, u.equipped_boots_id,
               cTitle.name as title_name, cTitle.css_value as title_css,
               cBorder.name as border_name, cBorder.css_value as border_css,
               ${prestigeSql('u')},
               cAvatar.css_value as avatar_css,
               cBackground.css_value as background_css,
               iHead.name as head_name, iHead.rarity as head_rarity, iHead.stats as head_stats,
               iWeapon.name as weapon_name, iWeapon.rarity as weapon_rarity, iWeapon.stats as weapon_stats,
               iArmor.name as armor_name, iArmor.rarity as armor_rarity, iArmor.stats as armor_stats,
               iBoots.name as boots_name, iBoots.rarity as boots_rarity, iBoots.stats as boots_stats
        FROM users u
        LEFT JOIN items cTitle ON u.equipped_title_id = cTitle.id AND cTitle.type = 'title'
        LEFT JOIN items cBorder ON u.equipped_border_id = cBorder.id AND cBorder.type = 'border'
        LEFT JOIN items cAvatar ON u.equipped_avatar_id = cAvatar.id AND cAvatar.type = 'avatar'
        LEFT JOIN items cBackground ON u.equipped_background_id = cBackground.id AND cBackground.type = 'background'
        LEFT JOIN items iHead ON u.equipped_head_id = iHead.id
        LEFT JOIN items iWeapon ON u.equipped_weapon_id = iWeapon.id
        LEFT JOIN items iArmor ON u.equipped_armor_id = iArmor.id
        LEFT JOIN items iBoots ON u.equipped_boots_id = iBoots.id
        WHERE u.id = $1
      `, [rawId]);

    // If not found and ID starts with 'user_', try without it. Or vice versa.
    if (!userResult || userResult.rowCount === 0) {
      const altId = rawId.startsWith('user_') ? rawId.replace('user_', '') : `user_${rawId}`;
      console.log(`[PROFILE_API] Not found with ${rawId}, trying ${altId}`);
      userResult = await query(`
        SELECT u.id, u.name, u.username, u.bio, u.profile_link, u.banner_url, u.avatar_url, u.reppy_coins, u.reppy_gems, u.daily_goal,
               u.str_xp, u.dex_xp, u.end_xp, u.vig_xp, u.int_xp, u.fth_xp, u.total_xp, u.body_weight, u.is_private,
               u.current_level, u.level_chests_claimed, u.level_chests,
               u.damage_multiplier, u.damage_multiplier_expiry, u.stat_buffs,
               u.equipped_title_id, u.equipped_border_id, u.equipped_background_id, u.equipped_post_background_id,
               u.equipped_head_id, u.equipped_weapon_id, u.equipped_armor_id, u.equipped_boots_id,
               cTitle.name as title_name, cTitle.css_value as title_css,
               cBorder.name as border_name, cBorder.css_value as border_css,
               ${prestigeSql('u')},
               cAvatar.css_value as avatar_css,
               cBackground.css_value as background_css,
               iHead.name as head_name, iHead.rarity as head_rarity, iHead.stats as head_stats,
               iWeapon.name as weapon_name, iWeapon.rarity as weapon_rarity, iWeapon.stats as weapon_stats,
               iArmor.name as armor_name, iArmor.rarity as armor_rarity, iArmor.stats as armor_stats,
               iBoots.name as boots_name, iBoots.rarity as boots_rarity, iBoots.stats as boots_stats
        FROM users u
        LEFT JOIN items cTitle ON u.equipped_title_id = cTitle.id AND cTitle.type = 'title'
        LEFT JOIN items cBorder ON u.equipped_border_id = cBorder.id AND cBorder.type = 'border'
        LEFT JOIN items cAvatar ON u.equipped_avatar_id = cAvatar.id AND cAvatar.type = 'avatar'
        LEFT JOIN items cBackground ON u.equipped_background_id = cBackground.id AND cBackground.type = 'background'
        LEFT JOIN items iHead ON u.equipped_head_id = iHead.id
        LEFT JOIN items iWeapon ON u.equipped_weapon_id = iWeapon.id
        LEFT JOIN items iArmor ON u.equipped_armor_id = iArmor.id
        LEFT JOIN items iBoots ON u.equipped_boots_id = iBoots.id
        WHERE u.id = $1
      `, [altId]);
    }

    if (!userResult || userResult.rowCount === 0) {
      console.log(`[PROFILE_API] User ${rawId} not found even with alt ID`);
      return res.status(404).json({ message: 'User not found' });
    }
    
    const userRaw = userResult.rows[0];
    const userId = userRaw.id; // Use the actual ID found in DB
    const isOwnProfile = req.user?.id === userId;

    if (userRaw.is_private && !isOwnProfile) {
      return res.status(404).json({ message: 'User not found' });
    }

    const isGlobal = type === 'all';
    const typeFilter = isGlobal ? '' : 'AND exercise_type = $2';
    const params = isGlobal ? [userId] : [userId, type];

    const [
      heatmapResult,
      totalRes,
      recentLogs,
      readBlogsRes,
      hasNewInventoryRes,
      favResult,
      breakdownRes,
      purchasedBundles,
      socialRes
    ] = await Promise.all([
      query(
        `SELECT TO_CHAR(date, 'YYYY-MM-DD') AS date, exercise_type, SUM(count)::int as count,
                COALESCE((SELECT unit FROM exercises WHERE slug = exercise_type), 'reps') AS unit,
                (SELECT title_key FROM exercises WHERE slug = exercise_type) AS title_key,
                SUM(COALESCE(boss_damage_dealt, 0))::float AS damage,
                SUM(COALESCE(base_damage, 0))::float AS base,
                SUM(COALESCE(gear_bonus, 0))::float AS gear,
                SUM(COALESCE(buff_bonus, 0))::float AS buff,
                BOOL_OR(COALESCE(is_crit, false)) AS crit
         FROM reps
         WHERE user_id = $1 ${typeFilter}
         GROUP BY date, exercise_type ORDER BY date ASC`,
        params
      ),
      query(
        `SELECT SUM(count)::int as total FROM reps WHERE user_id = $1 ${typeFilter}`,
        params
      ),
      query(
        `SELECT id, date, count, exercise_type FROM reps WHERE user_id = $1 ${typeFilter} ORDER BY date DESC LIMIT 20`,
        params
      ),
      query('SELECT post_slug FROM user_read_blogs WHERE user_id = $1', [userId]),
      query('SELECT EXISTS(SELECT 1 FROM user_items WHERE user_id = $1 AND is_new = TRUE)', [userId]),
      query('SELECT exercise_type, SUM(count) as total FROM reps WHERE user_id = $1 GROUP BY exercise_type ORDER BY total DESC LIMIT 1', [userId]),
      query(
        `SELECT r.exercise_type as type, 
                COALESCE(e.unit, 'reps') as unit,
                SUM(r.count)::int as count,
                SUM(CASE WHEN e.unit = 'seconds' THEN 0 ELSE r.count * (COALESCE(r.added_weight, 0) + u.body_weight) END)::float as volume
         FROM reps r
         LEFT JOIN exercises e ON e.slug = r.exercise_type
         JOIN users u ON r.user_id = u.id
         WHERE r.user_id = $1 
         GROUP BY r.exercise_type, e.unit 
         ORDER BY volume DESC`,
        [userId]
      ),
      query(`
        SELECT i.bundle_items FROM user_items ui
        JOIN items i ON ui.item_id = i.id
        WHERE ui.user_id = $1 AND i.type = 'bundle' AND i.bundle_items IS NOT NULL
      `, [userId]),
      query(
        `SELECT
           (SELECT COUNT(DISTINCT date) FROM reps WHERE user_id = $1)::int AS workouts,
           (SELECT COUNT(*) FROM friendships WHERE user_id_2 = $1 AND status = 'accepted')::int AS followers,
           (SELECT COUNT(*) FROM friendships WHERE user_id_1 = $1 AND status = 'accepted')::int AS following`,
        [userId]
      )
    ]);

    const totalReps = parseInt(totalRes.rows[0]?.total || 0);
    const readBlogs = readBlogsRes.rows.map(r => r.post_slug);
    const hasNewInventory = hasNewInventoryRes.rows[0].exists;
    const favExercise = favResult.rows[0]?.exercise_type || 'pullups';

    // --- BUNDLE AUTO-SYNC PROTOCOL ---
    try {
      const allItemIds = purchasedBundles.rows
        .flatMap(bundle => bundle.bundle_items.split(','))
        .map(id => parseInt(id.trim()))
        .filter(id => !isNaN(id));

      if (allItemIds.length > 0) {
        await query(`
          INSERT INTO user_items (user_id, item_id, is_new)
          SELECT $1, unnest($2::int[]), TRUE
          ON CONFLICT (user_id, item_id) DO NOTHING
        `, [userId, allItemIds]);
      }
    } catch (syncError) {
      console.error('[PROFILE_API] Bundle Sync Warning:', syncError.message);
    }

    // RPG CALCULATIONS - Now handled by shared utility
    // Los stats ya se recalculan en cada registro: ver un perfil no necesita rehacerlos
    // (eran ~10 consultas en serie en cada visita, lo más lento del perfil).
    const statsResult = await recalculateUserStats(userId, false, 5 * 60 * 1000);
    
    // Dynamic Title Selection
    const totalXPForTitle = statsResult.total_xp || 0;
    let dynamicTitle = 'novice';
    if (totalXPForTitle > 40000) dynamicTitle = 'specter';
    else if (totalXPForTitle > 15000) dynamicTitle = 'war_god';
    else if (totalXPForTitle > 5000) dynamicTitle = 'olympus';
    else if (totalXPForTitle > 1500) dynamicTitle = 'dragon_slayer';
    else if (totalXPForTitle > 500) dynamicTitle = 'spartan';

    // Sin título equipado se manda una clave («novice»…) y el cliente la traduce.
    const finalTitleName = userRaw.title_name ? userRaw.title_name : null;
    const finalTitleCss = userRaw.title_name ? userRaw.title_css : '';

    // Perfil público mínimo: peso, monedas y gemas solo los ve su dueño.
    if (!isOwnProfile) {
      delete userRaw.body_weight;
      delete userRaw.reppy_coins;
      delete userRaw.reppy_gems;
    }

    // Create the augmented user object
    const finalUser = augmentUserWithLevels({
      ...userRaw,
      ...statsResult,
      read_blogs: readBlogs,
      has_new_inventory: hasNewInventory,
      title_name: finalTitleName,
      title_dynamic: userRaw.title_name ? null : dynamicTitle,
      title_css: finalTitleCss
    });

    console.log(`[PROFILE_API] SUCCESS for ${userId} - Title: ${finalTitleName} XP: ${finalUser.total_xp}`);
    
    res.json({
      user: finalUser,
      // Sin campos vacíos y con cada nombre de ejercicio una sola vez: el heatmap
      // es casi todo el peso de esta respuesta.
      heatmap: heatmapResult.rows.map(({ title_key, ...row }) =>
        Object.fromEntries(Object.entries(row).filter(([key, value]) => key === 'count' || (value && !(key === 'unit' && value === 'reps'))))),
      titles: Object.fromEntries(heatmapResult.rows.filter(r => r.title_key).map(r => [r.exercise_type, r.title_key])),
      social: socialRes.rows[0],
      stats: { 
        totalReps: finalUser.total_reps, 
        streak: finalUser.streak, 
        favExercise, 
        totalXP: finalUser.total_xp, 
        totalVolume: finalUser.total_volume, 
        breakdown: breakdownRes.rows || [] 
      },
      recentLogs: recentLogs.rows || []
    });
  } catch (error) {
    console.error('CRITICAL ERROR IN /api/profile/[id]:', error.message);
    console.error(error.stack);
    res.status(500).json({ message: 'Error fetching profile', error: error.message });
  }
});

export default router;
