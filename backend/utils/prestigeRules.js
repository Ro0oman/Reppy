// Reglas del prestigio destructivo. Todo lo numérico vive aquí para que el modal, el
// endpoint y los tests lean los mismos valores.
//
// Prestigiar = empezar de cero la parte NO cosmética: monedas, gemas, equipo,
// consumibles, cofres sin abrir y efectos de pociones. Se conservan el nivel, las mejoras
// del árbol de habilidades, los cosméticos y el historial. A cambio: título exclusivo,
// bono permanente de monedas, un cofre legendario y una reliquia (una pieza de equipo).

export const GEAR_TYPES = ['head', 'weapon', 'armor', 'boots'];
export const CONSUMABLE_TYPES = ['consumable', 'bundle'];
export const GEAR_SLOT_COLUMN = {
  head: 'equipped_head_id', weapon: 'equipped_weapon_id', armor: 'equipped_armor_id', boots: 'equipped_boots_id',
};

export const COIN_BONUS_PER_PRESTIGE = 0.10;   // +10 % de monedas por reps, por vuelta
export const GEMS_PER_PRESTIGE = 50;            // gemas de arranque × número de vuelta
export const LEVEL_BASE = 20;                   // nivel que desbloquea la 1.ª vuelta…
export const LEVEL_STEP = 10;                   // …y cuánto sube con cada una (20, 30, 40…)

/** Nivel que hace falta para prestigiar estando en la vuelta `lap` (0 = aún sin prestigiar). */
export function requiredLevel(lap) {
  return LEVEL_BASE + LEVEL_STEP * Math.max(0, Number(lap) || 0);
}

/**
 * Se puede prestigiar completando la campaña O alcanzando el nivel requerido.
 * @returns {{eligible:boolean, by_campaign:boolean, by_level:boolean, required_level:number}}
 */
export function prestigeEligibility({ lap, level, campaignCompleted }) {
  const required = requiredLevel(lap);
  const byLevel = (Number(level) || 0) >= required;
  const byCampaign = !!campaignCompleted;
  return { eligible: byLevel || byCampaign, by_campaign: byCampaign, by_level: byLevel, required_level: required };
}

/** Multiplicador de monedas por reps que da el prestigio (1 + 10 % × vueltas). */
export function prestigeCoinMultiplier(lap) {
  return 1 + COIN_BONUS_PER_PRESTIGE * Math.max(0, Number(lap) || 0);
}

/**
 * Borra todo lo no cosmético del usuario dentro de la transacción `client` y devuelve
 * lo que se perdió (para la copia de seguridad y el mensaje final).
 * `relicItemId`: pieza de equipo que se conserva (debe ser suya y de tipo equipo).
 */
export async function wipeProgress(client, userId, relicItemId = null) {
  const u = await client.query(
    `SELECT reppy_coins, reppy_gems, COALESCE(level_chests,0) AS level_chests, COALESCE(boss_chests,0) AS boss_chests,
            COALESCE(epic_chests,0) AS epic_chests, COALESCE(legendary_chests,0) AS legendary_chests
     FROM users WHERE id = $1 FOR UPDATE`, [userId]);
  if (!u.rows[0]) throw new Error('Usuario no encontrado');
  const before = u.rows[0];

  const owned = await client.query(
    `SELECT ui.item_id, ui.quantity, ui.is_equipped, i.type, i.name
     FROM user_items ui JOIN items i ON i.id = ui.item_id
     WHERE ui.user_id = $1 AND i.type = ANY($2)`, [userId, [...GEAR_TYPES, ...CONSUMABLE_TYPES]]);

  let relic = null;
  if (relicItemId != null) {
    relic = owned.rows.find((r) => r.item_id === Number(relicItemId) && GEAR_TYPES.includes(r.type)) || null;
    if (!relic) { const e = new Error('La reliquia debe ser una pieza de equipo que posees'); e.status = 400; throw e; }
  }

  const lost = owned.rows.filter((r) => !relic || r.item_id !== relic.item_id);
  const backup = {
    coins: before.reppy_coins, gems: before.reppy_gems,
    chests: { level: before.level_chests, boss: before.boss_chests, epic: before.epic_chests, legendary: before.legendary_chests },
    items: owned.rows.map((r) => ({ item_id: r.item_id, name: r.name, type: r.type, quantity: r.quantity })),
    relic_item_id: relic ? relic.item_id : null,
  };

  await client.query(
    `DELETE FROM user_items WHERE user_id = $1 AND item_id = ANY($2)`,
    [userId, lost.map((r) => r.item_id)]);
  if (relic) await client.query(`UPDATE user_items SET quantity = 1 WHERE user_id = $1 AND item_id = $2`, [userId, relic.item_id]);

  const slotSets = Object.values(GEAR_SLOT_COLUMN).map((col) => `${col} = NULL`).join(', ');
  await client.query(
    `UPDATE users SET reppy_coins = 0, reppy_gems = 0,
       level_chests = 0, boss_chests = 0, epic_chests = 0, legendary_chests = 0,
       damage_multiplier = 1.0, damage_multiplier_expiry = NULL, stat_buffs = '{}'::jsonb,
       ${slotSets}
     WHERE id = $1`, [userId]);
  if (relic) {
    await client.query(`UPDATE users SET ${GEAR_SLOT_COLUMN[relic.type]} = $2 WHERE id = $1`, [userId, relic.item_id]);
    await client.query(`UPDATE user_items SET is_equipped = TRUE WHERE user_id = $1 AND item_id = $2`, [userId, relic.item_id]);
  }
  await client.query(
    `UPDATE user_items SET is_equipped = FALSE WHERE user_id = $1 AND item_id <> COALESCE($2, -1)
       AND item_id IN (SELECT id FROM items WHERE type = ANY($3))`, [userId, relic ? relic.item_id : null, GEAR_TYPES]);

  return { backup, lost_items: lost.length, relic: relic ? { item_id: relic.item_id, name: relic.name } : null };
}
