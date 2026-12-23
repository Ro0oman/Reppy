import express from 'express';
import { query, withTransaction } from './db.js';
import { authenticate, optionalAuthenticate } from './middleware.js';
import { syncBossHealth } from './utils/boss.js';
import { getRandomPhrase } from './utils/bossPhrases.js';
import { autoGrantPendingChests, grantAllPendingChestsBeforeReset } from './utils/bossRewards.js';
import { CHESTS, openChest } from './utils/chests.js';
import { getLocalDateString } from './utils/date.js';
import { parseId, RequestError, sendError } from './utils/input.js';
import { publicIdentity } from './utils/presence.js';
import { economyLimiter } from './utils/rateLimiters.js';

// Arbitrary constant key for the advisory lock that serializes the boss-loop reset.
const BOSS_RESET_LOCK = 919191;

const router = express.Router();

// Get active or upcoming boss
router.get('/active', optionalAuthenticate, async (req, res) => {
  try {
    // Current boss is the one with the lowest order_index that is not defeated
    let bossRes = await query(
      `SELECT * FROM boss_fights 
       WHERE status != 'defeated' 
       ORDER BY order_index ASC LIMIT 1`
    );

    // AUTO-RESET LOOP: If all bosses are defeated, reset them all to active
    if (bossRes.rows.length === 0) {
      // CRITICAL: grant chests to every participant BEFORE wiping event_participants.
      // If we reset first, autoGrantPendingChests finds no 'defeated' bosses → 0 chests.
      // (autoGrantPendingChests is now idempotent, so a concurrent /active call
      // running this too cannot double-grant.)
      await grantAllPendingChestsBeforeReset();

      await withTransaction(async (client) => {
        // Serialize the reset across all concurrent /active callers so the loop
        // is reset exactly once. The advisory lock is released at COMMIT.
        await client.query('SELECT pg_advisory_xact_lock($1)', [BOSS_RESET_LOCK]);

        // Re-check under the lock: another request may have already reset.
        const stillNone = await client.query(`SELECT 1 FROM boss_fights WHERE status != 'defeated' LIMIT 1`);
        if (stillNone.rowCount === 0) {
          await client.query(`
            UPDATE boss_fights
            SET status = 'active', current_hp = total_hp, last_hit_user_id = NULL, loop_started_at = NOW()`);
          // El daño de esta vuelta pasa a `past_damage`: de él sale la XP de Fe, y al
          // ponerlo a cero sin más todo el mundo perdía niveles.
          await client.query(`
            UPDATE event_participants
            SET past_damage = past_damage + COALESCE(damage_dealt, 0), damage_dealt = 0, chests_claimed = 0`);
        }
      });
      await syncBossHealth(); // la nueva vuelta empieza con la vida que toca a la comunidad de hoy

      // Re-fetch the first boss
      bossRes = await query(
        `SELECT * FROM boss_fights
         WHERE status != 'defeated'
         ORDER BY order_index ASC LIMIT 1`
      );
    }

    if (bossRes.rows.length === 0) {
      return res.json(null);
    }
    
    const boss = bossRes.rows[0];

    // Get Next Boss preview
    const nextBossRes = await query(
      `SELECT name, image_url FROM boss_fights 
       WHERE order_index > $1 AND status != 'defeated'
       ORDER BY order_index ASC LIMIT 1`,
      [boss.order_index]
    );
    const next_boss = nextBossRes.rows[0] || null;

    // User-specific data (only if logged in)
    let personal_damage = 0;
    let daily_damage = 0;
    let chests_claimed = 0;
    let boss_chests = 0;
    let epic_chests = 0;
    let legendary_chests = 0;
    let personal_rank = null;
    let total_participants = 0;

    if (req.user) {
      // Get user's personal participation and chest status
      const participantRes = await query(
        `SELECT p.damage_dealt, p.chests_claimed, u.daily_boss_damage, u.last_boss_damage_date 
         FROM event_participants p 
         JOIN users u ON u.id = p.user_id
         WHERE p.boss_fight_id = $1 AND p.user_id = $2`,
        [boss.id, req.user.id]
      );

      let participant = participantRes.rows[0];
      
      // If no record in event_participants yet, still need to check daily_boss_damage from users table
      if (!participant) {
        const userRes = await query('SELECT daily_boss_damage, last_boss_damage_date FROM users WHERE id = $1', [req.user.id]);
        const user = userRes.rows[0];
        participant = { 
          damage_dealt: 0, 
          chests_claimed: 0, 
          daily_boss_damage: user.daily_boss_damage, 
          last_boss_damage_date: user.last_boss_damage_date 
        };
      }

      const isToday = getLocalDateString(participant.last_boss_damage_date) === getLocalDateString();
      daily_damage = isToday ? participant.daily_boss_damage : 0;
      personal_damage = participant.damage_dealt;
      chests_claimed = participant.chests_claimed;

      // AUTO-GRANT CHESTS FOR PREVIOUS DEFEATED BOSSES
      await autoGrantPendingChests(req.user.id);

      // Refresh user chest count
      const finalUserRes = await query('SELECT boss_chests, epic_chests, legendary_chests FROM users WHERE id = $1', [req.user.id]);
      boss_chests = finalUserRes.rows[0]?.boss_chests || 0;
      epic_chests = finalUserRes.rows[0]?.epic_chests || 0;
      legendary_chests = finalUserRes.rows[0]?.legendary_chests || 0;

      // RANK: position among damage-dealers for this boss (1 = top). Only
      // meaningful once the user has dealt damage; otherwise stays null ("—").
      const totalRes = await query(
        `SELECT COUNT(*)::int AS total FROM event_participants
         WHERE boss_fight_id = $1 AND damage_dealt > 0`,
        [boss.id]
      );
      total_participants = totalRes.rows[0]?.total || 0;
      if (personal_damage > 0) {
        const rankRes = await query(
          `SELECT COUNT(*)::int + 1 AS rank FROM event_participants
           WHERE boss_fight_id = $1 AND damage_dealt > $2`,
          [boss.id, personal_damage]
        );
        personal_rank = rankRes.rows[0]?.rank || null;
      }
    }

    // Get Top Damage Dealer for this boss
    const topParticipantRes = await query(
      `SELECT u.id, u.name, u.avatar_url, u.is_private, p.damage_dealt
       FROM event_participants p
       JOIN users u ON p.user_id = u.id
       WHERE p.boss_fight_id = $1 AND p.damage_dealt > 0
       ORDER BY p.damage_dealt DESC
       LIMIT 1`,
      [boss.id]
    );
    const top = topParticipantRes.rows[0];
    const top_damage_dealer = top ? { ...publicIdentity(top, req.user?.id), damage_dealt: top.damage_dealt } : null;

    res.json({
      boss: { 
        ...boss, 
        starts_in: null,
        active_phrase: getRandomPhrase(boss.name)
      },
      next_boss: req.user ? next_boss : null,
      personal_damage,
      daily_damage,
      chests_claimed,
      boss_chests,
      epic_chests,
      legendary_chests,
      personal_rank,
      total_participants,
      top_damage_dealer: req.user ? top_damage_dealer : null
    });
  } catch (error) {
    console.error('Error fetching boss:', error);
    res.status(500).json({ message: 'Error fetching boss data' });
  }
});

// Reclamar el cofre de un jefe derrotado. GET /active ya los entrega solo; esto queda para
// quien lo pida a mano.
router.post('/claim-chest/:bossId', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    const bossId = parseId(req.params.bossId);
    const boss = bossId && (await query('SELECT * FROM boss_fights WHERE id = $1', [bossId])).rows[0];
    if (!boss) throw new RequestError(404, 'Ese jefe no existe');
    if (boss.current_hp > 0 && boss.status !== 'defeated') throw new RequestError(400, 'El boss aún no ha sido derrotado');

    const kind = boss.is_legendary ? 'legendary' : (boss.is_epic ? 'epic' : 'normal');
    await withTransaction(async (client) => {
      // ATOMIC CLAIM GATE: flip chests_claimed 0->1 only if the user participated
      // (damage_dealt > 0) and hasn't claimed yet. Concurrent claims for the same
      // boss serialize on this row; the loser matches 0 rows and gets no chest.
      const { rowCount } = await client.query(
        `UPDATE event_participants SET chests_claimed = 1
         WHERE boss_fight_id = $1 AND user_id = $2 AND damage_dealt > 0 AND chests_claimed < 1`,
        [bossId, userId]
      );
      if (rowCount === 0) {
        const { rows: [part] } = await client.query(
          'SELECT damage_dealt FROM event_participants WHERE boss_fight_id = $1 AND user_id = $2', [bossId, userId]);
        if (!(part?.damage_dealt > 0)) {
          throw new RequestError(403, 'Debes participar al menos con 1 repetición para reclamar el cofre');
        }
        throw new RequestError(400, 'Ya has reclamado el cofre de este boss');
      }
      const { column } = CHESTS[kind];
      await client.query(`UPDATE users SET ${column} = ${column} + 1 WHERE id = $1`, [userId]);
    });

    res.json({
      message: { legendary: '¡Cofre LEGENDARIO reclamado!', epic: '¡Cofre ÉPICO reclamado!', normal: '¡Cofre reclamado!' }[kind],
      new_chests_claimed: 1,
      chest_type: kind,
    });
  } catch (error) {
    sendError(res, error, 'Error al reclamar el cofre');
  }
});

// Abrir un cofre. Lo que hay dentro de cada uno está en utils/chests.js.
const openRoute = (kind) => async (req, res) => {
  try {
    const { rewards, coins } = await withTransaction(client => openChest(client, req.user.id, kind));
    // El de batalla se abre con una ruleta de objetos: estos son los que se ven pasar.
    const reel = kind !== 'level' ? [] : (await query(
      `SELECT name, type, rarity, svg_key, css_value FROM items
       WHERE rarity IN ('common', 'rare') AND type != 'bundle' AND is_exclusive IS NOT TRUE
       ORDER BY RANDOM() LIMIT 40`)).rows;
    const item = rewards.find(r => r.type === 'item')?.data || null;
    res.json({
      success: true,
      reward: { chest: kind, item, coins, message: item ? item.description : '', rewards },
      rewards,
      totalCoins: coins,
      reel_items: reel,
    });
  } catch (error) {
    sendError(res, error, 'Error al abrir el cofre');
  }
};
router.post('/open-chest', authenticate, economyLimiter, openRoute('normal'));
router.post('/open-epic-chest', authenticate, economyLimiter, openRoute('epic'));
router.post('/open-legendary-chest', authenticate, economyLimiter, openRoute('legendary'));
router.post('/open-level-chest', authenticate, economyLimiter, openRoute('level'));

// Get history of contributors for a specific boss
router.get('/history/:bossId', authenticate, async (req, res) => {
  const bossId = parseId(req.params.bossId);
  if (!bossId) return res.status(400).json({ message: 'Boss no válido' });
  try {
    const [bossRes, participantsRes] = await Promise.all([
      query('SELECT * FROM boss_fights WHERE id = $1', [bossId]),
      query(
        `SELECT p.id AS participation_id, p.damage_dealt,
                u.id, u.name, u.avatar_url, u.is_private, u.equipped_title_id, u.equipped_border_id, u.equipped_avatar_id
         FROM event_participants p
         JOIN users u ON p.user_id = u.id
         WHERE p.boss_fight_id = $1
         ORDER BY p.damage_dealt DESC`,
        [bossId]
      ),
    ]);

    const boss = bossRes.rows[0] || null;
    let lastHit = null;
    const contributors = participantsRes.rows.map(({ participation_id, is_private, ...user }) => {
      const contributor = { ...user, ...publicIdentity({ ...user, is_private }, req.user.id, participation_id) };
      if (boss && user.id === boss.last_hit_user_id) lastHit = contributor;
      return contributor;
    });

    res.json({
      boss: boss && { ...boss, last_hit_user_id: lastHit?.id ?? null, last_hit_user_name: lastHit?.name ?? null },
      contributors
    });
  } catch (error) {
    console.error('Error fetching boss history:', error);
    res.status(500).json({ message: 'Error fetching boss history' });
  }
});

export default router;
