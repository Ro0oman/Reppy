// Retos de 24 h y amistades desde la API: quién puede enviarlos y cuántos.
// Solo corre contra una BD en localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';

const opts = { skip: !HAS_DB, timeout: 30000 };
let api;

before(async () => { if (HAS_DB) api = await startApi({ '/challenges': 'async_challenges.js', '/social': 'social.js' }); });
after(async () => { if (HAS_DB) await api.close(); });

const send = (as, challengedId, body = {}) => api.call('POST', '/challenges', { as, body: { challengedId, goalType: 'reps', goalValue: 50, ...body } });
const act = (as, id, action) => api.call('POST', `/challenges/${id}/${action}`, { as });
const addFriend = (as, friendId) => api.call('POST', '/social/add', { as, body: { friendId } });
const friendships = async (a, b) => (await api.query(
  'SELECT 1 FROM friendships WHERE user_id_1 = ANY($1) AND user_id_2 = ANY($1)', [[a, b]])).rowCount;

test('un reto con datos raros da 400 y a quien no existe o es privado, 404', opts, async () => {
  const [ana, hidden] = [await api.user('ana'), await api.user('oculto', { is_private: true })];
  const bea = await api.user('bea');
  for (const body of [{ goalValue: 5 }, { goalValue: 1e9 }, { goalValue: 'cien' }, { goalValue: 50.5 }, { goalType: 'monedas' }]) {
    assert.equal((await send(ana, bea, body)).status, 400, JSON.stringify(body));
  }
  assert.equal((await send(ana, ana)).status, 400);
  assert.equal((await send(ana, hidden)).status, 404);
  assert.equal((await send(ana, 'nadie')).status, 404);
  assert.equal((await send(ana, { a: 1 })).status, 404);
  // Siendo amigos sí, aunque su perfil sea privado.
  await api.query('INSERT INTO friendships (user_id_1, user_id_2) VALUES ($1, $2)', [hidden, ana]);
  assert.equal((await send(ana, hidden)).status, 201);
});

test('retarse a la vez deja un solo reto', opts, async () => {
  const [ana, bea] = [await api.user('cruce_a'), await api.user('cruce_b')];
  const answers = await Promise.all([send(ana, bea), send(bea, ana), send(ana, bea)]);
  assert.deepEqual(answers.map(a => a.status).sort(), [201, 409, 409]);
});

test('las 24 horas cuentan desde que se acepta, y solo puede aceptar quien lo recibe', opts, async () => {
  const [ana, bea] = [await api.user('acepta_a'), await api.user('acepta_b')];
  const { json: { id } } = await send(ana, bea);
  await api.query(`UPDATE async_challenges SET created_at = NOW() - INTERVAL '3 days' WHERE id = $1`, [id]);
  assert.equal((await act(ana, id, 'accept')).status, 404, 'quien reta no puede aceptarlo');
  const { status, json } = await act(bea, id, 'accept');
  assert.equal(status, 200);
  assert.ok(Math.abs(new Date(json.expires_at) - Date.now() - 24 * 3600e3) < 60e3);
  assert.equal((await act(bea, id, 'accept')).status, 404, 'no se acepta dos veces');
  assert.equal((await act(bea, id, 'decline')).status, 404, 'en marcha ya no se rechaza');
  assert.equal((await act(bea, 'abc', 'accept')).status, 404);
});

test('quien lo recibe lo rechaza, quien lo envió lo cancela y nadie más lo toca', opts, async () => {
  const [ana, bea, eva] = [await api.user('fuera_a'), await api.user('fuera_b'), await api.user('fuera_c')];
  const first = (await send(ana, bea)).json.id;
  assert.equal((await act(eva, first, 'decline')).status, 404);
  assert.equal((await act(bea, first, 'decline')).json.status, 'declined');
  const second = (await send(ana, bea)).json.id;
  assert.equal((await act(ana, second, 'decline')).json.status, 'cancelled');
});

test('dos cuentas no pueden retarse sin parar', opts, async () => {
  const [ana, bea] = [await api.user('bucle_a'), await api.user('bucle_b')];
  for (let i = 0; i < 3; i++) {
    const { json: { id } } = await send(i % 2 ? ana : bea, i % 2 ? bea : ana);
    await api.query(`UPDATE async_challenges SET status = 'finished' WHERE id = $1`, [id]);
  }
  assert.equal((await send(ana, bea)).status, 429);
  await api.query(`UPDATE async_challenges SET created_at = NOW() - INTERVAL '25 hours' WHERE challenger_id = ANY($1)`, [[ana, bea]]);
  assert.equal((await send(ana, bea)).status, 201);
});

test('un reto sin contestar caduca a los siete días', opts, async () => {
  const [ana, bea] = [await api.user('olvido_a'), await api.user('olvido_b')];
  const { json: { id } } = await send(ana, bea);
  await api.query(`UPDATE async_challenges SET created_at = NOW() - INTERVAL '8 days' WHERE id = $1`, [id]);
  const { json: list } = await api.call('GET', '/challenges', { as: ana });
  assert.equal(list.find(c => c.id === id).status, 'cancelled');
  assert.equal((await send(ana, bea)).status, 201);
});

test('añadirse a la vez deja una sola amistad', opts, async () => {
  const [ana, bea] = [await api.user('amiga_a'), await api.user('amiga_b')];
  const answers = await Promise.all([addFriend(ana, bea), addFriend(bea, ana), addFriend(ana, bea)]);
  assert.deepEqual(answers.map(a => a.status).sort(), [200, 400, 400]);
  assert.equal(await friendships(ana, bea), 1);
});

test('no se puede añadir a quien no existe ni descubrir a quien tiene el perfil privado', opts, async () => {
  const [ana, hidden] = [await api.user('busca'), await api.user('escondida', { is_private: true })];
  const [private_, nobody] = [await addFriend(ana, hidden), await addFriend(ana, 'nadie')];
  assert.deepEqual([private_.status, private_.text], [404, nobody.text]);
  assert.equal(await friendships(ana, hidden), 0);
  for (const friendId of [undefined, 5, { a: 1 }, ana]) {
    assert.ok([400, 404].includes((await addFriend(ana, friendId)).status), JSON.stringify(friendId));
  }
});
