// Abrir cofres: lo que garantizan, las habilidades que los mejoran y el doble clic.
// Solo corre contra una BD en localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';

const opts = { skip: !HAS_DB, timeout: 30000 };
const stamp = Date.now().toString(36);
const KINDS = { normal: ['/open-chest', 'boss_chests'], epic: ['/open-epic-chest', 'epic_chests'],
  legendary: ['/open-legendary-chest', 'legendary_chests'], level: ['/open-level-chest', 'level_chests'] };
let api, missing;

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({ '/boss': 'boss.js' });
  ({ rows: [missing] } = await api.query(
    `INSERT INTO items (name, description, type, rarity, price, is_seasonal)
     VALUES ($1, 'x', 'title', 'legendary', 3000, FALSE) RETURNING id, name`, [`Legendario de prueba ${stamp}`]));
});
after(async () => {
  if (!HAS_DB) return;
  await api.query('DELETE FROM items WHERE id = $1', [missing.id]);
  await api.close();
});

/** Usuario con un cofre de cada tipo que ya tiene todos los objetos menos `except`. */
const collector = async (name, { skill_perks = {}, except = [] } = {}) => {
  const id = await api.user(name, {
    boss_chests: 1, epic_chests: 1, legendary_chests: 1, level_chests: 1, reppy_coins: 0, skill_perks: JSON.stringify(skill_perks),
  });
  await api.query('INSERT INTO user_items (user_id, item_id) SELECT $1, id FROM items WHERE NOT (id = ANY($2))', [id, except]);
  return id;
};
const open = (as, kind) => api.call('POST', `/boss${KINDS[kind][0]}`, { as });
const coinsOf = async (id) => (await api.query('SELECT reppy_coins FROM users WHERE id = $1', [id])).rows[0].reppy_coins;
/** Repite `fn` con todos los dados a cero: siempre sale lo más raro y siempre toca el extra. */
const withLuckyDice = async (fn) => {
  const { random } = Math;
  Math.random = () => 0;
  try { return await fn(); } finally { Math.random = random; }
};

test('el cofre legendario da el legendario que falta aunque no sea de temporada', opts, async () => {
  const id = await collector('casi_todo', { except: [missing.id] });
  const { status, json } = await open(id, 'legendary');
  assert.equal(status, 200, JSON.stringify(json));
  assert.equal(json.reward.item?.name, missing.name);
  assert.equal(json.reward.chest, 'legendary');
  assert.equal((await api.query('SELECT 1 FROM user_items WHERE user_id = $1 AND item_id = $2', [id, missing.id])).rowCount, 1);
});

test('«Más monedas al abrir cofres» vale para los cuatro cofres y se cobra lo que se enseña', opts, async () => {
  const plain = { normal: 200, epic: 800, legendary: 1000, level: 200 };
  const id = await collector('botin', { skill_perks: { chest_bounty: 5 } });
  let total = 0;
  for (const kind of Object.keys(KINDS)) {
    const { json } = await open(id, kind);
    assert.equal(json.rewards[0].amount, plain[kind] * 1.5, kind);
    assert.equal(json.totalCoins, json.rewards.reduce((sum, r) => sum + (r.amount || 0), 0), kind);
    total += json.totalCoins;
    assert.equal(await coinsOf(id), total, kind);
  }
});

test('«Objeto extra en los cofres» vale para los cuatro cofres', opts, async () => {
  const without = await collector('sin_extra');
  const withPerk = await collector('con_extra', { skill_perks: { treasure: 3 } });
  for (const kind of Object.keys(KINDS)) {
    const count = async (id) => (await withLuckyDice(() => open(id, kind))).json.rewards.length;
    assert.equal(await count(withPerk), await count(without) + 1, kind);
  }
});

test('un doble clic abre un solo cofre, y sin cofres lo dice', opts, async () => {
  const id = await collector('doble_clic');
  const answers = await Promise.all([open(id, 'epic'), open(id, 'epic')]);
  assert.deepEqual(answers.map(a => a.status).sort(), [200, 400]);
  assert.equal(await coinsOf(id), answers.find(a => a.status === 200).json.totalCoins);
  assert.equal((await api.query('SELECT epic_chests FROM users WHERE id = $1', [id])).rows[0].epic_chests, 0);
});

test('el cofre de un jefe se reclama una vez, y solo si peleaste', opts, async () => {
  const [fought, watched] = [await api.user('peleon'), await api.user('miron')];
  const { rows: [boss] } = await api.query(
    `INSERT INTO boss_fights (name, total_hp, current_hp, start_date, end_date, status, is_epic)
     VALUES ('Jefe de prueba', 100, 0, NOW(), NOW(), 'defeated', TRUE) RETURNING id`);
  try {
    await api.query('INSERT INTO event_participants (boss_fight_id, user_id, damage_dealt) VALUES ($1, $2, 50)', [boss.id, fought]);
    const claim = (as, id = boss.id) => api.call('POST', `/boss/claim-chest/${id}`, { as });
    const answers = await Promise.all([claim(fought), claim(fought)]);
    assert.deepEqual(answers.map(a => a.status).sort(), [200, 400]);
    assert.equal((await api.query('SELECT epic_chests FROM users WHERE id = $1', [fought])).rows[0].epic_chests, 1);
    assert.equal((await claim(watched)).status, 403);
    assert.equal((await claim(fought, 'abc')).status, 404);
    assert.equal((await api.call('GET', '/boss/history/99999999999', { as: fought })).status, 400);
  } finally {
    await api.query('DELETE FROM boss_fights WHERE id = $1', [boss.id]);
  }
});
