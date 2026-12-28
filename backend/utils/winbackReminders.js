import { query } from '../db.js';
import { sendPushNotification } from './pushNotifications.js';

/**
 * Winback pushes for lapsed users, at day 3 / 7 / 14 of inactivity.
 *
 * Today a user who misses a single day gets nothing ever again (D30 ≈ 3-8%).
 * This nudges them back with THEIR real data: the streak they had when they
 * stopped (computed via gaps-and-islands over their rep dates), falling back to
 * lifetime reps.
 *
 * Fires once a day (cron). A user hits each milestone exactly once because the
 * cron runs daily and the query targets `days_inactive IN (3,7,14)` — the day
 * the count equals 3, then 7, then 14. Users who never logged a rep are
 * excluded (no history to hook onto — winback is for people who engaged once).
 */
const WINBACK_STAGES = [3, 7, 14];

// Length of the consecutive-day island that ends on the user's most recent rep
// date = the streak they had when they stopped training.
async function streakBeforeBreak(userId) {
  const res = await query(
    `WITH d AS (SELECT DISTINCT date FROM reps WHERE user_id = $1),
          grp AS (
            SELECT date,
                   date - (ROW_NUMBER() OVER (ORDER BY date))::int * INTERVAL '1 day' AS island
            FROM d
          )
     SELECT COUNT(*)::int AS streak
     FROM grp
     WHERE island = (SELECT island FROM grp ORDER BY date DESC LIMIT 1)`,
    [userId]
  );
  return res.rows[0]?.streak || 0;
}

export async function runWinbackReminders() {
  try {
    const result = await query(
      `SELECT ps.user_id, u.name, u.total_reps,
              (CURRENT_DATE - MAX(r.date))::int AS days_inactive
       FROM push_subscriptions ps
       JOIN users u ON ps.user_id = u.id
       JOIN reps r ON r.user_id = u.id
       WHERE COALESCE(u.push_disabled, false) = false
       GROUP BY ps.user_id, u.name, u.total_reps
       HAVING (CURRENT_DATE - MAX(r.date))::int = ANY($1)`,
      [WINBACK_STAGES]
    );

    console.log(`[WINBACK] Elegibles: ${result.rows.length} usuarios (D3/D7/D14).`);
    let sentCount = 0;

    for (const row of result.rows) {
      await sendPushNotification(row.user_id, {
        type: 'WINBACK',
        vars: {
          name: row.name,
          days: row.days_inactive,
          streak: await streakBeforeBreak(row.user_id),
          reps: row.total_reps || 0,
        },
        url: '/dashboard?log=1',
        tag: 'WINBACK',
      });
      sentCount += 1;
    }

    console.log(`[WINBACK] Enviadas ${sentCount} notificaciones.`);
    return sentCount;
  } catch (error) {
    console.error('[WINBACK] Error:', error);
    throw error;
  }
}
