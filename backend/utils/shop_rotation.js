// Ofertas del día: cada usuario tiene su lote de 6 huecos (5 objetos rebajados y un regalo),
// que dura 24 horas.
import { query, withTransaction } from '../db.js';
import { COSMETIC_TYPES } from './items.js';
import { TICKET_NAME } from './rouletteTicket.js';

const SLOTS = 6;
const DISCOUNT = 0.8;

// Probabilidad relativa de cada rareza (10 si no está en la lista).
const RARITY_WEIGHTS = { common: 20, rare: 30, especial: 30, legendary: 15, calistenico: 5, cosmico: 2 };
const weightOf = (item) => RARITY_WEIGHTS[item.rarity] || 10;

const discounted = (price) => Math.floor((price || 0) * DISCOUNT);
const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

/** Saca un objeto de `pool` al azar según su rareza, para que no se repita en el lote. */
function drawItem(pool) {
  let roll = Math.random() * pool.reduce((sum, item) => sum + weightOf(item), 0);
  const index = pool.findIndex((item) => (roll -= weightOf(item)) < 0);
  const [item] = pool.splice(index === -1 ? pool.length - 1 : index, 1);
  return {
    item_id: item.id,
    discounted_price: discounted(item.price),
    discounted_gems: discounted(item.price_gems),
    is_seasonal_deal: item.is_seasonal === true,
  };
}

const drawReward = () => (Math.random() < 0.2
  ? { reward_type: 'gems', reward_amount: randomInt(5, 9) }
  : { reward_type: 'coins', reward_amount: randomInt(50, 200) });

/**
 * Cambia el lote de ofertas de un usuario. Dentro de la transacción de quien llama y con la
 * fila del usuario bloqueada: sin ese candado, dos pestañas creaban dos lotes (y dos regalos).
 */
export async function rotateDailyShop(client, userId) {
  // El ticket de ruleta no entra: su precio sube con cada compra y no puede llevar descuento.
  const { rows: pool } = await client.query(
    `SELECT id, price, price_gems, rarity, is_seasonal FROM items
     WHERE type != 'bundle' AND NOT (type = ANY($2)) AND is_exclusive IS NOT TRUE AND name <> $1`,
    [TICKET_NAME, COSMETIC_TYPES]
  );
  const deals = [];
  while (deals.length < SLOTS - 1 && pool.length > 0) deals.push(drawItem(pool));
  deals.splice(randomInt(0, deals.length), 0, drawReward());

  await client.query('DELETE FROM daily_shop_items WHERE user_id IS NOT DISTINCT FROM $1', [userId]);
  await client.query(
    `INSERT INTO daily_shop_items (user_id, item_id, discounted_price, discounted_gems, is_seasonal_deal, reward_type, reward_amount)
     SELECT $1, deal.* FROM jsonb_to_recordset($2::jsonb) AS deal(
       item_id int, discounted_price int, discounted_gems int, is_seasonal_deal boolean, reward_type text, reward_amount int)`,
    [userId, JSON.stringify(deals)]
  );
}

const readDeals = async (q, userId) => (await q(
  `SELECT d.*, i.name, i.description, i.rarity, i.type, i.image_url, i.svg_key, i.stats,
          i.price AS item_price, i.price_gems AS item_price_gems,
          CASE WHEN d.item_id IS NOT NULL
            THEN EXISTS(SELECT 1 FROM user_items WHERE user_id = $1 AND item_id = i.id)
            ELSE d.is_claimed END AS owned,
          d.rotated_at + INTERVAL '24 hours' AS expires_at,
          d.rotated_at + INTERVAL '24 hours' < NOW() AS expired
   FROM daily_shop_items d
   LEFT JOIN items i ON d.item_id = i.id
   WHERE d.user_id = $1
   ORDER BY d.id`,
  [userId]
)).rows;

const isCurrent = (deals) => deals.length > 0 && !deals[0].expired;

/** Ofertas vigentes de un usuario. Prepara un lote nuevo si no tenía o si ha caducado. */
export async function getDailyDeals(userId) {
  const deals = await readDeals(query, userId);
  if (isCurrent(deals)) return deals;

  return withTransaction(async (client) => {
    const q = client.query.bind(client);
    await q('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);
    const latest = await readDeals(q, userId); // otra pestaña ha podido adelantarse
    if (isCurrent(latest)) return latest;
    await rotateDailyShop(client, userId);
    return readDeals(q, userId);
  });
}

/**
 * Lo que cuesta una oferta. Si se creó cuando el objeto aún no tenía precio (0/0), se rebaja
 * el precio actual: así nunca sale gratis por error.
 * @param {{discounted_price: ?number, discounted_gems: ?number}} deal
 * @param {{price: ?number, price_gems: ?number}} item
 */
export function dealPrice(deal, item) {
  const coins = deal.discounted_price || 0;
  const gems = deal.discounted_gems || 0;
  return coins || gems ? { coins, gems } : { coins: discounted(item.price), gems: discounted(item.price_gems) };
}
