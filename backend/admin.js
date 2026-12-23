import express from 'express';
import { query, withTransaction } from './db.js';
import { authenticate, isAdmin } from './middleware.js';
import { MAX_INT, parseInteger, RequestError, sendError } from './utils/input.js';
import { runReferralReminders } from './utils/referralReminders.js';

const router = express.Router();

// --- Cosmetics Management ---

// Create cosmetic
router.post('/cosmetics', authenticate, isAdmin, async (req, res) => {
  const { name, description, type, price, css_value, is_seasonal, rarity } = req.body;
  try {
    const result = await query(
      'INSERT INTO items (name, description, type, price, css_value, is_seasonal, rarity) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
      [name, description, type, price, css_value, is_seasonal || false, rarity || 'common']
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    sendError(res, error, 'Error creating cosmetic');
  }
});

// Update cosmetic
router.put('/cosmetics/:id', authenticate, isAdmin, async (req, res) => {
  const { id } = req.params;
  const { name, description, type, price, css_value, is_seasonal, rarity } = req.body;
  try {
    const result = await query(
      'UPDATE items SET name=$1, description=$2, type=$3, price=$4, css_value=$5, is_seasonal=$6, rarity=$7 WHERE id=$8 RETURNING *',
      [name, description, type, price, css_value, is_seasonal || false, rarity || 'common', id]
    );
    if (result.rowCount === 0) throw new RequestError(404, 'Cosmetic not found');
    res.json(result.rows[0]);
  } catch (error) {
    sendError(res, error, 'Error updating cosmetic');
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

// --- Boss Management ---

// Get all bosses
router.get('/bosses', authenticate, isAdmin, async (req, res) => {
  try {
    const result = await query('SELECT * FROM boss_fights ORDER BY start_date DESC');
    res.json(result.rows);
  } catch (error) {
    sendError(res, error, 'Error fetching bosses');
  }
});

// Create/Spawn Boss
router.post('/bosses', authenticate, isAdmin, async (req, res) => {
  const { name, description, total_hp, start_date, end_date, image_url, boss_gif, boss_damaged, order_index } = req.body;
  try {
    const result = await query(
      `INSERT INTO boss_fights (name, description, total_hp, current_hp, start_date, end_date, image_url, boss_gif, boss_damaged, order_index)
       VALUES ($1, $2, $3, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [name, description, total_hp, start_date || new Date(), end_date || new Date(Date.now() + 100 * 365 * 24 * 60 * 60 * 1000), image_url, boss_gif || null, boss_damaged || null, order_index || 0]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    sendError(res, error, 'Error creating boss');
  }
});

// Update Boss
router.put('/bosses/:id', authenticate, isAdmin, async (req, res) => {
  const { id } = req.params;
  const { name, description, total_hp, current_hp, start_date, end_date, image_url, boss_gif, boss_damaged, status, order_index } = req.body;
  try {
    // Get current boss data to fill missing fields
    const currentBossRes = await query('SELECT * FROM boss_fights WHERE id = $1', [id]);
    if (currentBossRes.rows.length === 0) return res.status(404).json({ message: 'Boss not found' });
    const b = currentBossRes.rows[0];

    const result = await query(
      `UPDATE boss_fights SET
        name=$1,
        description=$2,
        total_hp=$3,
        current_hp=$4,
        start_date=$5,
        end_date=$6,
        image_url=$7,
        status=$8,
        order_index=$9,
        boss_gif=$10,
        boss_damaged=$11
       WHERE id=$12 RETURNING *`,
      [
        name || b.name,
        description || b.description,
        total_hp ?? b.total_hp,
        current_hp ?? b.current_hp,
        start_date || b.start_date,
        end_date || b.end_date,
        image_url ?? b.image_url,
        status || b.status,
        order_index ?? b.order_index,
        boss_gif ?? b.boss_gif,
        boss_damaged ?? b.boss_damaged,
        id
      ]
    );
    res.json(result.rows[0]);
  } catch (error) {
    sendError(res, error, 'Error updating boss');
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

router.get('/analytics', authenticate, isAdmin, async (req, res) => {
  try {
    const [
      funnelRes,
      retentionRes,
      weeklyRes,
      prevWeeklyRes,
      dailySignupsRes,
      dailyActiveRes,
    ] = await Promise.all([

      // Funnel: signup → first rep → mission claimed → D1 return
      query(`
        SELECT
          (SELECT COUNT(*)::int FROM users) AS total_signups,
          (SELECT COUNT(DISTINCT user_id)::int FROM reps) AS users_with_reps,
          (SELECT COUNT(DISTINCT user_id)::int FROM user_missions WHERE is_claimed = true) AS users_mission_claimed,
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

      // This week
      query(`
        SELECT
          (SELECT COUNT(*)::int FROM users WHERE created_at >= DATE_TRUNC('week', NOW())) AS new_signups,
          (SELECT COUNT(DISTINCT user_id)::int FROM reps WHERE date >= DATE_TRUNC('week', NOW())) AS active_users,
          (SELECT COALESCE(SUM(count),0)::int FROM reps WHERE date >= DATE_TRUNC('week', NOW())) AS total_reps,
          (SELECT COUNT(*)::int FROM user_missions WHERE is_claimed = true AND last_updated >= DATE_TRUNC('week', NOW())) AS missions_claimed
      `),

      // Last week
      query(`
        SELECT
          (SELECT COUNT(*)::int FROM users WHERE created_at >= DATE_TRUNC('week', NOW()) - INTERVAL '7 days' AND created_at < DATE_TRUNC('week', NOW())) AS new_signups,
          (SELECT COUNT(DISTINCT user_id)::int FROM reps WHERE date >= DATE_TRUNC('week', NOW()) - INTERVAL '7 days' AND date < DATE_TRUNC('week', NOW())) AS active_users,
          (SELECT COALESCE(SUM(count),0)::int FROM reps WHERE date >= DATE_TRUNC('week', NOW()) - INTERVAL '7 days' AND date < DATE_TRUNC('week', NOW())) AS total_reps,
          (SELECT COUNT(*)::int FROM user_missions WHERE is_claimed = true AND last_updated >= DATE_TRUNC('week', NOW()) - INTERVAL '7 days' AND last_updated < DATE_TRUNC('week', NOW())) AS missions_claimed
      `),

      // Daily signups last 14 days
      query(`
        SELECT DATE(created_at AT TIME ZONE 'UTC') AS day, COUNT(*)::int AS count
        FROM users
        WHERE created_at >= NOW() - INTERVAL '14 days'
        GROUP BY day ORDER BY day
      `),

      // Daily active users last 14 days
      query(`
        SELECT date AS day, COUNT(DISTINCT user_id)::int AS count
        FROM reps
        WHERE date >= NOW() - INTERVAL '14 days'
        GROUP BY date ORDER BY date
      `),
    ]);

    const funnel = funnelRes.rows[0];
    const retention = retentionRes.rows[0];
    const week = weeklyRes.rows[0];
    const prevWeek = prevWeeklyRes.rows[0];

    const pct = (a, b) => b > 0 ? Math.round((a / b) * 100) : 0;
    const delta = (a, b) => b > 0 ? Math.round(((a - b) / b) * 100) : null;

    res.json({
      funnel: {
        signups: funnel.total_signups,
        activated: funnel.users_with_reps,
        activated_pct: pct(funnel.users_with_reps, funnel.total_signups),
        mission_claimed: funnel.users_mission_claimed,
        mission_pct: pct(funnel.users_mission_claimed, funnel.users_with_reps),
        d1_returned: funnel.d1_returned,
        d1_pct: pct(funnel.d1_returned, funnel.total_signups),
      },
      retention: {
        d1_rate: pct(retention.d1_retained, retention.d1_cohort),
        d1_cohort: retention.d1_cohort,
        d1_retained: retention.d1_retained,
        d7_rate: pct(retention.d7_retained, retention.d7_cohort),
        d7_cohort: retention.d7_cohort,
        d7_retained: retention.d7_retained,
      },
      weekly: {
        this_week: week,
        last_week: prevWeek,
        delta: {
          signups: delta(week.new_signups, prevWeek.new_signups),
          active_users: delta(week.active_users, prevWeek.active_users),
          total_reps: delta(week.total_reps, prevWeek.total_reps),
          missions_claimed: delta(week.missions_claimed, prevWeek.missions_claimed),
        },
      },
      charts: {
        daily_signups: dailySignupsRes.rows,
        daily_active: dailyActiveRes.rows,
      },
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
