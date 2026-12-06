import express from 'express';
import { query } from './db.js';
import { authenticate } from './middleware.js';
import { autoGrantPendingChests } from './utils/bossRewards.js';
import sharp from 'sharp';

import { recalculateUserStats, getXPForLevel, augmentUserWithLevels } from './utils/stats.js';
import { prestigeSql } from './utils/prestige.js';

const router = express.Router();

// Campos que nunca deben salir hacia el cliente (se guardan en localStorage).
const SENSITIVE_USER_FIELDS = ['password_hash', 'hevy_api_key', 'hevy_webhook_token', 'token_version'];
const toSafeUser = (row) => {
  const safe = { ...row };
  for (const f of SENSITIVE_USER_FIELDS) delete safe[f];
  return safe;
};

// Solo http(s): el enlace se pinta como <a href> en el perfil público.
// Devuelve null si viene vacío y false si no es válido.
const normalizeProfileLink = (raw) => {
  const text = String(raw || '').trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.')) return false;
    return url.href.length <= 255 ? url.href : false;
  } catch {
    return false;
  }
};

// Get current user profile
router.get('/me', authenticate, async (req, res) => {
  try {
    // Auto-grant any pending chests before returning profile
    await autoGrantPendingChests(req.user.id);

    const result = await query(
      `SELECT u.*,
              t.name as title_name, t.css_value as title_css,
              b.css_value as border_css,
              ${prestigeSql('u')},
              a.css_value as avatar_css,
              bg.css_value as background_css,
              iHead.stats as head_stats,
              iWeapon.stats as weapon_stats,
              iArmor.stats as armor_stats,
              iBoots.stats as boots_stats
       FROM users u
       LEFT JOIN items t ON u.equipped_title_id = t.id
       LEFT JOIN items b ON u.equipped_border_id = b.id
       LEFT JOIN items a ON u.equipped_avatar_id = a.id
       LEFT JOIN items bg ON u.equipped_background_id = bg.id
       LEFT JOIN items iHead ON u.equipped_head_id = iHead.id
       LEFT JOIN items iWeapon ON u.equipped_weapon_id = iWeapon.id
       LEFT JOIN items iArmor ON u.equipped_armor_id = iArmor.id
       LEFT JOIN items iBoots ON u.equipped_boots_id = iBoots.id
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) return res.status(404).json({ message: 'User not found' });
    
    // Get read blogs list for indicators
    const readBlogsRes = await query(
      'SELECT post_slug FROM user_read_blogs WHERE user_id = $1',
      [req.user.id]
    );
    const readBlogs = readBlogsRes.rows.map(r => r.post_slug);

    // Calculate derived stats using augmented logic
    const user = {
      ...augmentUserWithLevels(toSafeUser(result.rows[0])),
      read_blogs: readBlogs
    };
    
    res.json(user);
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ message: 'Error fetching profile' });
  }
});

// Portada del perfil. `banner: null` la quita.
router.post('/banner', authenticate, async (req, res) => {
  const { banner } = req.body || {};
  let value = null;
  if (banner !== null) {
    if (typeof banner !== 'string' || !banner.startsWith('data:image/')) {
      return res.status(400).json({ message: 'Formato de imagen no válido' });
    }
    try {
      const buffer = Buffer.from(banner.split(';base64,').pop(), 'base64');
      const optimized = await sharp(buffer).resize(1200, 360, { fit: 'cover' }).webp({ quality: 70 }).toBuffer();
      value = `data:image/webp;base64,${optimized.toString('base64')}`;
    } catch (error) {
      console.error('Banner processing failed:', error);
      return res.status(400).json({ message: 'No se pudo procesar la imagen' });
    }
  }
  try {
    await query('UPDATE users SET banner_url = $1 WHERE id = $2', [value, req.user.id]);
    res.json({ banner_url: value });
  } catch (error) {
    console.error('Error updating banner:', error);
    res.status(500).json({ message: 'Error al guardar la portada' });
  }
});

// Update user profile
router.patch('/profile', authenticate, async (req, res) => {
  const { is_private, name, daily_goal, body_weight, theme, ui_style, bio, profile_link } = req.body;
  
  try {
    // Dynamically build the update query
    let updateFields = [];
    let params = [];
    let i = 1;

    if (is_private !== undefined) {
      updateFields.push(`is_private = $${i++}`);
      params.push(is_private);
    }
    if (name) {
      updateFields.push(`name = $${i++}`);
      params.push(name);
    }
    if (daily_goal !== undefined) {
      updateFields.push(`daily_goal = $${i++}`);
      params.push(daily_goal);
    }
    if (body_weight !== undefined) {
      updateFields.push(`body_weight = $${i++}`);
      params.push(body_weight);
    }
    if (theme) {
      updateFields.push(`theme = $${i++}`);
      params.push(theme);
    }
    if (ui_style && ['brasa', 'grafito', 'operative', 'aurora', 'vibe', 'classic'].includes(ui_style)) {
      updateFields.push(`ui_style = $${i++}`);
      params.push(ui_style);
    }

    if (bio !== undefined) {
      updateFields.push(`bio = $${i++}`);
      params.push(String(bio || '').trim().slice(0, 200) || null);
    }
    if (profile_link !== undefined) {
      const link = normalizeProfileLink(profile_link);
      if (link === false) return res.status(400).json({ message: 'El enlace debe ser una dirección web válida' });
      updateFields.push(`profile_link = $${i++}`);
      params.push(link);
    }

    if (updateFields.length === 0) return res.json({ message: 'No changes provided' });

    params.push(req.user.id);
    const result = await query(
      `UPDATE users SET ${updateFields.join(', ')} WHERE id = $${i} RETURNING *`,
      params
    );
    res.json({ user: toSafeUser(result.rows[0]) });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ message: 'Error updating profile' });
  }
});

// Estado del onboarding guardado en el servidor (antes vivía en localStorage y se
// perdía al cambiar de dispositivo o limpiar datos). Lista blanca de claves: el
// cliente no puede meter JSON arbitrario en la columna.
const ONBOARDING_FLAGS = ['quickstart_seen', 'goal_dismissed', 'plan_promo_dismissed'];

router.patch('/onboarding', authenticate, async (req, res) => {
  const { key, value = true } = req.body || {};
  if (!ONBOARDING_FLAGS.includes(key) || typeof value !== 'boolean') {
    return res.status(400).json({ message: 'Invalid onboarding flag' });
  }
  try {
    const result = await query(
      `UPDATE users
          SET onboarding_flags = COALESCE(onboarding_flags, '{}'::jsonb) || jsonb_build_object($1::text, $2::boolean)
        WHERE id = $3
        RETURNING onboarding_flags`,
      [key, value, req.user.id]
    );
    res.json({ onboarding_flags: result.rows[0].onboarding_flags });
  } catch (error) {
    console.error('Error saving onboarding flag:', error);
    res.status(500).json({ message: 'Error saving onboarding flag' });
  }
});

// Update avatar (specifically) - Supporting both PATCH and POST
const updateAvatar = async (req, res) => {
  let { avatar_url, is_custom } = req.body;
  
  if (is_custom) {
    // Basic safety check for base64 images
    if (!avatar_url.startsWith('data:image/')) {
      return res.status(400).json({ message: 'Invalid custom avatar format' });
    }

    try {
      // Server-side compression/optimization to guarantee small size
      const base64Data = avatar_url.split(';base64,').pop();
      const buffer = Buffer.from(base64Data, 'base64');
      
      const optimizedBuffer = await sharp(buffer)
        .resize(128, 128, { fit: 'cover' })
        .webp({ quality: 70 })
        .toBuffer();
      
      avatar_url = `data:image/webp;base64,${optimizedBuffer.toString('base64')}`;
      
      console.log(`[AVATAR] Optimized custom avatar. New size: ${Math.round(avatar_url.length / 1024)}KB`);
    } catch (sharpError) {
      console.error('Sharp optimization failed:', sharpError);
      return res.status(400).json({ message: 'Failed to process image' });
    }
  } else {
    // Only allow valid avatar paths
    const validAvatars = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 14, 16, 17, 27, 28, 29, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40].map(i => `/img/avatars/avatar_${i}.webp`);
    
    if (!validAvatars.includes(avatar_url)) {
      return res.status(400).json({ message: 'Invalid avatar selection' });
    }
  }

  try {
    const result = await query(
      'UPDATE users SET avatar_url = $1 WHERE id = $2 RETURNING *',
      [avatar_url, req.user.id]
    );
    res.json({ user: toSafeUser(result.rows[0]) });
  } catch (error) {
    console.error('Error updating avatar:', error);
    res.status(500).json({ message: 'Error updating avatar' });
  }
};

router.patch('/avatar', authenticate, updateAvatar);
router.post('/avatar', authenticate, updateAvatar);

// Delete account (New requirement)
router.delete('/me', authenticate, async (req, res) => {
  try {
    // Note: reps and friendships should have ON DELETE CASCADE in the DB
    // but we can also manually clean them just in case.
    await query('DELETE FROM reps WHERE user_id = $1', [req.user.id]);
    await query('DELETE FROM friendships WHERE user_id_1 = $1 OR user_id_2 = $1', [req.user.id]);
    await query('DELETE FROM users WHERE id = $1', [req.user.id]);
    
    res.json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Error deleting account:', error);
    res.status(500).json({ message: 'Error deleting account' });
  }
});

// Mark rpg release modal as seen
router.patch('/seen-rpg-release', authenticate, async (req, res) => {
  try {
    await query(
      'UPDATE users SET has_seen_rpg_release = true WHERE id = $1',
      [req.user.id]
    );
    res.json({ message: 'RPG release modal marked as seen' });
  } catch (error) {
    console.error('Error updating modal state:', error);
    res.status(500).json({ message: 'Error updating modal state' });
  }
});

// Get user inventory (all items owned)
// Progreso de colección: objetos distintos que tienes frente a los que existen.
// No cuenta consumibles ni lotes (se gastan o se abren) y los exclusivos solo
// suman al total si ya los tienes, porque no se pueden conseguir de otra forma.
router.get('/inventory/collection', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT COUNT(*) FILTER (WHERE owned.item_id IS NOT NULL)::int AS owned,
              COUNT(*)::int AS total
       FROM items i
       LEFT JOIN (SELECT DISTINCT item_id FROM user_items WHERE user_id = $1) owned
         ON owned.item_id = i.id
       WHERE i.type NOT IN ('consumable', 'bundle')
         AND (i.is_exclusive IS NOT TRUE OR owned.item_id IS NOT NULL)`,
      [req.user.id]
    );
    const { owned, total } = result.rows[0];
    res.json({ owned, total, missing: Math.max(0, total - owned) });
  } catch (error) {
    console.error('Error fetching collection progress:', error);
    res.status(500).json({ message: 'Error al calcular la colección' });
  }
});

router.get('/inventory', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT ui.*, i.name, i.description, i.type, i.rarity, i.svg_key, i.image_url, i.stats, i.css_value, i.is_customizable
       FROM user_items ui
       JOIN items i ON ui.item_id = i.id
       WHERE ui.user_id = $1
       ORDER BY ui.acquired_at DESC`,
      [req.user.id]
    );
    
    // Parse stats if they are string
    const items = result.rows.map(item => {
      let parsedStats = item.stats;
      if (typeof item.stats === 'string') {
        try { parsedStats = JSON.parse(item.stats); } catch(e) { parsedStats = {}; }
      }
      return { ...item, stats: parsedStats || {}, owned: true, is_unlocked: true };
    });
    
    res.json(items);
  } catch (error) {
    console.error('Error fetching inventory:', error);
    res.status(500).json({ message: 'Error fetching inventory' });
  }
});

export default router;
