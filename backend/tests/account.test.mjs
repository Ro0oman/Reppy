// Cuenta propia: ajustes del perfil, avatar y borrado. Solo corre contra una BD en localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';

const opts = { skip: !HAS_DB, timeout: 30000 };
let api;

before(async () => { if (HAS_DB) api = await startApi({ '/users': 'users.js' }); });
after(async () => { if (HAS_DB) await api.close(); });

const one = async (sql, params) => (await api.query(sql, params)).rows[0];

test('borrar la cuenta se lleva lo suyo y no toca lo de los demás', opts, async () => {
  const [me, friend] = [await api.user('se_va'), await api.user('se_queda')];
  const plan = await one(
    `INSERT INTO training_plans (slug, title_key, description_key, goal_type, duration_days, owner_user_id, is_custom)
     VALUES ($1, 't', 'd', 'custom', 1, $2, TRUE) RETURNING id`, [`plan_${me}`, me]);
  const day = await one(`INSERT INTO training_plan_days (plan_id, day_number, title_key, focus) VALUES ($1, 1, 't', 'f') RETURNING id`, [plan.id]);
  const block = await one(`INSERT INTO training_plan_blocks (plan_day_id, order_index, block_type, title) VALUES ($1, 1, 'main', 't') RETURNING id`, [day.id]);
  await api.query('INSERT INTO user_active_plans (user_id, plan_id) VALUES ($1, $2)', [me, plan.id]);
  // Los dos entrenaron con esa rutina: la sesión de quien se queda tiene que sobrevivir.
  for (const id of [me, friend]) {
    const session = await one(`INSERT INTO workout_sessions (user_id, plan_id, plan_day_id, status) VALUES ($1, $2, $3, 'completed') RETURNING id`, [id, plan.id, day.id]);
    await api.query('INSERT INTO workout_set_logs (session_id, block_id, set_index) VALUES ($1, $2, 1)', [session.id, block.id]);
    await api.query(`INSERT INTO reps (user_id, count, exercise_type) VALUES ($1, 10, 'pullups')`, [id]);
  }
  const summary = await one('INSERT INTO daily_summaries (user_id) VALUES ($1) RETURNING id', [friend]);
  await api.query(`INSERT INTO summary_interactions (summary_id, user_id, type, content) VALUES ($1, $2, 'COMMENT', 'adiós')`, [summary.id, me]);
  await api.query('INSERT INTO friendships (user_id_1, user_id_2) VALUES ($1, $2)', [friend, me]);
  await api.query('INSERT INTO pvp_fights (challenger_id, challenged_id, winner_id) VALUES ($1, $2, $1)', [me, friend]);
  await api.query('UPDATE users SET referred_by = $1 WHERE id = $2', [me, friend]);

  assert.equal((await api.call('DELETE', '/users/me', { as: me })).status, 200);
  for (const [table, column] of [['users', 'id'], ['reps', 'user_id'], ['workout_sessions', 'user_id'], ['summary_interactions', 'user_id'], ['friendships', 'user_id_2']]) {
    assert.equal((await api.query(`SELECT 1 FROM ${table} WHERE ${column} = $1`, [me])).rowCount, 0, table);
  }
  assert.equal((await api.query('SELECT 1 FROM reps WHERE user_id = $1', [friend])).rowCount, 1);
  assert.equal((await api.query('SELECT 1 FROM workout_sessions WHERE user_id = $1', [friend])).rowCount, 1);
});

test('si el borrado falla no se pierde nada', opts, async () => {
  const id = await api.user('con_trabas');
  await api.query(`INSERT INTO reps (user_id, count, exercise_type) VALUES ($1, 10, 'pullups')`, [id]);
  await api.query('CREATE TABLE IF NOT EXISTS test_traba (user_id VARCHAR(255) REFERENCES users(id))');
  await api.query('INSERT INTO test_traba VALUES ($1)', [id]);
  try {
    assert.equal((await api.call('DELETE', '/users/me', { as: id })).status, 500);
    assert.equal((await api.query('SELECT 1 FROM reps WHERE user_id = $1', [id])).rowCount, 1, 'sus entrenos siguen ahí');
  } finally {
    await api.query('DROP TABLE test_traba');
  }
});

test('los ajustes del perfil se validan antes de guardar', opts, async () => {
  const id = await api.user('ajustes', { body_weight: 70 });
  const patch = (body) => api.call('PATCH', '/users/profile', { as: id, body });
  const bad = [
    { is_private: 'quizás' }, { name: 'x'.repeat(51) }, { name: '   ' }, { name: { a: 1 } },
    { daily_goal: 'mucho' }, { daily_goal: -5 }, { body_weight: 'NaN' }, { body_weight: 5000 }, { theme: 'x'.repeat(100) },
    { locale: 'fr' }, { locale: 'EN' }, { locale: ['en'] },
  ];
  for (const body of bad) assert.equal((await patch(body)).status, 400, JSON.stringify(body));
  for (const body of [undefined, {}, { body_weight: null, daily_goal: '', name: '' }]) {
    const { status, json } = await patch(body);
    assert.deepEqual([status, Number(json.user.body_weight), json.user.password_hash], [200, 70, undefined], 'en blanco no cambia nada');
  }

  const { status, json } = await patch({ is_private: true, name: '  Ana  ', daily_goal: 120, body_weight: '71.5', theme: 'dark', locale: 'en' });
  assert.equal(status, 200);
  assert.deepEqual(
    [json.user.is_private, json.user.name, json.user.daily_goal, Number(json.user.body_weight), json.user.theme, json.user.locale],
    [true, 'Ana', 120, 71.5, 'dark', 'en']);
});

test('un ajuste antiguo fuera de rango no impide guardar los demás', opts, async () => {
  const name = 'Nombre de Google larguísimo '.repeat(3).trim();
  const id = await api.user(name, { body_weight: 0 });
  const stored = (await one('SELECT name FROM users WHERE id = $1', [id])).name;

  const { status, json } = await api.call('PATCH', '/users/profile', { as: id, body: { name: stored, body_weight: '0', daily_goal: 80, bio: 'Hola' } });
  assert.deepEqual([status, json.user.name, json.user.daily_goal, json.user.bio], [200, stored, 80, 'Hola']);
});

test('un avatar mal formado da 400, no 500', opts, async () => {
  const id = await api.user('sin_cara');
  for (const body of [{ is_custom: true }, { is_custom: true, avatar_url: 5 }, { avatar_url: '/img/avatars/../../secreto' }, undefined]) {
    assert.equal((await api.call('POST', '/users/avatar', { as: id, body })).status, 400, JSON.stringify(body));
  }
});
