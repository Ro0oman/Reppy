// Panel de administración, misiones y lecturas del blog. Solo corre contra una BD en localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';
import { blogData } from '../blogData.js';

const opts = { skip: !HAS_DB, timeout: 30000 };
let api, admin;

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({ '/admin': 'admin.js', '/missions': 'missions.js', '/blog-tracking': 'blog.js' });
  admin = await api.user('jefa', { is_admin: true });
});
after(async () => { if (HAS_DB) await api.close(); });

const analytics = async () => (await api.call('GET', '/admin/analytics', { as: admin })).json;
const train = (id, day) => api.query(
  `INSERT INTO reps (user_id, exercise_type, count, date) SELECT id, 'pushup_std', 10, DATE(created_at AT TIME ZONE 'UTC') + $2::int FROM users WHERE id = $1`,
  [id, day]);

test('las altas del embudo son personas, no entrenos', opts, async () => {
  const id = await api.user('constante', { created_at: new Date(Date.now() - 20 * 86400e3) });
  const before = await analytics();
  for (let day = 0; day < 5; day++) await train(id, day);
  const after = await analytics();
  const { rows: [{ total }] } = await api.query('SELECT COUNT(*)::int AS total FROM users');
  assert.deepEqual([before.funnel.signups, after.funnel.signups], [total, total]);
  assert.equal(after.funnel.activated, before.funnel.activated + 1);
});

test('entrenar el día del alta no cuenta como volver en la primera semana', opts, async () => {
  const created_at = new Date(Date.now() - 20 * 86400e3);
  const [once, back] = [await api.user('un_dia', { created_at }), await api.user('volvio', { created_at })];
  const before = (await analytics()).retention;
  await train(once, 0);
  assert.equal((await analytics()).retention.d7_retained, before.d7_retained);
  await train(back, 5);
  assert.equal((await analytics()).retention.d7_retained, before.d7_retained + 1);
});

test('ajustar el saldo de alguien valida las cantidades y deja rastro de las gemas', opts, async () => {
  const id = await api.user('saldo', { reppy_coins: 100, reppy_gems: 5 });
  const give = (body, as = admin) => api.call('POST', '/admin/give-currency', { as, body: { user_id: id, ...body } });
  assert.equal((await give({ gems: 'muchas' })).status, 400);
  assert.equal((await give({ gems: 10 }, id)).status, 403);
  assert.equal((await give({ user_id: 'nadie', gems: 1 })).status, 404);
  const { json } = await give({ gems: 10, coins: -500 });
  assert.deepEqual([json.reppy_gems, json.reppy_coins], [15, 0], 'el saldo no baja de cero');
  const { rows } = await api.query('SELECT amount, source FROM gem_transactions WHERE user_id = $1', [id]);
  assert.deepEqual(rows, [{ amount: 10, source: 'admin' }]);
});

test('una misión con un id que no es un número da 404, no 500', opts, async () => {
  assert.equal((await api.call('POST', '/missions/claim/abc', { as: admin })).status, 404);
  assert.equal((await api.call('POST', '/missions/claim/99999999999', { as: admin })).status, 404);
});

test('leer un artículo en los dos idiomas cuenta una vez, y uno inventado no cuenta', opts, async () => {
  const id = await api.user('lectora');
  const read = (slug) => api.call('POST', '/blog-tracking/read', { as: id, body: { slug } });
  const [post] = blogData;
  assert.equal((await read(post.slugEn)).json.isFirstRead, true);
  assert.equal((await read(post.slug)).json.isFirstRead, false);
  const { rows: [{ int_xp }] } = await api.query('SELECT int_xp FROM users WHERE id = $1', [id]);
  assert.equal(int_xp, 100);
  const unknown = await read('no-existe');
  assert.equal(unknown.status, 404);
  assert.deepEqual(Object.keys(unknown.json), ['message']);
  assert.equal((await api.call('POST', '/blog-tracking/read', { as: id })).status, 404);
});
