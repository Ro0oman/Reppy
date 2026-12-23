// Abrir cofres: qué contador gasta cada uno y qué sale de dentro.
import { RequestError } from './input.js';
import { getPerkBonuses } from './perks.js';

// odds:       probabilidad acumulada de cada rareza, de mejor a peor. Lo que sobra es común.
// guaranteed: rareza del primer objeto, y las monedas que da si ya se tienen todos los de esa rareza.
// anyItem:    si ya se tienen todos los de la rareza que ha salido, da cualquier otro que falte.
// missCoins:  monedas cuando no queda objeto que dar.
export const CHESTS = {
  normal: {
    column: 'boss_chests', coins: 200, items: [1, 2], anyItem: true,
    odds: [['calistenico', 0.005], ['legendary', 0.03], ['especial', 0.12], ['rare', 0.35]],
  },
  epic: {
    column: 'epic_chests', coins: 800, items: [1, 2], missCoins: 400,
    guaranteed: { rarity: 'especial', coins: 1200 },
    odds: [['legendary', 0.10], ['especial', 0.30], ['rare', 0.60]],
  },
  legendary: {
    column: 'legendary_chests', coins: 1000, items: [1, 3], missCoins: 500,
    guaranteed: { rarity: 'legendary', coins: 2500 },
    odds: [['calistenico', 0.10], ['legendary', 0.25], ['especial', 0.50], ['rare', 0.75]],
  },
  level: { column: 'level_chests', coins: 200, items: [1, 1], missCoins: 800, rarities: ['common', 'rare'] },
};

// Lo que se compensa con el cofre normal cuando ya se tiene todo.
const DUPLICATE_COINS = { calistenico: 5000 };

// Textos de siempre, para quien siga con una versión anterior de la web abierta. La actual
// traduce `note`.
const MESSAGES = {
  base: 'Oro garantizado',
  guaranteed: 'Objeto garantizado',
  owned_all: 'Compensación: ya los tienes todos',
  replacement: 'De otra rareza',
};

const rollRarity = (odds, luck) => {
  const roll = Math.random();
  return odds.find(([, chance]) => roll < chance * luck)?.[0] || 'common';
};

/** Da un objeto al azar de esas rarezas (o de cualquiera, sin ellas) que la persona no tenga. */
async function grantRandomItem(client, userId, rarities = null) {
  const { rows: [item] } = await client.query(
    `SELECT * FROM items
     WHERE type != 'bundle' AND is_exclusive IS NOT TRUE AND ($2::text[] IS NULL OR rarity = ANY($2))
       AND NOT EXISTS (SELECT 1 FROM user_items WHERE user_id = $1 AND item_id = items.id)
     ORDER BY RANDOM() LIMIT 1`,
    [userId, rarities]);
  if (!item) return null;
  await client.query(
    'INSERT INTO user_items (user_id, item_id, is_new) VALUES ($1, $2, TRUE) ON CONFLICT (user_id, item_id) DO NOTHING',
    [userId, item.id]);
  return item;
}

/**
 * Gasta un cofre y reparte lo que sale, dentro de la transacción de quien llama.
 * @returns {Promise<{ rewards: object[], coins: number }>} `rewards`: una entrada por carta,
 *   `{ type: 'coins', amount, note, message }` o `{ type: 'item', data, note, message }`.
 */
export async function openChest(client, userId, kind) {
  const chest = CHESTS[kind];
  // Se gasta antes de mirar qué toca: quien pierde la carrera no encuentra cofre y no abre nada.
  const { rows: [owner] } = await client.query(
    `UPDATE users SET ${chest.column} = ${chest.column} - 1 WHERE id = $1 AND ${chest.column} > 0 RETURNING skill_perks`,
    [userId]);
  if (!owner) throw new RequestError(400, 'No te quedan cofres de este tipo');

  const { chestCoinPct, chestLuck, chestItemChance } = getPerkBonuses(owner.skill_perks);
  const rewards = [];
  const add = (reward) => rewards.push({ ...reward, message: MESSAGES[reward.note] });
  // Cada carta lleva ya el extra del perk: así lo que se enseña suma lo que se cobra.
  const addCoins = (amount, note) => add({ type: 'coins', amount: Math.round(amount * (1 + chestCoinPct)), note });

  addCoins(chest.coins, 'base');

  if (chest.guaranteed) {
    const item = await grantRandomItem(client, userId, [chest.guaranteed.rarity]);
    if (item) add({ type: 'item', data: item, note: 'guaranteed' });
    else addCoins(chest.guaranteed.coins, 'owned_all');
  }

  const [min, max] = chest.items;
  const count = min + Math.floor(Math.random() * (max - min + 1)) + (Math.random() < chestItemChance ? 1 : 0);
  for (let i = 0; i < count; i++) {
    const rarity = chest.rarities ? null : rollRarity(chest.odds, 1 + chestLuck);
    const item = await grantRandomItem(client, userId, chest.rarities || [rarity]);
    if (item) { add({ type: 'item', data: item }); continue; }

    const other = chest.anyItem && await grantRandomItem(client, userId);
    if (other) { add({ type: 'item', data: other, note: 'replacement' }); continue; }

    addCoins(chest.missCoins ?? await priceOfRandomItem(client, rarity), 'owned_all');
  }

  const coins = rewards.reduce((sum, reward) => sum + (reward.amount || 0), 0);
  await client.query('UPDATE users SET reppy_coins = reppy_coins + $1 WHERE id = $2', [coins, userId]);
  return { rewards, coins };
}

async function priceOfRandomItem(client, rarity) {
  const { rows: [item] } = await client.query(
    `SELECT price FROM items WHERE rarity = $1 AND type != 'bundle' AND is_exclusive IS NOT TRUE
     ORDER BY RANDOM() LIMIT 1`,
    [rarity]);
  return item?.price || DUPLICATE_COINS[rarity] || 500;
}
