// Panel de administración, misiones y lecturas del blog. Solo corre contra una BD en localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';
import { blogData } from '../blogData.js';

const opts = { skip: !HAS_DB, timeout: 30000 };
let api, admin;

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({ '/admin': 'admin.js', '/boss': 'boss.js', '/missions': 'missions.js', '/blog-tracking': 'blog.js' });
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

test('los gráficos traen los 14 días seguidos, también los vacíos', opts, async () => {
  const { daily } = await analytics();
  assert.equal(daily.length, 14);
  const gaps = daily.slice(1).map(({ day }, i) => (Date.parse(day) - Date.parse(daily[i].day)) / 86400e3);
  assert.deepEqual([...new Set(gaps)], [1]);
  assert.ok(daily.at(-1).signups >= 1, 'hoy se ha dado de alta al menos esta administradora');
});

test('una misión reclamada cuenta aunque luego se reparta otra vez', opts, async () => {
  const id = await api.user('misionera');
  const before = await analytics();
  // Así queda tras reclamarla y que vuelva a tocar otro día (backend/missions.js)
  await api.query("INSERT INTO gem_transactions (user_id, amount, source, created_at) VALUES ($1, 5, 'mission', NOW() - INTERVAL '3 days')", [id]);
  const after = await analytics();
  assert.equal(after.funnel.mission_claimed, before.funnel.mission_claimed + 1);
  assert.equal(after.recent.now.missions, before.recent.now.missions + 1);
});

test('lo reciente compara siete días con los siete anteriores', opts, async () => {
  const id = await api.user('regular');
  const before = (await analytics()).recent;
  const log = (daysAgo, count) => api.query("INSERT INTO reps (user_id, exercise_type, count, date) VALUES ($1, 'pushup_std', $2, CURRENT_DATE - $3::int)", [id, count, daysAgo]);
  await log(0, 10); await log(6, 20); await log(7, 400); await log(13, 500); await log(14, 7000);
  const after = (await analytics()).recent;
  assert.deepEqual([after.now.reps - before.now.reps, after.previous.reps - before.previous.reps], [30, 900]);
  assert.deepEqual([after.now.active - before.now.active, after.previous.active - before.previous.active], [1, 1]);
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

// ── Jefes ──
const bosses = async () => (await api.call('GET', '/admin/bosses', { as: admin })).json;
const addBoss = async (body) => api.call('POST', '/admin/bosses', { as: admin, body });
const current = async () => (await api.call('GET', '/boss/active', { as: admin })).json.boss.id;

test('un jefe nuevo se pone a la cola y no quita al que está en juego', opts, async () => {
  await api.query("DELETE FROM boss_fights");
  const first = (await addBoss({ name: 'El primero' })).json;
  assert.equal(await current(), first.id);
  const second = (await addBoss({ name: 'El segundo', description: 'Llega después', image_url: '/images/bosses/x.webp' })).json;
  assert.equal(await current(), first.id, 'sigue el primero');
  assert.deepEqual((await bosses()).map((boss) => boss.id), [first.id, second.id], 'la lista sale en el orden en que tocan');
});

test('la vida de un jefe la pone la comunidad, según sea normal, épico o legendario', opts, async () => {
  await api.query("DELETE FROM boss_fights");
  const life = async (kind) => { const { json } = await addBoss({ name: `Jefe ${kind}`, kind }); return [Number(json.total_hp), Number(json.current_hp)]; };
  const [base] = await life('normal');
  assert.ok(base >= 50000);
  assert.deepEqual(await life('epic'), [base * 3, base * 3]);
  assert.deepEqual(await life('legendary'), [base * 8, base * 8]);
});

test('cambiar un jefe a medias no le devuelve la vida, y un campo vacío se puede vaciar', opts, async () => {
  await api.query("DELETE FROM boss_fights");
  const boss = (await addBoss({ name: 'A medias', description: 'Texto viejo' })).json;
  await api.query('UPDATE boss_fights SET current_hp = 1234 WHERE id = $1', [boss.id]);
  const edit = (body) => api.call('PUT', `/admin/bosses/${boss.id}`, { as: admin, body });
  const { json } = await edit({ name: 'Otro nombre', description: '' });
  assert.deepEqual([json.name, json.description, Number(json.current_hp), json.order_index], ['Otro nombre', '', 1234, boss.order_index]);
  assert.equal((await edit({ name: '  ' })).status, 400);
  assert.equal((await edit({ kind: 'mítico' })).status, 400);
  assert.equal((await api.call('PUT', '/admin/bosses/99999999', { as: admin, body: { name: 'x' } })).status, 404);
});

test('la lista de jefes dice a cuánta gente afectaría borrar cada uno', opts, async () => {
  await api.query("DELETE FROM boss_fights");
  const boss = (await addBoss({ name: 'Con historia' })).json;
  for (const name of ['pega_uno', 'pega_dos']) {
    await api.query('INSERT INTO event_participants (boss_fight_id, user_id, damage_dealt) VALUES ($1, $2, 500)', [boss.id, await api.user(name)]);
  }
  assert.equal((await bosses())[0].fighters, 2);
});

// ── Objetos ──
test('los objetos del panel dicen quién los tiene y se validan antes de guardarlos', opts, async () => {
  await api.query("DELETE FROM items WHERE name IN ('Marco de prueba', 'Otro')");
  const add = (body) => api.call('POST', '/admin/cosmetics', { as: admin, body: { name: 'Marco de prueba', type: 'border', price: 300, css_value: 'frame-prueba', ...body } });
  const { status, json: item } = await add({ price_gems: 4, rarity: 'especial' });
  assert.deepEqual([status, item.price, item.price_gems, item.rarity], [201, 300, 4, 'especial']);
  assert.equal((await add({ name: '' })).status, 400);
  assert.equal((await add({ name: 'Otro', type: 'espada' })).status, 400);
  assert.equal((await add({ name: 'Otro', rarity: 'mitica' })).status, 400);
  assert.equal((await add({ name: 'Otro', price: -5 })).status, 400);
  assert.equal((await add({})).status, 409, 'no puede haber dos con el mismo nombre');

  await api.query('INSERT INTO user_items (user_id, item_id) VALUES ($1, $2)', [await api.user('con_marco'), item.id]);
  const list = (await api.call('GET', '/admin/cosmetics', { as: admin })).json;
  assert.equal(list.find((row) => row.id === item.id).owners, 1);
  assert.equal((await api.call('GET', '/admin/cosmetics', { as: await api.user('cualquiera') })).status, 403);

  const edited = await api.call('PUT', `/admin/cosmetics/${item.id}`, { as: admin, body: { ...item, price: 500, price_gems: 0 } });
  assert.deepEqual([edited.json.price, edited.json.price_gems, edited.json.name], [500, 0, 'Marco de prueba']);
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
