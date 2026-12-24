/**
 * NPC quest engine — offers, acceptance, claiming, and (crucially) the objective
 * resolvers that turn generic progress events into quest progress.
 *
 * Integration: this module registers a subscriber on the progress bus
 * (utils/progressEvents.js) at load time, so any `emitProgress` from rep logging
 * advances matching accepted quests WITHOUT the rep-logging code knowing
 * anything about quests. It is pulled into the app graph via
 * campaign.js → index.js.
 *
 * Objective shapes (JSONB on npc_quests.objective):
 *   { type:'kill', family?, zone?, tier?, count }
 *   { type:'reps', exercise?, count }
 *   { type:'damage', amount }
 *   { type:'clear_node', node }
 *   { type:'stat_check', stat, min_level }   ← evaluated at accept time
 *
 * Cada parada del mapa se pelea una sola vez por vuelta. Por eso `kill` sin plazo cuenta
 * también lo derrotado antes de aceptar la misión: si no, las que piden enemigos de camino
 * al personaje no se podrían completar nunca. Los pactos con plazo empiezan de cero.
 */
import { query, withTransaction } from '../db.js';
import { onProgress } from './progressEvents.js';
import { createNotification } from './notifications.js';

// Which progress-bus event drives each progress-based objective type.
const EVENT_BY_OBJECTIVE = {
  kill: 'campaign_kill',
  reps: 'reps',
  damage: 'damage',
  clear_node: 'campaign_clear_node',
};

export function objectiveTarget(obj) {
  return Math.max(1, Number(obj?.count ?? obj?.amount ?? 1));
}

const countsWholeRun = (quest) => quest.objective?.type === 'kill' && !quest.time_limit_hours;

/** Por cada misión de matar: enemigos que valen ya derrotados en la vuelta y los que quedan. */
async function countEnemies(db, runId) {
  const { rows } = await db.query(
    `SELECT q.id, COALESCE(SUM(p.kills), 0)::int AS killed,
            SUM(COALESCE((n.pack->>'count')::int, 1) - COALESCE(p.kills, 0))::int AS enemies_left
     FROM campaign_runs r
     JOIN npcs np ON np.campaign_id = r.campaign_id
     JOIN npc_quests q ON q.npc_id = np.id
     JOIN campaign_zones z ON z.campaign_id = r.campaign_id
      AND (q.objective->>'zone' IS NULL OR z.slug = q.objective->>'zone')
     JOIN campaign_nodes n ON n.zone_id = z.id
     JOIN enemy_types e ON e.id = n.enemy_type_id
      AND (q.objective->>'family' IS NULL OR e.family = q.objective->>'family')
      AND (q.objective->>'tier' IS NULL OR e.tier = (q.objective->>'tier')::int)
     LEFT JOIN user_node_progress p ON p.node_id = n.id AND p.run_id = r.id
     WHERE r.id = $1 AND q.objective->>'type' = 'kill'
     GROUP BY q.id`,
    [runId]
  );
  return Object.fromEntries(rows.map(({ id, ...counts }) => [id, counts]));
}

// Returns how much to add to current_value for this event (0 = no match).
function objectiveIncrement(obj, type, value, context) {
  if (EVENT_BY_OBJECTIVE[obj.type] !== type) return 0;
  const v = Number(value) || 0;
  switch (obj.type) {
    case 'kill':
      if (obj.family && context.enemy_family !== obj.family) return 0;
      if (obj.zone && context.zone_slug !== obj.zone) return 0;
      if (obj.tier && Number(context.enemy_tier) !== Number(obj.tier)) return 0;
      return v;
    case 'reps':
      if (obj.exercise && context.exercise_type !== obj.exercise) return 0;
      return v;
    case 'damage':
      return v;
    case 'clear_node':
      if (obj.node && context.node_slug !== obj.node) return 0;
      return objectiveTarget(obj); // clearing the node completes it outright
    default:
      return 0;
  }
}

/**
 * Suscriptor del bus de progreso: avanza las misiones aceptadas de la campaña activa que
 * casen con los eventos. Suma sobre el valor guardado, así que dos registros a la vez no se
 * pisan, y un pacto con el plazo vencido ya no avanza aunque el cron aún no lo haya cerrado.
 */
export async function advanceNpcQuests(userId, events) {
  const { rows: quests } = await query(
    `SELECT unq.id, unq.run_id, unq.quest_id, unq.current_value, q.objective, q.time_limit_hours, q.name
     FROM user_npc_quests unq
     JOIN npc_quests q ON q.id = unq.quest_id
     WHERE unq.status = 'accepted'
       AND unq.run_id = (SELECT id FROM campaign_runs WHERE user_id = $1 AND status = 'active'
                         ORDER BY started_at DESC LIMIT 1)`,
    [userId]
  );

  const enemies = quests.some(countsWholeRun) ? await countEnemies({ query }, quests[0].run_id) : {};

  for (const quest of quests) {
    const objective = quest.objective || {};
    const target = objectiveTarget(objective);
    const wholeRun = countsWholeRun(quest);
    const added = wholeRun ? 0 : events.reduce(
      (sum, { type, value = 1, context = {} }) => sum + objectiveIncrement(objective, type, value, context), 0);
    const atLeast = wholeRun ? enemies[quest.quest_id]?.killed || 0 : 0;
    if (added <= 0 && atLeast <= (quest.current_value || 0)) continue;

    const { rows: [updated] } = await query(
      `UPDATE user_npc_quests
       SET current_value = LEAST($1::bigint, GREATEST(COALESCE(current_value, 0) + $2::bigint, $3::bigint)),
           status = CASE WHEN GREATEST(COALESCE(current_value, 0) + $2::bigint, $3::bigint) >= $1::bigint THEN 'completed' ELSE status END
       WHERE id = $4 AND status = 'accepted' AND (deadline_at IS NULL OR deadline_at > NOW())
       RETURNING status`,
      [target, Math.round(added), atLeast, quest.id]
    );
    if (updated?.status === 'completed') {
      createNotification(
        userId, 'QUEST_COMPLETED', null,
        'Misión de campaña completada: ¡reclama tu recompensa!', quest.name?.es || 'quest'
      );
    }
  }
}

onProgress(advanceNpcQuests);

/**
 * Todas las misiones de los personajes de la campaña con su estado en esta vuelta:
 * available | accepted | completed | claimed | failed | locked (le falta la anterior de la
 * cadena, la senda o nivel en un atributo, o ya no quedan enemigos para cumplir el pacto).
 */
export async function loadQuests(client, run, user) {
  const { rows } = await client.query(
    `SELECT q.id, q.slug, q.chain_slug, q.chain_step, q.name, q.description, q.objective,
            q.time_limit_hours, q.path_required, q.rewards, q.penalty, q.requires_quest_slug,
            np.slug AS npc_slug, unq.status AS user_status, unq.current_value, unq.deadline_at
     FROM npc_quests q
     JOIN npcs np ON np.id = q.npc_id
     LEFT JOIN user_npc_quests unq ON unq.quest_id = q.id AND unq.run_id = $1
     WHERE np.campaign_id = $2
     ORDER BY q.chain_step ASC, q.id ASC`,
    [run.id, run.campaign_id]
  );
  const claimed = new Set(rows.filter((q) => q.user_status === 'claimed').map((q) => q.slug));
  const enemies = await countEnemies(client, run.id);

  return rows.map(({ user_status: status, path_required: path, current_value: value, ...quest }) => {
    const { objective } = quest;
    const target = objectiveTarget(objective || {});
    const { killed = 0, enemies_left = 0 } = enemies[quest.id] || {};
    const offered = (!path || run.path === path)
      && (!quest.requires_quest_slug || claimed.has(quest.requires_quest_slug))
      && (objective?.type !== 'stat_check' || (Number(user[`${objective.stat}_lvl`]) || 1) >= (objective.min_level || 0))
      && (objective?.type !== 'kill' || countsWholeRun(quest) || enemies_left >= target);
    return {
      ...quest,
      killed,
      enemies_left,
      target,
      current_value: value || 0,
      state: status || (offered ? 'available' : 'locked'),
    };
  });
}

/** Un personaje de la campaña con lo que dice y sus misiones. */
export async function getNpcWithQuests(client, run, npcSlug, user) {
  const { rows: [npc] } = await client.query(
    'SELECT slug, name, faction, art, dialogue FROM npcs WHERE slug = $1 AND campaign_id = $2',
    [npcSlug, run.campaign_id]
  );
  if (!npc) return null;
  const quests = await loadQuests(client, run, user);
  return { npc, quests: quests.filter((quest) => quest.npc_slug === npcSlug) };
}

/** Acepta una misión de las que se ofrecen. Puede quedar completada en el acto. */
export async function acceptQuest(client, run, questId, user) {
  const quest = (await loadQuests(client, run, user)).find(({ id }) => id === questId);
  if (!quest) return { status: 404, body: { message: 'Misión no encontrada' } };
  if (quest.state === 'locked') return { status: 403, body: { message: 'Aún no puedes aceptar esta misión' } };

  let done = 0;
  if (quest.objective?.type === 'stat_check') done = quest.target; // solo se ofrece con el nivel
  else if (countsWholeRun(quest)) done = Math.min(quest.target, quest.killed);
  const status = done >= quest.target ? 'completed' : 'accepted';

  const { rowCount } = await client.query(
    `INSERT INTO user_npc_quests (run_id, quest_id, status, current_value, deadline_at)
     VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP + make_interval(hours => $5::int))
     ON CONFLICT (run_id, quest_id) DO NOTHING`,
    [run.id, questId, status, done, quest.time_limit_hours]
  );
  if (rowCount === 0) return { status: 400, body: { message: 'Ya aceptaste esta misión' } };

  return { status: 200, body: { message: 'Misión aceptada', quest_id: questId, status } };
}

/** Claim a completed quest (atomic claim gate + payout). */
export async function claimQuest(client, run, questId, userId) {
  const claim = await client.query(
    `UPDATE user_npc_quests SET status = 'claimed'
     WHERE run_id = $1 AND quest_id = $2 AND status = 'completed'
     RETURNING id`,
    [run.id, questId]
  );
  if (claim.rowCount === 0) {
    const st = await client.query(
      `SELECT status FROM user_npc_quests WHERE run_id = $1 AND quest_id = $2`,
      [run.id, questId]
    );
    if (st.rowCount === 0) return { status: 404, body: { message: 'Misión no iniciada' } };
    if (st.rows[0].status === 'claimed') return { status: 400, body: { message: 'Ya reclamada' } };
    return { status: 400, body: { message: 'La misión aún no está completada' } };
  }

  const qRes = await client.query('SELECT slug, name, rewards FROM npc_quests WHERE id = $1', [questId]);
  const rewards = qRes.rows[0]?.rewards || {};
  const coins = Number(rewards.coins) || 0;
  const gems = Number(rewards.gems) || 0;
  // The JSON promised `xp` but it was never granted. XP is paid into cha_xp —
  // the persistent, additive XP bucket that feeds total_xp/current_level and is
  // NOT recomputed by recalculateUserStats. This mirrors how training-plan XP
  // rewards are granted (see training.js).
  const xp = Math.max(0, Math.floor(Number(rewards.xp) || 0));

  if (coins || gems || xp) {
    await client.query(
      `UPDATE users
       SET reppy_coins = reppy_coins + $1,
           reppy_gems = reppy_gems + $2,
           cha_xp = COALESCE(cha_xp, 0) + $3
       WHERE id = $4`,
      [coins, gems, xp, userId]
    );
    if (gems > 0) {
      await client.query(
        `INSERT INTO gem_transactions (user_id, amount, source, description)
         VALUES ($1, $2, 'campaign_quest', $3)`,
        [userId, gems, `Quest: ${qRes.rows[0]?.slug || questId}`]
      );
    }
  }

  // Light-path blessing: a long positive damage buff (reuses the potion buff
  // columns). rewards.buff = { multiplier, hours }.
  const buff = rewards.buff;
  let blessing = null;
  if (buff && Number(buff.multiplier) > 0 && Number(buff.hours) > 0) {
    await client.query(
      `UPDATE users SET damage_multiplier = $2,
             damage_multiplier_expiry = NOW() + INTERVAL '1 hour' * $3
       WHERE id = $1`,
      [userId, Number(buff.multiplier), Number(buff.hours)]
    );
    blessing = { multiplier: Number(buff.multiplier), hours: Number(buff.hours) };
  }

  return { status: 200, body: { message: 'Recompensa reclamada', reward_coins: coins, reward_gems: gems, reward_xp: xp, blessing } };
}

/**
 * Sweep expired dark-path pacts: any accepted quest whose deadline has passed is
 * marked 'failed' and its penalty applied — coin loss (never below 0) and/or a
 * curse (a <1 damage multiplier for a while, reusing the buff columns). Run from
 * cron; safe to run often: each pact is failed and punished in one transaction,
 * and only by whoever flips its status.
 */
export async function sweepExpiredPacts() {
  const { rows: expired } = await query(
    `SELECT unq.id, q.penalty, q.name, cr.user_id
     FROM user_npc_quests unq
     JOIN npc_quests q ON q.id = unq.quest_id
     JOIN campaign_runs cr ON cr.id = unq.run_id
     WHERE unq.status = 'accepted' AND unq.deadline_at IS NOT NULL AND unq.deadline_at < NOW()`
  );

  let count = 0;
  for (const pact of expired) {
    const failed = await withTransaction(async (client) => {
      const { rowCount } = await client.query(
        `UPDATE user_npc_quests SET status = 'failed' WHERE id = $1 AND status = 'accepted'`, [pact.id]);
      if (rowCount === 0) return false; // someone else handled it

      const { coins, curse_hours: curseHours, curse_multiplier: curse } = pact.penalty || {};
      if (coins) {
        await client.query('UPDATE users SET reppy_coins = GREATEST(0, reppy_coins - $1) WHERE id = $2', [coins, pact.user_id]);
      }
      if (curseHours) {
        await client.query(
          `UPDATE users SET damage_multiplier = $2,
                 damage_multiplier_expiry = NOW() + INTERVAL '1 hour' * $3
           WHERE id = $1`,
          [pact.user_id, Number(curse) || 0.75, curseHours]
        );
      }
      return true;
    });
    if (!failed) continue;

    count++;
    createNotification(
      pact.user_id, 'QUEST_FAILED', null,
      `Pacto roto: ${pact.name?.es || 'misión'}. Sufres las consecuencias.`, null
    );
  }
  return count;
}
