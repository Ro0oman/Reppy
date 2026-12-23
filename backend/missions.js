import express from 'express';
import { query, withTransaction } from './db.js';
import { authenticate } from './middleware.js';
import { parseId } from './utils/input.js';
import { updateMissionProgress } from './utils/missions.js';

const router = express.Router();

// Get all active missions and user progress
router.get('/', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    // 1. Get user's last refill info
    const userRes = await query('SELECT last_daily_missions_refill FROM users WHERE id = $1', [userId]);
    const lastRefill = userRes.rows[0]?.last_daily_missions_refill ? new Date(userRes.rows[0].last_daily_missions_refill) : new Date(0);
    
    const now = new Date();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const nextReset = new Date();
    nextReset.setHours(24, 0, 0, 0); // Midnight tonight

    // 2. Get currently active missions
    let activeMissionsRes = await query(`
      SELECT m.*, 
             um.current_value,
             um.is_completed,
             um.is_claimed
      FROM user_missions um
      JOIN missions m ON um.mission_id = m.id
      WHERE um.user_id = $1 AND um.is_active = true
      ORDER BY m.is_daily DESC, m.id ASC
    `, [userId]);

    let activeMissions = activeMissionsRes.rows;
    let dailyActive = activeMissions.filter(m => m.is_daily);
    let specialActive = activeMissions.filter(m => !m.is_daily);

    let missionsWereAdded = false;

    // 3. Refill Daily IF needed AND it's a new day
    if (lastRefill < today) {
      await withTransaction(async (client) => {
        // Bloquea al usuario y vuelve a comprobar: dos GET simultáneos no deben rellenar dos veces.
        const lock = await client.query('SELECT last_daily_missions_refill FROM users WHERE id = $1 FOR UPDATE', [userId]);
        const locked = lock.rows[0]?.last_daily_missions_refill;
        if (locked && new Date(locked) >= today) {
          // Otra petición ya rellenó: solo hay que releer la lista que ella dejó.
          missionsWereAdded = true;
          return;
        }

        // Rotate out uncompleted daily missions so they don't get stuck
        await client.query(`
          UPDATE user_missions um
          SET is_active = false, last_updated = CURRENT_TIMESTAMP
          FROM missions m
          WHERE um.mission_id = m.id
            AND um.user_id = $1
            AND um.is_active = true
            AND m.is_daily = true
            AND um.is_completed = false
        `, [userId]);

        // Only keep completed-but-unclaimed dailies as still active
        dailyActive = dailyActive.filter(m => m.is_completed && !m.is_claimed);

        if (dailyActive.length < 2) {
          const needed = 2 - dailyActive.length;
          const newDailies = await client.query(`
            SELECT id FROM missions
            WHERE is_daily = true
            AND id NOT IN (
              SELECT mission_id FROM user_missions
              WHERE user_id = $1 AND is_active = true
            )
            ORDER BY RANDOM()
            LIMIT $2
          `, [userId, needed]);

          for (const m of newDailies.rows) {
            await client.query(`
              INSERT INTO user_missions (user_id, mission_id, is_active, is_completed, is_claimed, current_value)
              VALUES ($1, $2, true, false, false, 0)
              ON CONFLICT (user_id, mission_id) DO UPDATE
                SET is_active = true, is_completed = false, is_claimed = false,
                    current_value = 0, last_updated = CURRENT_TIMESTAMP
            `, [userId, m.id]);
          }
          missionsWereAdded = true;
        }

        // 4. Refill Special if needed (Special doesn't necessarily need the daily restriction, but we can do it here too if preferred)
        // For now, let's keep special missions refilling normally or also once a day?
        // The user only complained about daily. Let's keep special as is or also limit it.
        if (specialActive.length < 1) {
          const newSpecial = await client.query(`
            SELECT id FROM missions
            WHERE is_daily = false
            AND id NOT IN (
              SELECT mission_id FROM user_missions
              WHERE user_id = $1 AND (is_active = true OR is_claimed = true)
            )
            ORDER BY RANDOM()
            LIMIT 1
          `, [userId]);

          if (newSpecial.rows.length > 0) {
            const m = newSpecial.rows[0];
            await client.query(`
              INSERT INTO user_missions (user_id, mission_id, is_active, is_completed, is_claimed, current_value)
              VALUES ($1, $2, true, false, false, 0)
              ON CONFLICT (user_id, mission_id) DO NOTHING
            `, [userId, m.id]);
            missionsWereAdded = true;
          }
        }

        // Update the refill timestamp to today to prevent multiple refills today
        await client.query('UPDATE users SET last_daily_missions_refill = CURRENT_TIMESTAMP WHERE id = $1', [userId]);
      
      });

      // If we added missions, re-fetch the list
      if (missionsWereAdded) {
        const finalMissions = await query(`
          SELECT m.*, 
                 COALESCE(um.current_value, 0) as current_value,
                 COALESCE(um.is_completed, false) as is_completed,
                 COALESCE(um.is_claimed, false) as is_claimed
          FROM user_missions um
          JOIN missions m ON um.mission_id = m.id
          WHERE um.user_id = $1 AND um.is_active = true
          ORDER BY m.is_daily DESC, m.id ASC
        `, [userId]);
        activeMissions = finalMissions.rows;
      }
    }

    res.json({
      missions: activeMissions,
      next_reset: nextReset.toISOString()
    });
  } catch (error) {
    console.error('Error fetching/refilling missions:', error);
    res.status(500).json({ message: 'Error fetching missions' });
  }
});

// Claim a completed mission
router.post('/claim/:missionId', authenticate, async (req, res) => {
  const userId = req.user.id;
  const missionId = parseId(req.params.missionId);
  if (!missionId) return res.status(404).json({ message: 'Mission not found or not started' });

  try {
    const result = await withTransaction(async (client) => {
      // ATOMIC CLAIM GATE.
      // This single guarded UPDATE is the only thing that authorizes a payout.
      // Postgres takes a row lock on the matched user_missions row, so two
      // concurrent claims (double-click, spammed request) serialize: the first
      // flips is_claimed false->true and matches 1 row; the second re-evaluates
      // the WHERE against the now-committed row, matches 0 rows, and pays nothing.
      // There is no read-then-write window to exploit — the check IS the write.
      const claimRes = await client.query(`
        UPDATE user_missions
        SET is_claimed = true, is_active = false, last_updated = CURRENT_TIMESTAMP
        WHERE user_id = $1 AND mission_id = $2
          AND is_completed = true
          AND is_claimed = false
        RETURNING mission_id
      `, [userId, missionId]);

      if (claimRes.rowCount === 0) {
        // We did not win the claim. Figure out why for a useful message —
        // this is purely informational and grants nothing.
        const stateRes = await client.query(`
          SELECT is_completed, is_claimed
          FROM user_missions
          WHERE user_id = $1 AND mission_id = $2
        `, [userId, missionId]);

        if (stateRes.rowCount === 0) {
          return { status: 404, body: { message: 'Mission not found or not started' } };
        }
        if (!stateRes.rows[0].is_completed) {
          return { status: 400, body: { message: 'Mission not completed yet' } };
        }
        return { status: 400, body: { message: 'Reward already claimed' } };
      }

      // We own the claim. Read reward amounts from the source-of-truth table
      // (never trust a value the client could have influenced).
      const missionRes = await client.query(
        'SELECT title_key, reward_coins, reward_gems FROM missions WHERE id = $1',
        [missionId]
      );
      const mission = missionRes.rows[0];

      // Pay out — same transaction, so the claim flag and the reward commit or
      // roll back together. A crash here cannot leave a claimed-but-unpaid row.
      await client.query(`
        UPDATE users
        SET reppy_coins = reppy_coins + $1,
            reppy_gems = reppy_gems + $2
        WHERE id = $3
      `, [mission.reward_coins, mission.reward_gems, userId]);

      if (mission.reward_gems > 0) {
        await client.query(`
          INSERT INTO gem_transactions (user_id, amount, source, description)
          VALUES ($1, $2, 'mission', $3)
        `, [userId, mission.reward_gems, `Mission completed: ${mission.title_key}`]);
      }

      // Meta-mission progress (Complete X missions today). Count claimed-today
      // inside the same transaction so it reflects this claim.
      const completedTodayRes = await client.query(`
        SELECT COUNT(*) as count FROM user_missions
        WHERE user_id = $1 AND is_claimed = true AND last_updated >= CURRENT_DATE
      `, [userId]);
      const completedCount = parseInt(completedTodayRes.rows[0].count);

      return {
        status: 200,
        completedCount,
        body: {
          message: 'Reward claimed successfully',
          reward_coins: mission.reward_coins,
          reward_gems: mission.reward_gems
        }
      };
    });

    // Meta-missions touch *other* mission rows; run after commit so a failure
    // there can never roll back (or double-pay) the claim we just settled.
    if (result.status === 200) {
      await updateMissionProgress(userId, 'complete_3_missions', result.completedCount, false);
      await updateMissionProgress(userId, 'complete_5_missions', result.completedCount, false);
    }

    return res.status(result.status).json(result.body);
  } catch (error) {
    console.error('Error claiming mission:', error);
    res.status(500).json({ message: 'Error claiming reward' });
  }
});

export default router;
