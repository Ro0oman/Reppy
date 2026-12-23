import express from 'express';
import { query } from './db.js';
import { authenticate } from './middleware.js';
import { autoGrantPendingChests } from './utils/bossRewards.js';
import { parseInteger, parseNumber, parseText, RequestError, sendError } from './utils/input.js';
import { decodeDataUrl, toCoverDataUrl } from './utils/photoImage.js';
import { prestigeSql } from './utils/prestige.js';
import { imageLimiter } from './utils/rateLimiters.js';
import { augmentUserWithLevels } from './utils/stats.js';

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

/** Recorta la imagen que manda el cliente en base64. Lanza un 400 si no es una imagen. */
async function parseImage(raw, width, height) {
  const image = decodeDataUrl(raw);
  if (!image) throw new RequestError(400, 'Formato de imagen no válido');
  try {
    return await toCoverDataUrl(image, width, height);
  } catch (error) {
    console.error('Image processing failed:', error.message);
    throw new RequestError(400, 'No se pudo procesar la imagen');
  }
}

// Portada del perfil. `banner: null` la quita.
router.post('/banner', authenticate, imageLimiter, async (req, res) => {
  try {
    const banner = req.body?.banner;
    const value = banner === null ? null : await parseImage(banner, 1200, 360);
    await query('UPDATE users SET banner_url = $1 WHERE id = $2', [value, req.user.id]);
    res.json({ banner_url: value });
  } catch (error) {
    sendError(res, error, 'Error al guardar la portada');
  }
});

const THEMES = ['light', 'dark', 'system'];

// Ajustes de PATCH /profile: cómo se valida cada uno (null = no vale) y qué se responde.
const PROFILE_FIELDS = {
  is_private: [(v) => (typeof v === 'boolean' ? v : null), 'is_private tiene que ser true o false'],
  name: [(v) => parseText(v, { max: 50 }), 'El nombre tiene que tener entre 1 y 50 caracteres'],
  daily_goal: [(v) => parseInteger(v, { max: 100_000 }), 'La meta diaria tiene que ser un número entre 0 y 100000'],
  body_weight: [(v) => parseNumber(v, { min: 20, max: 500 }), 'El peso tiene que estar entre 20 y 500 kg'],
  theme: [(v) => (THEMES.includes(v) ? v : null), 'Ese tema no existe'],
};

// Update user profile
router.patch('/profile', authenticate, async (req, res) => {
  try {
    const body = req.body || {};
    const { rows: [user] } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    const changes = {};

    for (const [field, [parse, message]] of Object.entries(PROFILE_FIELDS)) {
      const raw = body[field];
      // El formulario manda todos los ajustes. Lo que viene en blanco o no ha cambiado se deja
      // como está: un nombre de Google muy largo, por ejemplo, no puede impedir guardar el resto.
      if (raw === undefined || raw === null || raw === '' || String(raw) === String(user[field])) continue;
      const value = parse(raw);
      if (value === null) throw new RequestError(400, message);
      changes[field] = value;
    }
    if (['brasa', 'grafito', 'operative', 'aurora', 'vibe', 'classic'].includes(body.ui_style)) changes.ui_style = body.ui_style;
    if (body.bio !== undefined) changes.bio = String(body.bio || '').trim().slice(0, 200) || null;
    if (body.profile_link !== undefined) {
      changes.profile_link = normalizeProfileLink(body.profile_link);
      if (changes.profile_link === false) throw new RequestError(400, 'El enlace debe ser una dirección web válida');
    }

    const fields = Object.keys(changes);
    if (fields.length === 0) return res.json({ message: 'No changes provided', user: toSafeUser(user) });

    const result = await query(
      `UPDATE users SET ${fields.map((field, i) => `${field} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`,
      [req.user.id, ...Object.values(changes)]
    );
    res.json({ user: toSafeUser(result.rows[0]) });
  } catch (error) {
    sendError(res, error, 'Error al guardar el perfil');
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

const PRESET_AVATARS = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 14, 16, 17, 27, 28, 29, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40]
  .map(i => `/img/avatars/avatar_${i}.webp`);

// Update avatar (specifically) - Supporting both PATCH and POST
const updateAvatar = async (req, res) => {
  try {
    const { avatar_url: avatar, is_custom: isCustom } = req.body || {};
    if (!isCustom && !PRESET_AVATARS.includes(avatar)) throw new RequestError(400, 'Ese avatar no existe');

    const result = await query(
      'UPDATE users SET avatar_url = $1 WHERE id = $2 RETURNING *',
      [isCustom ? await parseImage(avatar, 128, 128) : avatar, req.user.id]
    );
    res.json({ user: toSafeUser(result.rows[0]) });
  } catch (error) {
    sendError(res, error, 'Error al guardar el avatar');
  }
};

router.patch('/avatar', authenticate, imageLimiter, updateAvatar);
router.post('/avatar', authenticate, imageLimiter, updateAvatar);

// Delete account. Todo lo suyo se borra en cascada (ver las claves foráneas en schema.sql).
// Una sola consulta: o se borra todo o no se borra nada.
router.delete('/me', authenticate, async (req, res) => {
  try {
    await query('DELETE FROM users WHERE id = $1', [req.user.id]);
    res.json({ message: 'Account deleted successfully' });
  } catch (error) {
    sendError(res, error, 'Error al borrar la cuenta');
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
    
    res.json(result.rows.map(item => ({ ...item, stats: item.stats || {}, owned: true, is_unlocked: true })));
  } catch (error) {
    console.error('Error fetching inventory:', error);
    res.status(500).json({ message: 'Error fetching inventory' });
  }
});

export default router;
