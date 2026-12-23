import { query } from '../db.js';
import { broadcastPvP } from '../socketManager.js';

const CLEANUP_THROTTLE_MS = 2 * 60 * 1000; // run at most once every 2 minutes
/** Un reto que nadie contesta caduca: mientras sigue pendiente no pueden retarse otra vez. */
const PENDING_DAYS = 7;
let lastCleanupAt = 0;
let cleanupInFlight = false;

/**
 * Non-blocking, throttled trigger for hot read paths (e.g. GET /feed). Callers
 * must NOT await this — it kicks off cleanup in the background at most once per
 * throttle window, so requests never pay the cost while expired fights still
 * get finalized within ~2 minutes of activity. On a long-running server the
 * cron in index.js drives it independently of traffic. See issue #263.
 */
export function triggerFightCleanup() {
  const now = Date.now();
  if (cleanupInFlight || now - lastCleanupAt < CLEANUP_THROTTLE_MS) return;
  lastCleanupAt = now;
  cleanupInFlight = true;
  autoFinishExpiredFights()
    .catch((e) => console.error('triggerFightCleanup error:', e))
    .finally(() => { cleanupInFlight = false; });
}

/**
 * Cierra los duelos a los que se les ha acabado el tiempo (todos, o solo `fightId`) y los
 * devuelve. Gana quien conserva más vida; a igualdad, quien hizo más daño; si no, empate.
 *
 * Es una sola consulta que solo toca los que siguen activos: aunque el cron y los dos
 * jugadores lo pidan a la vez, cada duelo se cierra una vez y con su marcador definitivo.
 */
export async function settleExpiredFights(fightId = null) {
  const { rows } = await query(
    `WITH finished AS (
       UPDATE pvp_fights
       SET status = 'completed', ended_at = CURRENT_TIMESTAMP,
           winner_id = CASE WHEN hp1 > hp2 THEN challenger_id
                            WHEN hp2 > hp1 THEN challenged_id
                            WHEN damage1 > damage2 THEN challenger_id
                            WHEN damage2 > damage1 THEN challenged_id END
       WHERE status = 'active' AND ($1::int IS NULL OR id = $1)
         AND COALESCE(started_at, created_at) + make_interval(secs => COALESCE(time_limit, 60)) <= CURRENT_TIMESTAMP
       RETURNING id, winner_id
     ), logged AS (
       INSERT INTO pvp_events (fight_id, type, payload)
       SELECT id, 'finish', jsonb_build_object('winnerId', winner_id, 'reason', 'timeout') FROM finished
     )
     SELECT id, winner_id FROM finished`, [fightId]);
  for (const fight of rows) broadcastPvP(fight.id, 'finish', { winnerId: fight.winner_id });
  return rows;
}

/** Lo que hace el cron: cierra los duelos acabados y caduca los retos olvidados. */
export async function autoFinishExpiredFights() {
  const finished = await settleExpiredFights();
  if (finished.length > 0) console.log(`Duelos PvP cerrados por tiempo: ${finished.length}`);
  await query(
    `UPDATE pvp_fights SET status = 'cancelled', ended_at = CURRENT_TIMESTAMP
     WHERE status = 'pending' AND created_at < CURRENT_TIMESTAMP - make_interval(days => $1)`, [PENDING_DAYS]);
}
