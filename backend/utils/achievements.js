// Cálculo y desbloqueo de logros. El progreso se deriva de datos existentes (sin contadores
// que puedan desincronizarse); solo el desbloqueo se persiste, y es permanente: borrar reps
// después no quita un logro ya ganado.
import { ACHIEVEMENTS, TIER_TITLE_CSS } from '../data/achievements.js';
import { prestigeSql } from './prestige.js';

/** Métricas actuales del usuario. `client` puede ser un pool/cliente con .query. */
export async function loadMetrics(client, userId) {
  const r = await client.query(
    `SELECT COALESCE(u.total_reps, 0)::bigint AS total_reps,
            COALESCE(u.current_level, 1)::int AS level,
            ${prestigeSql('u')},
            (SELECT COALESCE(SUM(kills), 0)::bigint FROM user_bestiary WHERE user_id = u.id) AS kills,
            (SELECT COUNT(*)::int FROM user_bestiary WHERE user_id = u.id AND kills > 0) AS species,
            (SELECT COUNT(DISTINCT date)::int FROM reps WHERE user_id = u.id AND count > 0) AS training_days,
            (SELECT COUNT(*)::int FROM friendships
               WHERE status = 'accepted' AND (user_id_1 = u.id OR user_id_2 = u.id)) AS friends
     FROM users u WHERE u.id = $1`, [userId]);
  const row = r.rows[0];
  if (!row) return null;
  // Mejor racha: la secuencia más larga de días consecutivos con repeticiones.
  const s = await client.query(
    `SELECT COALESCE(MAX(run), 0)::int AS best FROM (
       SELECT COUNT(*) AS run FROM (
         SELECT d, d - (ROW_NUMBER() OVER (ORDER BY d))::int AS grp
         FROM (SELECT DISTINCT date AS d FROM reps WHERE user_id = $1 AND count > 0) x
       ) g GROUP BY grp
     ) runs`, [userId]);
  return {
    total_reps: Number(row.total_reps), level: row.level, prestige: row.prestige_level,
    kills: Number(row.kills), species: row.species, training_days: row.training_days,
    friends: row.friends, best_streak: s.rows[0].best,
  };
}

/**
 * Evalúa todos los logros, guarda los recién cumplidos y otorga sus títulos.
 * @returns {{achievements: object[], newly_unlocked: string[]}}
 */
export async function evaluateAchievements(client, userId) {
  const m = await loadMetrics(client, userId);
  if (!m) return { achievements: [], newly_unlocked: [] };

  const done = await client.query('SELECT achievement_key, unlocked_at FROM user_achievements WHERE user_id = $1', [userId]);
  const unlockedAt = new Map(done.rows.map((r) => [r.achievement_key, r.unlocked_at]));

  const newly = [];
  for (const a of ACHIEVEMENTS) {
    if (unlockedAt.has(a.key) || (m[a.metric] || 0) < a.target) continue;
    const ins = await client.query(
      `INSERT INTO user_achievements (user_id, achievement_key) VALUES ($1, $2)
       ON CONFLICT DO NOTHING RETURNING unlocked_at`, [userId, a.key]);
    if (ins.rowCount === 0) continue;               // otra petición ya lo desbloqueó
    unlockedAt.set(a.key, ins.rows[0].unlocked_at);
    newly.push(a.key);
    if (a.title) {
      await client.query(
        `INSERT INTO user_items (user_id, item_id, is_new)
         SELECT $1, id, TRUE FROM items WHERE name = $2 AND is_exclusive = TRUE
         ON CONFLICT (user_id, item_id) DO NOTHING`, [userId, a.title.name]);
    }
  }

  const achievements = ACHIEVEMENTS.map((a) => ({
    key: a.key, metric: a.metric, target: a.target, tier: a.tier,
    progress: Math.min(m[a.metric] || 0, a.target),
    unlocked_at: unlockedAt.get(a.key) || null,
    title: a.title ? { name: a.title.name, css_value: TIER_TITLE_CSS[a.tier] } : null,
  }));
  return { achievements, newly_unlocked: newly };
}
