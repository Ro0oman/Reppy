// Una serie registrada golpea al enemigo de la campaña y hace avanzar las misiones de los NPC.
// Solo corre contra una BD en localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HAS_DB, startApi } from './helpers/api.mjs';

const opts = { skip: !HAS_DB, timeout: 30000 };
const run = Date.now().toString(36);
let api, sweepExpiredPacts, campaignId, nodeId, enemyId, npcId;

const one = async (sql, params) => (await api.query(sql, params)).rows[0];

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({ '/reps': 'reps.js', '/campaign': 'campaign.js' });
  ({ sweepExpiredPacts } = await import('../utils/campaignQuests.js'));
  ({ id: campaignId } = await one('INSERT INTO campaigns (slug) VALUES ($1) RETURNING id', [`camp_${run}`]));
  ({ id: enemyId } = await one(
    `INSERT INTO enemy_types (campaign_id, slug, family, tier, base_hp, loot)
     VALUES ($1, $2, 'goblin', 1, 1, '{"coins":[7,7]}') RETURNING id`, [campaignId, `duende_${run}`]));
  const zone = await one(`INSERT INTO campaign_zones (campaign_id, slug) VALUES ($1, 'bosque') RETURNING id`, [campaignId]);
  ({ id: nodeId } = await one(
    `INSERT INTO campaign_nodes (zone_id, slug, type, enemy_type_id, pack) VALUES ($1, 'claro', 'combat', $2, '{"count":3}') RETURNING id`,
    [zone.id, enemyId]));
  ({ id: npcId } = await one('INSERT INTO npcs (campaign_id, slug) VALUES ($1, $2) RETURNING id', [campaignId, `npc_${run}`]));
});

after(async () => {
  if (!HAS_DB) return;
  await api.query('DELETE FROM campaigns WHERE id = $1', [campaignId]);
  await api.close();
});

/** Jugador con la campaña en marcha y peleando contra tres duendes de 1 de vida. */
const fighter = async (name) => {
  const id = await api.user(name, { last_first_hit_date: new Date(), last_streak_reward_date: new Date(), reppy_coins: 1000 });
  const { id: runId } = await one('INSERT INTO campaign_runs (user_id, campaign_id) VALUES ($1, $2) RETURNING id', [id, campaignId]);
  await api.query(
    `INSERT INTO user_node_progress (run_id, node_id, status, enemy_current_hp, enemy_total_hp) VALUES ($1, $2, 'engaged', 1, 1)`,
    [runId, nodeId]);
  return { id, runId };
};
const offer = async (objective, { penalty = {}, hours = null } = {}) => (await one(
  'INSERT INTO npc_quests (npc_id, slug, objective, penalty, time_limit_hours) VALUES ($1, $2, $3, $4, $5) RETURNING id',
  [npcId, `q_${run}_${Math.random().toString(36).slice(2)}`, objective, penalty, hours])).id;
const quest = async (runId, objective, { deadline = null, penalty } = {}) => {
  const id = await offer(objective, { penalty });
  return (await one(
    `INSERT INTO user_npc_quests (run_id, quest_id, status, deadline_at) VALUES ($1, $2, 'accepted', $3) RETURNING id`,
    [runId, id, deadline])).id;
};
const questState = (id) => one('SELECT status, current_value FROM user_npc_quests WHERE id = $1', [id]);
const log = (as, count = 10, exercise_type = 'pullups') => api.call('POST', '/reps', { as, body: { count, exercise_type } });

test('cada serie mata un duende; la tercera despeja el nodo y completa las misiones', opts, async () => {
  const { id, runId } = await fighter('cazador');
  const kill = await quest(runId, { type: 'kill', family: 'goblin', count: 3 });
  const clear = await quest(runId, { type: 'clear_node', node: 'claro' });
  const reps = await quest(runId, { type: 'reps', exercise: 'dips', count: 15 });
  const other = await quest(runId, { type: 'kill', family: 'dragon', count: 1 });

  const first = await log(id);
  assert.deepEqual([first.json.campaign.killed, first.json.campaign.cleared], [true, false]);
  assert.equal(first.json.campaign.loot.coins, 7);
  assert.deepEqual(await questState(kill), { status: 'accepted', current_value: 1 });

  await log(id, 10, 'dips');
  const third = await log(id, 10, 'dips');
  assert.equal(third.json.campaign.cleared, true);
  assert.equal((await one('SELECT kills FROM user_bestiary WHERE user_id = $1', [id])).kills, 3);
  assert.deepEqual(await questState(kill), { status: 'completed', current_value: 3 });
  assert.equal((await questState(clear)).status, 'completed');
  assert.deepEqual(await questState(reps), { status: 'completed', current_value: 15 });
  assert.deepEqual(await questState(other), { status: 'accepted', current_value: 0 });
  assert.equal((await log(id)).json.campaign, null, 'sin enemigo delante no hay combate');
});

test('dos series a la vez matan dos duendes, no uno', opts, async () => {
  const { id, runId } = await fighter('rapido');
  const kill = await quest(runId, { type: 'kill', count: 5 });
  await Promise.all([log(id), log(id, 10, 'dips')]);
  assert.equal((await one('SELECT kills FROM user_node_progress WHERE run_id = $1', [runId])).kills, 2);
  assert.equal((await questState(kill)).current_value, 2);
});

test('el daño de campaña es definitivo: borrar la serie no resucita al enemigo', opts, async () => {
  const { id, runId } = await fighter('arrepentido');
  const { json } = await log(id);
  await api.call('DELETE', `/reps/${json.id}`, { as: id });
  assert.equal((await one('SELECT kills FROM user_node_progress WHERE run_id = $1', [runId])).kills, 1);
});

test('subir la cantidad de un registro no vuelve a golpear en la campaña', opts, async () => {
  const { id, runId } = await fighter('editor');
  const { json } = await log(id);
  await api.call('PUT', `/reps/${json.id}`, { as: id, body: { count: 30 } });
  assert.equal((await one('SELECT kills FROM user_node_progress WHERE run_id = $1', [runId])).kills, 1);
});

test('un pacto vencido no avanza y su castigo se aplica una sola vez', opts, async () => {
  const { id, runId } = await fighter('perjuro');
  const pact = await quest(runId, { type: 'reps', count: 5 }, { deadline: new Date(Date.now() - 1000), penalty: { coins: 300, curse_hours: 2 } });
  await log(id, 10);
  assert.deepEqual(await questState(pact), { status: 'accepted', current_value: 0 });

  const before = (await one('SELECT reppy_coins FROM users WHERE id = $1', [id])).reppy_coins;
  await Promise.all([sweepExpiredPacts(), sweepExpiredPacts()]);
  const user = await one('SELECT reppy_coins, damage_multiplier FROM users WHERE id = $1', [id]);
  assert.equal(user.reppy_coins, before - 300);
  assert.equal(Number(user.damage_multiplier), 0.75);
  assert.equal((await questState(pact)).status, 'failed');
});

test('una misión de matar cuenta lo que ya se había derrotado en la vuelta', opts, async () => {
  const { id, runId } = await fighter('madrugador');
  await log(id);
  await log(id, 10, 'dips');
  const goblins = await offer({ type: 'kill', family: 'goblin', count: 3 });
  assert.equal((await api.call('POST', `/campaign/quests/${goblins}/accept`, { as: id })).json.status, 'accepted');
  const state = () => one('SELECT status, current_value FROM user_npc_quests WHERE run_id = $1 AND quest_id = $2', [runId, goblins]);
  assert.deepEqual(await state(), { status: 'accepted', current_value: 2 });
  await log(id, 10, 'dips');
  assert.deepEqual(await state(), { status: 'completed', current_value: 3 });

  // Con todos ya derrotados, aceptarla basta para poder cobrarla.
  const all = await offer({ type: 'kill', count: 3 });
  assert.equal((await api.call('POST', `/campaign/quests/${all}/accept`, { as: id })).json.status, 'completed');
  assert.equal((await api.call('POST', `/campaign/quests/${all}/claim`, { as: id })).status, 200);
});

test('una misión aceptada antes de este arreglo se pone al día con la siguiente serie', opts, async () => {
  const { id, runId } = await fighter('atascado');
  await log(id);
  await log(id, 10, 'dips');
  const stuck = await quest(runId, { type: 'kill', family: 'goblin', count: 2 });
  await api.query("UPDATE user_node_progress SET status = 'available' WHERE run_id = $1", [runId]);
  await log(id);
  assert.deepEqual(await questState(stuck), { status: 'completed', current_value: 2 });
});

test('un pacto con plazo no se ofrece si ya no quedan enemigos para cumplirlo', opts, async () => {
  const { id, runId } = await fighter('tardon');
  const pact = await offer({ type: 'kill', family: 'goblin', count: 3 }, { hours: 48, penalty: { coins: 100 } });
  const state = async () => (await api.call('GET', `/campaign/npcs/npc_${run}`, { as: id })).json.quests.find((q) => q.id === pact).state;
  assert.equal(await state(), 'available');
  await log(id);
  assert.equal(await state(), 'locked');
  assert.equal((await api.call('POST', `/campaign/quests/${pact}/accept`, { as: id })).status, 403);
  assert.equal(await one('SELECT 1 FROM user_npc_quests WHERE run_id = $1 AND quest_id = $2', [runId, pact]), undefined);
});

test('en la campaña hay enemigos de sobra para cada misión de matar', () => {
  const { zones, quests, enemy_types: types } = JSON.parse(readFileSync(new URL('../data/campaigns/main-campaign.json', import.meta.url)));
  const enemies = zones.flatMap((zone) => zone.nodes.filter((node) => node.enemy)
    .map((node) => ({ zone: zone.slug, count: node.pack?.count || 1, ...types.find((type) => type.slug === node.enemy) })));
  for (const { slug, objective } of quests.filter((q) => q.objective.type === 'kill')) {
    const there = enemies.filter((e) => ['family', 'zone', 'tier'].every((key) => !objective[key] || e[key] === objective[key]))
      .reduce((sum, e) => sum + e.count, 0);
    assert.ok(there >= objective.count, `${slug} pide ${objective.count} y solo hay ${there}`);
  }
});
