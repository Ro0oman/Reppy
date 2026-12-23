import { query, withTransaction } from '../db.js';
import { broadcastDamage } from '../socketManager.js';
import { createNotification } from './notifications.js';
import { createBossKillEvent } from './bossKillEvent.js';
import { publicIdentity } from './presence.js';
import { syncBossHealth } from './boss.js';

/**
 * Checks for any defeated bosses the user participated in but hasn't claimed a chest for.
 * Grants the chests automatically to the user's account.
 * Returns the number of chests granted.
 */
export async function autoGrantPendingChests(userId) {
  try {
    // Se llama en cada GET /boss/active y casi nunca hay nada: se mira antes de abrir una
    // transacción y bloquear al usuario.
    const { rowCount: pending } = await query(
      `SELECT 1 FROM event_participants p JOIN boss_fights b ON b.id = p.boss_fight_id
       WHERE p.user_id = $1 AND p.damage_dealt > 0 AND p.chests_claimed = 0 AND b.status = 'defeated'
       LIMIT 1`,
      [userId]
    );
    if (pending === 0) return 0;

    const pendingCount = await withTransaction(async (client) => {
      // Primero el usuario, como al registrar una serie, para que no se bloqueen entre sí.
      await client.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);
      // ATOMIC GATE: claim the pending bosses FIRST with a guarded UPDATE that
      // returns exactly the rows this call won. Concurrent invocations (e.g. two
      // /active hits, or this racing grantAllPendingChestsBeforeReset) can never
      // both claim the same participation, so chests are granted exactly once.
      const claimed = await client.query(
        `UPDATE event_participants p
         SET chests_claimed = 1
         FROM boss_fights b
         WHERE p.boss_fight_id = b.id
           AND b.status = 'defeated'
           AND p.user_id = $1
           AND p.damage_dealt > 0
           AND p.chests_claimed = 0
         RETURNING b.is_legendary, b.is_epic`,
        [userId]
      );

      if (claimed.rowCount === 0) return 0;

      let normalCount = 0;
      let epicCount = 0;
      let legendaryCount = 0;
      for (const row of claimed.rows) {
        if (row.is_legendary) legendaryCount++;
        else if (row.is_epic) epicCount++;
        else normalCount++;
      }

      if (normalCount > 0) {
        await client.query('UPDATE users SET boss_chests = boss_chests + $1 WHERE id = $2', [normalCount, userId]);
      }
      if (epicCount > 0) {
        await client.query('UPDATE users SET epic_chests = epic_chests + $1 WHERE id = $2', [epicCount, userId]);
      }
      if (legendaryCount > 0) {
        await client.query('UPDATE users SET legendary_chests = legendary_chests + $1 WHERE id = $2', [legendaryCount, userId]);
      }

      return normalCount + epicCount + legendaryCount;
    });

    if (pendingCount > 0) {
      // Notify outside the transaction (best-effort).
      await createNotification(
        userId,
        'NEW_CHEST',
        null,
        `¡Has recibido ${pendingCount} cofre(s) de jefe!`,
        'BOSS_CHEST'
      );
    }

    return pendingCount;
  } catch (error) {
    console.error('Error auto-granting chests for user:', userId, error);
    return 0;
  }
}

/**
 * Called right before the boss loop resets (all bosses defeated).
 * Grants pending chests to EVERY user who participated in any defeated boss
 * but has not yet received their chest. Must run BEFORE resetting event_participants.
 */
export async function grantAllPendingChestsBeforeReset() {
  try {
    console.log('[BOSS_RESET] Granting pending chests to all participants before loop reset...');

    // Find all users with unclaimed chests on defeated bosses
    const usersRes = await query(`
      SELECT DISTINCT p.user_id
      FROM event_participants p
      JOIN boss_fights b ON b.id = p.boss_fight_id
      WHERE b.status = 'defeated'
        AND p.damage_dealt > 0
        AND p.chests_claimed = 0
    `);

    let totalGranted = 0;
    for (const { user_id } of usersRes.rows) {
      const granted = await autoGrantPendingChests(user_id);
      if (granted > 0) {
        console.log(`[BOSS_RESET] Granted ${granted} chest(s) to user ${user_id}`);
        totalGranted += granted;
      }
    }

    console.log(`[BOSS_RESET] Done. Total chests granted: ${totalGranted} to ${usersRes.rows.length} users.`);
    return totalGranted;
  } catch (error) {
    console.error('[BOSS_RESET] Error granting chests before reset:', error);
    return 0;
  }
}

/**
 * Paga el «Golpe de Gracia»: 1000-2500 monedas o un objeto que no tenga. Un único premio por
 * jefe y vuelta: la puerta es `boss_fights.last_hit_user_id`, que se vacía al empezar otra.
 * Sin ella cobraban todos los que remataban a la vez, y se podía repetir borrando la serie
 * (el jefe revive) y registrándola de nuevo.
 *
 * @returns {Promise<{type: string, amount?: number, data?: object, message: string}|null>}
 *   null si el premio de esta vuelta ya se pagó (o el jefe ya no está caído).
 */
export async function grantLastHitBonus(userId, bossId) {
  return withTransaction(async (client) => {
    // Primero el usuario y luego el jefe: el mismo orden que al registrar una serie.
    await client.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);
    const claim = await client.query(
      `UPDATE boss_fights SET last_hit_user_id = $1
       WHERE id = $2 AND last_hit_user_id IS NULL AND status = 'defeated'
       RETURNING id`,
      [userId, bossId]
    );
    if (claim.rowCount === 0) return null;

    const payCoins = (amount) => client.query(
      'UPDATE users SET reppy_coins = reppy_coins + $1 WHERE id = $2', [amount, userId]);

    if (Math.random() < 0.5) {
      const amount = Math.floor(Math.random() * 1501) + 1000; // de 1000 a 2500
      await payCoins(amount);
      return { type: 'coins', amount, message: `¡GOLPE DE GRACIA! Has recibido ${amount} Reppy Coins.` };
    }

    const { rows: [item] } = await client.query(
      `SELECT * FROM items
       WHERE rarity IN ('rare', 'especial')
         AND type != 'bundle' AND is_exclusive IS NOT TRUE
         AND NOT EXISTS (SELECT 1 FROM user_items WHERE user_id = $1 AND item_id = items.id)
       ORDER BY RANDOM() LIMIT 1`,
      [userId]
    );
    if (item) {
      await client.query(
        'INSERT INTO user_items (user_id, item_id, is_new) VALUES ($1, $2, TRUE) ON CONFLICT DO NOTHING',
        [userId, item.id]
      );
      return { type: 'item', data: item, message: `¡GOLPE DE GRACIA! Has obtenido un objeto raro: ${item.name}` };
    }

    const amount = 2000; // ya los tiene todos
    await payCoins(amount);
    return { type: 'coins', amount, message: `¡GOLPE DE GRACIA! (Colección completa) Has recibido ${amount} Reppy Coins.` };
  });
}

/**
 * Un jefe acaba de caer. Llámalo DESPUÉS del COMMIT de la serie que lo remató: paga el
 * último golpe, recalcula la vida de los siguientes y avisa a la comunidad. Si revive y
 * vuelve a caer en la misma vuelta, no se repite nada.
 *
 * @returns {Promise<object|null>} el premio, o null si ya se había pagado
 */
export async function settleBossKill(user, boss) {
  const reward = await grantLastHitBonus(user.id, boss.id);
  if (!reward) return null;

  createNotification(
    user.id,
    'BOSS_DEFEATED',
    null,
    `¡Has asestado el golpe de gracia a ${boss.name}! Recompensa otorgada.`,
    'BOSS_REWARD'
  );
  // Un perfil privado remata igual que los demás, pero su nombre no se publica.
  const killer = publicIdentity(user, null, boss.id);
  broadcastDamage({ type: 'LAST_HIT', userId: killer.id, userName: killer.name, bossName: boss.name, reward });
  createBossKillEvent(boss, user);
  syncBossHealth().catch(e => console.error('Boss sync error:', e));
  return reward;
}
