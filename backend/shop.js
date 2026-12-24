import express from 'express';
import { query, withTransaction } from './db.js';
import { authenticate } from './middleware.js';
import { CHESTS as CHEST_CONTENTS } from './utils/chests.js';
import { getLocalDateString } from './utils/date.js';
import { parseId, parseInteger, RequestError, sendError } from './utils/input.js';
import { COSMETIC_TYPES, GEAR_TYPES, withDamageChange } from './utils/items.js';
import { updateMissions } from './utils/missions.js';
import { getPerkBonuses } from './utils/perks.js';
import { economyLimiter } from './utils/rateLimiters.js';
import { countTicketPurchase, getTicketPrice, TICKET_NAME, ticketPrice, TICKETS_TODAY } from './utils/rouletteTicket.js';
import { dealPrice, getDailyDeals, rotateDailyShop } from './utils/shop_rotation.js';
import { recalculateUserStats } from './utils/stats.js';
import { getUserWithGear } from './utils/user.js';

const router = express.Router();

// Cofres a la venta. `column` es el contador de `users` que suben.
const CHESTS = [
  { id: 'normal', column: 'boss_chests', name: 'Cofre de Batalla', rarity: 'common', price: 1000, currency: 'coins', type: 'chest', description: '200 monedas y 1 o 2 objetos al azar.' },
  { id: 'epic', column: 'epic_chests', name: 'Cofre Épico', rarity: 'especial', price_gems: 25, currency: 'gems', type: 'chest', description: '800 monedas, un objeto épico seguro y 1 o 2 más.' },
  { id: 'legendary', column: 'legendary_chests', name: 'Cofre Legendario', rarity: 'legendary', price_gems: 60, currency: 'gems', type: 'chest', description: '1000 monedas, un objeto legendario seguro y de 1 a 3 más.' },
];

// Columna de `users` donde se equipa cada tipo de objeto.
const SLOTS = {
  head: 'equipped_head_id',
  weapon: 'equipped_weapon_id',
  armor: 'equipped_armor_id',
  boots: 'equipped_boots_id',
  title: 'equipped_title_id',
  border: 'equipped_border_id',
  avatar: 'equipped_avatar_id',
  background: 'equipped_background_id',
  post_background: 'equipped_post_background_id',
};

const REFRESHES_TODAY = `CASE WHEN last_refresh_at::date = CURRENT_DATE THEN COALESCE(daily_refreshes, 0) ELSE 0 END`;

const parseItemId = (raw) => {
  const id = parseId(raw);
  if (!id) throw new RequestError(400, 'Objeto inválido');
  return id;
};

/** Ids de los objetos que trae un lote (se guardan como «3, 7, 12»). */
const bundleIds = (item) => (item.bundle_items || '').split(',').map(id => parseId(id)).filter(Boolean);

/**
 * Bloquea la fila del usuario, para que sus compras vayan de una en una. Va SIEMPRE antes que
 * cualquier otra escritura: con el mismo orden en todas partes no hay bloqueos cruzados.
 */
async function lockUser(client, userId) {
  const { rows: [user] } = await client.query(
    `SELECT reppy_coins, reppy_gems, skill_perks, ${TICKETS_TODAY} AS tickets_today, ${REFRESHES_TODAY} AS refreshes_today
     FROM users WHERE id = $1 FOR NO KEY UPDATE`,
    [userId]
  );
  if (!user) throw new RequestError(404, 'Usuario no encontrado');
  return user;
}

/** Cobra a un usuario ya bloqueado con `lockUser` y devuelve lo que le queda. */
async function charge(client, userId, user, { coins = 0, gems = 0, concept }) {
  if (user.reppy_coins < coins) throw new RequestError(400, 'No tienes suficientes monedas');
  if (user.reppy_gems < gems) throw new RequestError(400, 'No tienes suficientes gemas');

  const { rows: [balance] } = await client.query(
    `UPDATE users SET reppy_coins = reppy_coins - $1, reppy_gems = reppy_gems - $2 WHERE id = $3
     RETURNING reppy_coins, reppy_gems`,
    [coins, gems, userId]
  );
  if (gems > 0) {
    await client.query(
      `INSERT INTO gem_transactions (user_id, amount, source, description) VALUES ($1, $2, 'SHOP', $3)`,
      [userId, -gems, concept]
    );
  }
  return balance;
}

// Get available items
router.get('/cosmetics', authenticate, async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT i.*, ui.item_id IS NOT NULL AS owned, COALESCE(ui.is_new, FALSE) AS is_new, ui.quantity
       FROM items i
       LEFT JOIN user_items ui ON ui.item_id = i.id AND ui.user_id = $1
       WHERE NOT (i.type = ANY($2)) AND i.is_exclusive IS NOT TRUE
       ORDER BY i.type ASC, i.id ASC`,
      [req.user.id, GEAR_TYPES]
    );

    res.json(await Promise.all(rows.map(async (item, index) => ({
      ...item,
      price_gems: item.name === TICKET_NAME ? await getTicketPrice(req.user.id, item.price_gems) : item.price_gems,
      quantity: item.owned ? item.quantity || 1 : 0,
      for_sale: isForSale(item),
      roadmap_position: index + 1,
      unlock_at: item.created_at,
      is_unlocked: true,
      seconds_until_unlock: 0,
    }))));
  } catch (error) {
    sendError(res, error, 'Error al cargar los objetos');
  }
});

// Get single item details
router.get('/item/:id', authenticate, async (req, res) => {
  try {
    const { rows: [item] } = await query('SELECT * FROM items WHERE id = $1', [parseItemId(req.params.id)]);
    if (!item) throw new RequestError(404, 'Objeto no encontrado');
    res.json(item);
  } catch (error) {
    sendError(res, error, 'Error al cargar el objeto');
  }
});

// Get concrete bundle contents (resolved items) to power pack preview modal
router.get('/bundle/:id/contents', authenticate, async (req, res) => {
  try {
    const { rows: [bundle] } = await query(
      `SELECT bundle_items FROM items WHERE id = $1 AND type = 'bundle'`, [parseItemId(req.params.id)]);
    if (!bundle) throw new RequestError(404, 'Lote no encontrado');

    const { rows: items } = await query(
      `SELECT id, name, type, rarity, svg_key, css_value, description, stats, price, price_gems
       FROM items WHERE id = ANY($1::int[]) ORDER BY array_position($1::int[], id)`,
      [bundleIds(bundle)]
    );
    res.json({ items });
  } catch (error) {
    sendError(res, error, 'Error al cargar el lote');
  }
});

// Get daily shop items
router.get('/daily', authenticate, async (req, res) => {
  try {
    const deals = await withDamageChange(await getUserWithGear(req.user.id), await getDailyDeals(req.user.id));
    const { rows: [{ refreshes }] } = await query(`SELECT ${REFRESHES_TODAY} AS refreshes FROM users WHERE id = $1`, [req.user.id]);

    res.json({
      deals: deals.map((deal) => {
        const { coins, gems } = dealPrice(deal, { price: deal.item_price, price_gems: deal.item_price_gems });
        return { ...deal, stats: deal.stats || {}, discounted_price: coins, discounted_gems: gems };
      }),
      // Lo que trae cada uno sale de donde se reparte, para que no anuncie otra cosa.
      chests: CHESTS.map(({ column, ...chest }) => ({
        ...chest, contents: { coins: CHEST_CONTENTS[chest.id].coins, items: CHEST_CONTENTS[chest.id].items },
      })),
      next_rotation: deals[0]?.expires_at ?? null,
      daily_refreshes: refreshes,
      refresh_cost_gems: refreshes + 1,
    });
  } catch (error) {
    sendError(res, error, 'Error al cargar las ofertas del día');
  }
});

// Refresh daily shop: cada refresco del día cuesta una gema más que el anterior.
router.post('/daily/refresh', authenticate, economyLimiter, async (req, res) => {
  try {
    const userId = req.user.id;
    // Cobrar y cambiar las ofertas van juntos: si algo falla, no se pierden las gemas.
    const balance = await withTransaction(async (client) => {
      const user = await lockUser(client, userId);
      const cost = user.refreshes_today + 1;
      const balance = await charge(client, userId, user, { gems: cost, concept: 'Refresco de la tienda' });
      await client.query('UPDATE users SET daily_refreshes = $1, last_refresh_at = CURRENT_TIMESTAMP WHERE id = $2', [cost, userId]);
      await rotateDailyShop(client, userId);
      return balance;
    });
    res.json({ message: 'Tienda actualizada', remaining_gems: balance.reppy_gems });
  } catch (error) {
    sendError(res, error, 'Error al actualizar la tienda');
  }
});

// Claim free reward
router.post('/daily/claim/:id', authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    const dealId = parseId(req.params.id);
    if (!dealId) throw new RequestError(400, 'Oferta inválida');

    const reward = await withTransaction(async (client) => {
      await lockUser(client, userId);
      const { rows: [deal] } = await client.query(
        'SELECT is_claimed, reward_type, reward_amount FROM daily_shop_items WHERE id = $1 AND user_id = $2', [dealId, userId]);
      if (!deal) throw new RequestError(404, 'Oferta no encontrada');
      if (!deal.reward_type) throw new RequestError(400, 'Esa oferta no es un regalo');
      if (deal.is_claimed) throw new RequestError(400, 'Ya has recogido este regalo');
      await client.query('UPDATE daily_shop_items SET is_claimed = TRUE WHERE id = $1', [dealId]);

      const { reward_type: type, reward_amount: amount } = deal;
      const isGems = type === 'gems';
      const { rows: [balance] } = await client.query(
        `UPDATE users SET reppy_coins = reppy_coins + $1, reppy_gems = reppy_gems + $2 WHERE id = $3
         RETURNING reppy_coins, reppy_gems`,
        [isGems ? 0 : amount, isGems ? amount : 0, userId]
      );
      if (isGems) {
        await client.query(
          `INSERT INTO gem_transactions (user_id, amount, source, description) VALUES ($1, $2, 'SHOP_FREE', 'Daily Free Reward')`,
          [userId, amount]
        );
      }
      return { type, amount, ...balance };
    });
    res.json({ message: 'Regalo recogido', ...reward });
  } catch (error) {
    sendError(res, error, 'Error al recoger el regalo');
  }
});

// Quita la marca de «nuevo» a un objeto (en la ruta) o a los que se acaban de enseñar (`items`).
router.post('/mark-seen{/:id}', authenticate, async (req, res) => {
  try {
    const ids = req.params.id ? [req.params.id] : req.body?.items;
    if (!Array.isArray(ids) || ids.length > 1000) throw new RequestError(400, 'Faltan los objetos');
    await query('UPDATE user_items SET is_new = FALSE WHERE user_id = $1 AND item_id = ANY($2) AND is_new', [req.user.id, ids.map(parseItemId)]);
    res.json({ message: 'Marked as seen' });
  } catch (error) {
    sendError(res, error, 'Error al marcar el objeto como visto');
  }
});

// Los exclusivos (títulos de prestigio) y lo que no tiene precio no se venden nunca. Los
// cosméticos de temporada solo salen en los cofres.
const isForSale = (item) => !item.is_exclusive && ((item.price || 0) > 0 || (item.price_gems || 0) > 0)
  && !(item.is_seasonal && COSMETIC_TYPES.includes(item.type));

/** Lo que paga este usuario por un objeto ahora mismo, o un 400 si no puede comprarlo. */
async function quote(client, userId, user, item) {
  if (!isForSale(item)) throw new RequestError(400, 'Este objeto no está a la venta');
  if (item.type !== 'consumable') {
    const { rowCount } = await client.query('SELECT 1 FROM user_items WHERE user_id = $1 AND item_id = $2', [userId, item.id]);
    if (rowCount > 0) throw new RequestError(400, 'Ya tienes este objeto');
  }

  const { rows: [deal] } = await client.query('SELECT * FROM daily_shop_items WHERE item_id = $1 AND user_id = $2 LIMIT 1', [item.id, userId]);
  // El equipo de combate y lo de temporada solo se consiguen en las ofertas del día.
  if (!deal && (GEAR_TYPES.includes(item.type) || item.is_seasonal)) throw new RequestError(400, 'Este objeto solo se vende en las ofertas del día');

  const { coins, gems } = deal ? dealPrice(deal, item) : { coins: item.price || 0, gems: item.price_gems || 0 };
  if (item.name === TICKET_NAME) return { coins, gems: ticketPrice(user.tickets_today, item.price_gems), refund: 0 };
  if (item.type !== 'bundle') return { coins, gems, refund: 0 };

  // Un lote descuenta el precio en monedas de lo que ya tienes.
  const { rows: [{ owned }] } = await client.query(
    `SELECT COALESCE(SUM(i.price), 0)::int AS owned
     FROM items i JOIN user_items ui ON ui.item_id = i.id AND ui.user_id = $1
     WHERE i.id = ANY($2::int[]) AND i.type <> 'consumable'`,
    [userId, bundleIds(item)]
  );
  const refund = Math.min(coins, owned);
  return { coins: coins - refund, gems, refund };
}

// Buy item
router.post('/buy/:id', authenticate, economyLimiter, async (req, res) => {
  const userId = req.user.id;
  try {
    const itemId = parseItemId(req.params.id);

    // Lo que ya tienes, el precio y el saldo se miran con la fila bloqueada: fuera del candado,
    // varias compras a la vez pagaban todas el precio del primer ticket o cobraban dos veces.
    const { item, price, balance } = await withTransaction(async (client) => {
      const user = await lockUser(client, userId);
      const { rows: [item] } = await client.query('SELECT * FROM items WHERE id = $1', [itemId]);
      if (!item) throw new RequestError(404, 'Objeto no encontrado');

      const price = await quote(client, userId, user, item);
      const balance = await charge(client, userId, user, { ...price, concept: `Purchased ${item.name}` });

      // Un lote entrega sus objetos y además queda en el inventario como comprado.
      await client.query(
        `INSERT INTO user_items (user_id, item_id, quantity)
         SELECT $1, i.id, COUNT(*) FROM unnest($2::int[]) AS wanted(id) JOIN items i ON i.id = wanted.id GROUP BY i.id
         ON CONFLICT (user_id, item_id) DO UPDATE SET quantity = user_items.quantity + EXCLUDED.quantity, is_new = TRUE`,
        [userId, [itemId, ...(item.type === 'bundle' ? bundleIds(item) : [])]]
      );
      if (item.name === TICKET_NAME) await countTicketPurchase(client, userId);
      return { item, price, balance };
    });

    const isTopTier = item.rarity === 'legendary' || item.rarity === 'calistenico';
    await updateMissions(userId, { buy_any: 1, spend_coins: price.coins, ...(isTopTier ? { buy_legendary: 1 } : {}) });
    const { rows: [{ count }] } = await query('SELECT COUNT(*)::int AS count FROM user_items WHERE user_id = $1', [userId]);
    await updateMissions(userId, { own_items: count }, { incremental: false });
    await recalculateUserStats(userId, { maxAgeMs: 10_000 });

    res.json({
      message: 'Purchase successful',
      remaining_coins: balance.reppy_coins,
      remaining_gems: balance.reppy_gems,
      refunded: price.refund,
    });
  } catch (error) {
    sendError(res, error, 'Error al procesar la compra');
  }
});

// Equip item (`/equip/0?type=head` deja vacío ese hueco)
router.post('/equip/:id', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    const itemId = parseInteger(req.params.id);
    const type = req.query.type;
    if (itemId === null) throw new RequestError(400, 'Objeto inválido');
    if (typeof type !== 'string' || !Object.hasOwn(SLOTS, type)) throw new RequestError(400, 'Ese hueco de equipo no existe');

    if (itemId === 0) {
      await query(`UPDATE users SET ${SLOTS[type]} = NULL WHERE id = $1`, [userId]);
      return res.json({ message: 'Un-equipped successfully' });
    }

    const { rows: [item] } = await query(
      'SELECT i.type FROM user_items ui JOIN items i ON i.id = ui.item_id WHERE ui.user_id = $1 AND ui.item_id = $2', [userId, itemId]);
    if (!item) throw new RequestError(403, 'No tienes este objeto');
    if (item.type !== type) throw new RequestError(400, 'Ese objeto no va en ese hueco');

    await query(`UPDATE users SET ${SLOTS[type]} = $1 WHERE id = $2`, [itemId, userId]);
    res.json({ message: 'Equipped successfully' });
  } catch (error) {
    sendError(res, error, 'Error al equipar el objeto');
  }
});

const STAT_LABELS = { str: 'FUE', dex: 'DES', end: 'RES', vig: 'VIG', int: 'INT', fth: 'FE' };

/** Aplica los efectos de un consumible y devuelve cómo se describen («FUE +5», «Daño x1.5»). */
async function applyBuffs(client, userId, stats, durationSeconds) {
  const effects = [];

  // Bonus temporales por stat: los lee augmentUserWithLevels de `users.stat_buffs`.
  const expiry = new Date(Date.now() + durationSeconds * 1000).toISOString();
  const statBuffs = {};
  for (const [stat, label] of Object.entries(STAT_LABELS)) {
    // Vale tanto la clave normal (`dex`) como la antigua (`dex_bonus`).
    const value = (Number(stats[stat]) || 0) + (Number(stats[`${stat}_bonus`]) || 0);
    if (value <= 0) continue;
    statBuffs[stat] = { value, expiry };
    effects.push(`${label} +${value}`);
  }
  if (effects.length > 0) {
    // Se mezcla: un efecto en marcha sobre otra stat sigue vivo.
    await client.query(
      `UPDATE users SET stat_buffs = COALESCE(stat_buffs, '{}'::jsonb) || $2::jsonb WHERE id = $1`,
      [userId, JSON.stringify(statBuffs)]
    );
  }

  let multiplier = Number(stats.multiplier) || Number(stats.damage_multiplier) || 0;
  // Un consumible mal configurado también tiene que hacer algo.
  if (multiplier <= 1 && effects.length === 0) multiplier = 1.5;
  if (multiplier > 1) {
    await client.query(
      `UPDATE users SET damage_multiplier = $2, damage_multiplier_expiry = NOW() + INTERVAL '1 second' * $3 WHERE id = $1`,
      [userId, multiplier, durationSeconds]
    );
    effects.push(`Daño x${multiplier}`);
  }
  return effects;
}

/** Cuenta en la publicación de hoy que se ha activado un consumible. */
async function announceBuff(client, userId, itemName, effects, durationSeconds) {
  const today = getLocalDateString();
  const duration = durationSeconds >= 3600 ? `${Math.floor(durationSeconds / 3600)}h` : `${Math.floor(durationSeconds / 60)}m`;
  const tag = '🚀 [BUFFS]:';
  const { rows: [summary] } = await client.query('SELECT id, description FROM daily_summaries WHERE user_id = $1 AND date = $2', [userId, today]);

  if (!summary) {
    await client.query(
      `INSERT INTO daily_summaries (user_id, date, title, description) VALUES ($1, $2, 'Preparación para el Combate', $3)`,
      [userId, today, `¡He activado un ${itemName}! (${effects} durante ${duration})`]
    );
    return;
  }
  const text = summary.description || '';
  await client.query('UPDATE daily_summaries SET description = $1 WHERE id = $2', [
    text.includes(tag) ? text.replace(tag, () => `${tag} ${itemName} (${effects}), `) : `${text}\n\n${tag} ${itemName} (${effects})`,
    summary.id,
  ]);
}

// Activate consumable
router.post('/activate/:id', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    const itemId = parseItemId(req.params.id);
    const { rows: [item] } = await query('SELECT * FROM items WHERE id = $1', [itemId]);
    if (!item) throw new RequestError(404, 'Objeto no encontrado');
    if (item.type !== 'consumable') throw new RequestError(400, 'Este objeto no es un consumible');
    if (item.name === TICKET_NAME) throw new RequestError(400, 'Los tickets se gastan girando la ruleta');
    const stats = item.stats || {};

    const activation = await withTransaction(async (client) => {
      const user = await lockUser(client, userId);
      const { rows: [stack] } = await client.query(
        `UPDATE user_items SET quantity = quantity - 1 WHERE user_id = $1 AND item_id = $2 AND quantity > 0 RETURNING quantity`,
        [userId, itemId]
      );
      if (!stack) throw new RequestError(403, 'No tienes este objeto en tu inventario');
      if (stack.quantity === 0) await client.query('DELETE FROM user_items WHERE user_id = $1 AND item_id = $2', [userId, itemId]);

      // La mejora «potion_master» alarga los efectos.
      const { potionDur } = getPerkBonuses(user.skill_perks);
      const durationSeconds = Math.round((Number(stats.duration) || 3600) * (1 + potionDur));
      const effects = await applyBuffs(client, userId, stats, durationSeconds);

      // Contarlo en el feed es un extra: el SAVEPOINT evita que un fallo aquí deshaga el resto.
      await client.query('SAVEPOINT social_feed');
      try {
        await announceBuff(client, userId, item.name, effects.join(', '), durationSeconds);
      } catch (socialErr) {
        await client.query('ROLLBACK TO SAVEPOINT social_feed');
        console.error('Error updating social feed for consumable:', socialErr);
      }
      return { bonus: effects.join(' · '), expiry: new Date(Date.now() + durationSeconds * 1000) };
    });

    await updateMissions(userId, { use_consumable: 1 });
    res.json({ message: `${item.name} activado con éxito`, ...activation });
  } catch (error) {
    sendError(res, error, 'Error al activar el consumible');
  }
});

// Buy chest (coins or gems depending on chest type)
router.post('/buy-chest/:type', authenticate, economyLimiter, async (req, res) => {
  const userId = req.user.id;
  try {
    const chest = CHESTS.find(({ id }) => id === req.params.type);
    if (!chest) throw new RequestError(400, 'Ese cofre no existe');

    const balance = await withTransaction(async (client) => {
      const user = await lockUser(client, userId);
      const balance = await charge(client, userId, user, {
        coins: chest.price, gems: chest.price_gems, concept: `Purchased ${chest.id} chest`,
      });
      await client.query(`UPDATE users SET ${chest.column} = COALESCE(${chest.column}, 0) + 1 WHERE id = $1`, [userId]);
      return balance;
    });
    res.json({
      message: 'Chest purchased successfully',
      remaining_coins: balance.reppy_coins,
      remaining_gems: balance.reppy_gems,
    });
  } catch (error) {
    sendError(res, error, 'Error al comprar el cofre');
  }
});

export default router;
