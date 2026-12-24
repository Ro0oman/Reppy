import express from 'express';
import { query, withTransaction } from './db.js';
import { authenticate, isAdmin } from './middleware.js';
import { syncBossHealth } from './utils/boss.js';
import { MAX_INT, parseId, parseInteger, parseText, RequestError, sendError } from './utils/input.js';
import { COSMETIC_TYPES, GEAR_TYPES } from './utils/items.js';
import { runReferralReminders } from './utils/referralReminders.js';

const router = express.Router();

// --- Cosméticos ---

const RARITIES = ['common', 'rare', 'especial', 'legendary', 'calistenico', 'cosmico'];

/** Los campos del formulario de un objeto, ya comprobados. */
const readItem = (body) => {
  const name = parseText(body.name);
  if (!name) throw new RequestError(400, 'Ponle un nombre');
  const rarity = body.rarity || 'common';
  if (!RARITIES.includes(rarity)) throw new RequestError(400, 'Esa rareza no existe');
  const [price, gems] = [body.price, body.price_gems].map((n) => parseInteger(n || 0));
  if (price === null || gems === null) throw new RequestError(400, 'El precio tiene que ser un número entero, de cero para arriba');
  return [name, String(body.description || '').trim(), price, gems, String(body.css_value || '').trim() || null, body.is_seasonal === true, rarity];
};
const itemError = (res, error, fallback) =>
  sendError(res, error.code === '23505' ? new RequestError(409, 'Ya hay un objeto con ese nombre') : error, fallback);

// Todo lo que no es equipo de combate, con cuánta gente lo tiene
router.get('/cosmetics', authenticate, isAdmin, async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT i.*, COUNT(ui.item_id)::int AS owners
       FROM items i
       LEFT JOIN user_items ui ON ui.item_id = i.id
       WHERE NOT (i.type = ANY($1))
       GROUP BY i.id
       ORDER BY i.id DESC`,
      [GEAR_TYPES]);
    res.json(rows);
  } catch (error) {
    sendError(res, error, 'Error al cargar los objetos');
  }
});

router.post('/cosmetics', authenticate, isAdmin, async (req, res) => {
  try {
    const { type } = req.body;
    if (!COSMETIC_TYPES.includes(type)) throw new RequestError(400, 'Ese tipo de cosmético no existe');
    const { rows: [item] } = await query(
      `INSERT INTO items (name, description, price, price_gems, css_value, is_seasonal, rarity, type)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [...readItem(req.body), type]);
    res.status(201).json(item);
  } catch (error) {
    itemError(res, error, 'Error al crear el objeto');
  }
});

// El tipo no se cambia: quien lo lleva puesto se quedaría con dos objetos en el mismo hueco.
router.put('/cosmetics/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const { rows: [item] } = await query(
      `UPDATE items SET name = $1, description = $2, price = $3, price_gems = $4, css_value = $5, is_seasonal = $6, rarity = $7
       WHERE id = $8 RETURNING *`,
      [...readItem(req.body), parseId(req.params.id)]);
    if (!item) throw new RequestError(404, 'Ese objeto ya no existe');
    res.json(item);
  } catch (error) {
    itemError(res, error, 'Error al guardar el objeto');
  }
});

// Delete cosmetic
router.delete('/cosmetics/:id', authenticate, isAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    await query('DELETE FROM items WHERE id = $1', [id]);
    res.json({ message: 'Cosmetic deleted' });
  } catch (error) {
    sendError(res, error, 'Error deleting cosmetic');
  }
});

// --- Jefes ---
// Van uno detrás de otro por `order_index`, siempre hay uno en juego y la vida se calcula con la
// gente activa (utils/boss.js). Las fechas de la tabla no se usan.

/** «Normal», «épico» (×3 de vida) o «legendario» (×8); decide también el cofre que da. */
const readKind = (kind) => {
  if (!['normal', 'epic', 'legendary'].includes(kind)) throw new RequestError(400, 'Esa clase de jefe no existe');
  return { epic: kind === 'epic', legendary: kind === 'legendary' };
};
const readBossName = (value) => {
  const name = parseText(value);
  if (!name) throw new RequestError(400, 'Ponle un nombre');
  return name;
};

// Los jefes, en el orden en que tocan, con cuánta gente les ha pegado
router.get('/bosses', authenticate, isAdmin, async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT b.*, COUNT(p.user_id) FILTER (WHERE COALESCE(p.damage_dealt, 0) + COALESCE(p.past_damage, 0) > 0)::int AS fighters
       FROM boss_fights b
       LEFT JOIN event_participants p ON p.boss_fight_id = b.id
       GROUP BY b.id
       ORDER BY b.order_index, b.id`);
    res.json(rows);
  } catch (error) {
    sendError(res, error, 'Error al cargar los jefes');
  }
});

// Uno nuevo se pone el último: con el orden 0 que se le daba antes, sustituía en el acto al que
// la comunidad estuviera peleando.
router.post('/bosses', authenticate, isAdmin, async (req, res) => {
  try {
    const { description, image_url, boss_gif, boss_damaged, kind = 'normal' } = req.body;
    const { epic, legendary } = readKind(kind);
    const { rows: [{ id }] } = await query(
      `INSERT INTO boss_fights (name, description, image_url, boss_gif, boss_damaged, is_epic, is_legendary, total_hp, current_hp, start_date, end_date, order_index)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 1, 1, NOW(), NOW() + INTERVAL '100 years', (SELECT COALESCE(MAX(order_index), 0) + 1 FROM boss_fights))
       RETURNING id`,
      [readBossName(req.body.name), description || '', image_url || null, boss_gif || null, boss_damaged || null, epic, legendary]);
    await syncBossHealth(id);
    const { rows: [boss] } = await query('SELECT * FROM boss_fights WHERE id = $1', [id]);
    res.status(201).json(boss);
  } catch (error) {
    sendError(res, error, 'Error al crear el jefe');
  }
});

// Solo cambia lo que llega: la vida que le quede, su puesto y su estado no se tocan.
router.put('/bosses/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    const { name, description, image_url, boss_gif, boss_damaged, kind } = req.body;
    const { epic, legendary } = kind === undefined ? {} : readKind(kind);
    const { rowCount } = await query(
      `UPDATE boss_fights SET
         name = COALESCE($1, name), description = COALESCE($2, description), image_url = COALESCE($3, image_url),
         boss_gif = COALESCE($4, boss_gif), boss_damaged = COALESCE($5, boss_damaged),
         is_epic = COALESCE($6, is_epic), is_legendary = COALESCE($7, is_legendary)
       WHERE id = $8`,
      [name === undefined ? null : readBossName(name), description ?? null, image_url ?? null, boss_gif ?? null, boss_damaged ?? null,
        epic ?? null, legendary ?? null, id]);
    if (rowCount === 0) throw new RequestError(404, 'Ese jefe ya no existe');
    if (kind !== undefined) await syncBossHealth(id);
    const { rows: [boss] } = await query('SELECT * FROM boss_fights WHERE id = $1', [id]);
    res.json(boss);
  } catch (error) {
    sendError(res, error, 'Error al guardar el jefe');
  }
});

// Delete Boss
router.delete('/bosses/:id', authenticate, isAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    await query('DELETE FROM boss_fights WHERE id = $1', [id]);
    res.json({ message: 'Boss event deleted' });
  } catch (error) {
    sendError(res, error, 'Error deleting boss');
  }
});


// --- Analytics ---

/**
 * Lo que pasó en siete días, los que acabaron hace `ago`. Las misiones se cuentan por las gemas
 * que dieron: su propia tabla se reescribe cada vez que vuelven a tocar.
 */
const recentWeek = (ago) => query(
  `SELECT
     (SELECT COUNT(*)::int FROM users WHERE DATE(created_at AT TIME ZONE 'UTC') BETWEEN CURRENT_DATE - $1::int - 6 AND CURRENT_DATE - $1::int) AS signups,
     (SELECT COUNT(DISTINCT user_id)::int FROM reps WHERE date BETWEEN CURRENT_DATE - $1::int - 6 AND CURRENT_DATE - $1::int) AS active,
     (SELECT COALESCE(SUM(count), 0)::int FROM reps WHERE date BETWEEN CURRENT_DATE - $1::int - 6 AND CURRENT_DATE - $1::int) AS reps,
     (SELECT COUNT(*)::int FROM gem_transactions WHERE source = 'mission' AND DATE(created_at AT TIME ZONE 'UTC') BETWEEN CURRENT_DATE - $1::int - 6 AND CURRENT_DATE - $1::int) AS missions`,
  [ago]);

router.get('/analytics', authenticate, isAdmin, async (req, res) => {
  try {
    const [
      funnelRes,
      retentionRes,
      nowRes,
      previousRes,
      dailyRes,
    ] = await Promise.all([

      // Funnel: signup → first rep → mission claimed → D1 return
      query(`
        SELECT
          (SELECT COUNT(*)::int FROM users) AS total_signups,
          (SELECT COUNT(DISTINCT user_id)::int FROM reps) AS users_with_reps,
          (SELECT COUNT(DISTINCT user_id)::int FROM gem_transactions WHERE source = 'mission') AS users_mission_claimed,
          (SELECT COUNT(DISTINCT u2.id)::int
           FROM users u2
           WHERE u2.created_at <= NOW() - INTERVAL '2 days'
             AND EXISTS (
               SELECT 1 FROM reps r2
               WHERE r2.user_id = u2.id
                 AND r2.date = DATE(u2.created_at AT TIME ZONE 'UTC') + 1
             )
          ) AS d1_returned
      `),

      // D1 / D7 retention rates
      query(`
        SELECT
          (SELECT COUNT(*)::int FROM users WHERE created_at <= NOW() - INTERVAL '2 days') AS d1_cohort,
          (SELECT COUNT(DISTINCT u.id)::int
           FROM users u
           WHERE u.created_at <= NOW() - INTERVAL '2 days'
             AND EXISTS (
               SELECT 1 FROM reps r WHERE r.user_id = u.id
                 AND r.date = DATE(u.created_at AT TIME ZONE 'UTC') + 1
             )
          ) AS d1_retained,
          (SELECT COUNT(*)::int FROM users WHERE created_at <= NOW() - INTERVAL '8 days') AS d7_cohort,
          (SELECT COUNT(DISTINCT u.id)::int
           FROM users u
           WHERE u.created_at <= NOW() - INTERVAL '8 days'
             AND EXISTS (
               SELECT 1 FROM reps r WHERE r.user_id = u.id
                 AND r.date BETWEEN DATE(u.created_at AT TIME ZONE 'UTC') + 1
                               AND DATE(u.created_at AT TIME ZONE 'UTC') + 7
             )
          ) AS d7_retained
      `),

      // Los últimos siete días, con hoy, y los siete anteriores
      recentWeek(0),
      recentWeek(7),

      // Los últimos 14 días, también los que no tuvieron altas o entrenos: sin ellos, el gráfico
      // juntaba días que no van seguidos.
      query(`
        SELECT day::date AS day,
               (SELECT COUNT(*)::int FROM users WHERE DATE(created_at AT TIME ZONE 'UTC') = day::date) AS signups,
               (SELECT COUNT(DISTINCT user_id)::int FROM reps WHERE date = day::date) AS active
        FROM generate_series(CURRENT_DATE - 13, CURRENT_DATE, INTERVAL '1 day') AS day
        ORDER BY day
      `),
    ]);

    const funnel = funnelRes.rows[0];
    const retention = retentionRes.rows[0];

    const pct = (a, b) => b > 0 ? Math.round((a / b) * 100) : 0;

    res.json({
      funnel: {
        signups: funnel.total_signups,
        activated: funnel.users_with_reps,
        mission_claimed: funnel.users_mission_claimed,
        d1_returned: funnel.d1_returned,
      },
      retention: {
        d1_rate: pct(retention.d1_retained, retention.d1_cohort),
        d1_cohort: retention.d1_cohort,
        d1_retained: retention.d1_retained,
        d7_rate: pct(retention.d7_retained, retention.d7_cohort),
        d7_cohort: retention.d7_cohort,
        d7_retained: retention.d7_retained,
      },
      recent: { now: nowRes.rows[0], previous: previousRes.rows[0] },
      daily: dailyRes.rows, // [{ day, signups, active }], del más antiguo a hoy
    });
  } catch (err) {
    sendError(res, err, 'Error fetching analytics');
  }
});

// Revoke every live session of a user: sube `users.token_version`, que el
// middleware compara contra el claim `tv` del token. Es la palanca de la
// revocación de JWT — sin esto la columna no sirve de nada. Úsalo para logout
// global, al banear, o al quitarle admin a alguien (el rol ya se lee de la BD,
// pero esto además le tira la sesión).
router.post('/revoke-sessions', authenticate, isAdmin, async (req, res) => {
  const { user_id } = req.body;
  if (!user_id) return res.status(400).json({ message: 'user_id required' });
  try {
    const result = await query(
      'UPDATE users SET token_version = COALESCE(token_version, 0) + 1 WHERE id = $1 RETURNING id, token_version',
      [user_id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: 'User not found' });
    res.json({
      message: `Sesiones revocadas para ${result.rows[0].id}`,
      token_version: result.rows[0].token_version,
    });
  } catch (error) {
    sendError(res, error, 'Error revoking sessions');
  }
});

// Give an item to a user by name — creates it if it doesn't exist yet
router.post('/give-item', authenticate, isAdmin, async (req, res) => {
  const { user_id, item_name } = req.body;
  if (!user_id || !item_name) return res.status(400).json({ message: 'user_id and item_name required' });
  try {
    let itemRes = await query('SELECT id, name, type FROM items WHERE LOWER(name) = LOWER($1)', [item_name]);

    // Seed cosmic items on demand if not in DB yet
    if (itemRes.rows.length === 0) {
      const COSMIC = [
        // Cosméticos
        { name: 'Nebula Prime',       type: 'border',     css_value: 'frame-cosmico', price: 12500, price_gems: 300, svg_key: null, stats: null, description: 'Marco CÓSMICO. Creado en el corazón de una nebulosa a 2.000 años luz.' },
        { name: 'Void Ascendant',     type: 'title',      css_value: 'title-cosmico', price: 12500, price_gems: 300, svg_key: null, stats: null, description: 'Título CÓSMICO. Más allá de la materia, más allá del dolor.' },
        { name: 'Galaxy Core',        type: 'background', css_value: 'bg-cosmic',     price: 12500, price_gems: 300, svg_key: null, stats: null, description: 'Fondo CÓSMICO. Una galaxia en espiral como fondo de tus entrenamientos.' },
        // Consumible
        { name: 'Poción Omega',       type: 'consumable', css_value: null, svg_key: 'potion_omega', price: 12500, price_gems: 300, stats: JSON.stringify({ damage_multiplier: 8.0, duration: 7200 }), description: 'CÓSMICO · x8 daño durante 2h. Síntesis de energía estelar condensada.' },
        // Equipo de combate cósmico — stat budget ~42 por pieza (vs ~16 legendary, ~25 calistenico)
        { name: 'Yelmo del Vacío',    type: 'head',   css_value: null, svg_key: 'helmet_void',  price: 15000, price_gems: 300, stats: JSON.stringify({ str: 24, pwr: 20, end: 24, agi: 16 }),  description: 'CÓSMICO · El vacío entre galaxias comprimido en acero estelar. No existe resistencia que no doble ante este yelmo.' },
        { name: 'Filo Estelar',       type: 'weapon', css_value: null, svg_key: 'sword_cosmic', price: 15000, price_gems: 300, stats: JSON.stringify({ str: 30, pwr: 28, crit_chance: 16, crit_damage: 60 }), description: 'CÓSMICO · Forjado en el núcleo de una estrella de neutrones. Cada rep es una explosión de energía cósmica.' },
        { name: 'Coraza Nebulosa',    type: 'armor',  css_value: null, svg_key: 'armor_cosmic', price: 15000, price_gems: 300, stats: JSON.stringify({ end: 28, pwr: 20, str: 20, agi: 16 }),  description: 'CÓSMICO · Placas forjadas con materia oscura. Absorbe el dolor como un agujero negro absorbe la luz.' },
        { name: 'Grebas del Cosmos',  type: 'boots',  css_value: null, svg_key: 'boots_cosmic', price: 15000, price_gems: 300, stats: JSON.stringify({ agi: 28, end: 20, str: 16, pwr: 20 }), description: 'CÓSMICO · La velocidad de la luz hecha calzado. Cada paso resuena en el tejido del espacio-tiempo.' },
      ];
      for (const item of COSMIC) {
        await query(
          `INSERT INTO items (name, description, type, rarity, css_value, price, price_gems, svg_key, stats, is_seasonal)
           VALUES ($1,$2,$3,'cosmico',$4,$5,$6,$7,$8,false)
           ON CONFLICT (name) DO UPDATE SET
             stats = EXCLUDED.stats,
             price = EXCLUDED.price,
             price_gems = EXCLUDED.price_gems,
             description = EXCLUDED.description`,
          [item.name, item.description, item.type, item.css_value, item.price, item.price_gems, item.svg_key || null, item.stats]
        );
      }
      itemRes = await query('SELECT id, name, type FROM items WHERE LOWER(name) = LOWER($1)', [item_name]);
    }

    if (itemRes.rows.length === 0) return res.status(404).json({ message: `Item "${item_name}" not found even after seeding` });
    const item = itemRes.rows[0];
    const given = await query(
      `INSERT INTO user_items (user_id, item_id) SELECT id, $2 FROM users WHERE id = $1
       ON CONFLICT (user_id, item_id) DO UPDATE SET is_new = user_items.is_new RETURNING item_id`,
      [user_id, item.id]);
    if (given.rowCount === 0) throw new RequestError(404, 'User not found');
    res.json({ ok: true, item });
  } catch (err) {
    sendError(res, err, 'Error giving the item');
  }
});

// Force-update cosmic item stats in DB
router.post('/update-cosmic-stats', authenticate, isAdmin, async (req, res) => {
  const COSMIC_STATS = [
    { name: 'Yelmo del Vacío',   stats: { str: 24, pwr: 20, end: 24, agi: 16 } },
    { name: 'Filo Estelar',      stats: { str: 30, pwr: 28, crit_chance: 16, crit_damage: 60 } },
    { name: 'Coraza Nebulosa',   stats: { end: 28, pwr: 20, str: 20, agi: 16 } },
    { name: 'Grebas del Cosmos', stats: { agi: 28, end: 20, str: 16, pwr: 20 } },
  ];
  const results = [];
  for (const item of COSMIC_STATS) {
    const r = await query(
      `UPDATE items SET stats = $1 WHERE name = $2 RETURNING id, name, stats`,
      [JSON.stringify(item.stats), item.name]
    );
    results.push(r.rows[0] || { name: item.name, error: 'not found' });
  }
  res.json({ ok: true, updated: results });
});

// Give gems/coins to a user by ID
router.post('/give-currency', authenticate, isAdmin, async (req, res) => {
  try {
    const { user_id: userId } = req.body;
    if (!userId) throw new RequestError(400, 'user_id required');
    // En negativo, para quitar.
    const [gems, coins] = [req.body.gems, req.body.coins].map(n => parseInteger(n || 0, { min: -MAX_INT }));
    if (gems === null || coins === null) throw new RequestError(400, 'gems and coins must be whole numbers');

    const balance = await withTransaction(async (client) => {
      const { rows: [user] } = await client.query(
        `UPDATE users SET reppy_gems = GREATEST(0, reppy_gems + $1), reppy_coins = GREATEST(0, reppy_coins + $2)
         WHERE id = $3 RETURNING id, reppy_gems, reppy_coins`,
        [gems, coins, userId]
      );
      if (!user) throw new RequestError(404, 'User not found');
      if (gems !== 0) {
        await client.query(
          "INSERT INTO gem_transactions (user_id, amount, source, description) VALUES ($1, $2, 'admin', 'Ajuste desde administración')",
          [userId, gems]);
      }
      return user;
    });
    res.json({ ok: true, ...balance });
  } catch (err) {
    sendError(res, err, 'Error updating the balance');
  }
});

router.post('/send-referral-reminder', authenticate, isAdmin, async (req, res) => {
  try {
    const count = await runReferralReminders();
    res.json({ message: `Referral reminder enviado a ${count} usuarios.` });
  } catch (err) {
    sendError(res, err, 'Error sending the reminders');
  }
});

export default router;
