import { query, withTransaction } from '../db.js';

const resolveChallenge = async (id, winnerId, rewardCoins, rewardGems = 0) => {
  await withTransaction(async (client) => {
    // GATE: only the call that actually flips active->finished pays out. The
    // reward used to be granted unconditionally, so two concurrent resolves of
    // the same challenge (reps hook + expiry sweep) both paid the winner. Now
    // the loser's UPDATE matches 0 rows and grants nothing.
    const flip = await client.query(`
      UPDATE async_challenges
      SET status = 'finished', winner_id = $1, resolved_at = NOW()
      WHERE id = $2 AND status = 'active'
      RETURNING id
    `, [winnerId, id]);

    if (flip.rowCount === 0) return; // already resolved by a concurrent caller

    if (winnerId) {
      await client.query(`
        UPDATE users SET reppy_coins = reppy_coins + $1, reppy_gems = reppy_gems + $2 WHERE id = $3
      `, [rewardCoins, rewardGems, winnerId]);
      if (rewardGems > 0) {
        await client.query(`
          INSERT INTO gem_transactions (user_id, amount, source, description)
          VALUES ($1, $2, 'challenge', 'Reto 24h ganado')
        `, [winnerId, rewardGems]);
      }
    }
  });
};

/** Quién gana un reto en el que al menos uno ha llegado a la meta. */
const goalWinner = (challenge) => {
  const { challenger_id, challenged_id, challenger_score, challenged_score, goal_value } = challenge;
  const challengerDone = challenger_score >= goal_value;
  const challengedDone = challenged_score >= goal_value;
  if (challengerDone && challengedDone) return challenger_score > challenged_score ? challenger_id : challenged_id;
  return challengerDone ? challenger_id : challenged_id;
};

/** Suma lo recién entrenado a los retos en curso del usuario y resuelve los que llegan a la meta. */
export const updateChallengeScores = async (userId, { reps = 0, damage = 0 }) => {
  if (reps <= 0 && damage <= 0) return;
  try {
    // Un solo UPDATE: suma sobre el valor actual y solo si el reto sigue vivo.
    const { rows } = await query(`
      UPDATE async_challenges
      SET challenger_score = LEAST(2147483647, challenger_score::bigint + CASE WHEN challenger_id = $1 THEN points.value ELSE 0 END),
          challenged_score = LEAST(2147483647, challenged_score::bigint + CASE WHEN challenger_id = $1 THEN 0 ELSE points.value END)
      FROM (VALUES ('reps', $2::bigint), ('damage', $3::bigint)) AS points(goal, value)
      WHERE points.goal = async_challenges.goal_type AND points.value > 0
        AND status = 'active' AND expires_at > NOW()
        AND (challenger_id = $1 OR challenged_id = $1)
      RETURNING id, challenger_id, challenged_id, challenger_score, challenged_score, goal_value, reward_coins, reward_gems
    `, [userId, Math.round(reps), Math.round(damage)]);

    for (const c of rows) {
      if (Math.max(c.challenger_score, c.challenged_score) < c.goal_value) continue;
      await resolveChallenge(c.id, goalWinner(c), c.reward_coins, c.reward_gems || 0).catch(console.error);
    }
  } catch (err) {
    console.error('[CHALLENGES] Error updating scores:', err);
  }
};

/** Un reto que nadie contesta caduca: mientras sigue pendiente no pueden retarse otra vez. */
const PENDING_DAYS = 7;

export const resolveExpiredChallenges = async () => {
  try {
    await query(
      `UPDATE async_challenges SET status = 'cancelled', resolved_at = NOW()
       WHERE status = 'pending' AND created_at < NOW() - make_interval(days => $1)`, [PENDING_DAYS]);

    // Resolve time-expired challenges
    const expired = await query(`
      SELECT id, challenger_id, challenged_id, challenger_score, challenged_score, reward_coins, reward_gems
      FROM async_challenges
      WHERE status = 'active' AND expires_at <= NOW()
    `);

    for (const c of expired.rows) {
      const winnerId =
        c.challenger_score > c.challenged_score ? c.challenger_id :
        c.challenged_score > c.challenger_score ? c.challenged_id :
        null;
      await resolveChallenge(c.id, winnerId, c.reward_coins, c.reward_gems || 0).catch(console.error);
    }

    // Also resolve any active challenges where someone already hit the goal
    // (catches cases where the reps hook didn't fire, e.g. historical data)
    const goalReached = await query(`
      SELECT id, challenger_id, challenged_id, challenger_score, challenged_score, reward_coins, reward_gems, goal_value
      FROM async_challenges
      WHERE status = 'active'
        AND (challenger_score >= goal_value OR challenged_score >= goal_value)
    `);

    for (const c of goalReached.rows) {
      await resolveChallenge(c.id, goalWinner(c), c.reward_coins, c.reward_gems || 0).catch(console.error);
    }
  } catch (err) {
    console.error('[CHALLENGES] Error resolving:', err);
  }
};
