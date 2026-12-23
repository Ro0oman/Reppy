// Duelos PvP: quién puede ver, empezar y cerrar uno, y que el resultado lo decide el servidor.
// Solo corre contra localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';

const opts = { skip: !HAS_DB, timeout: 30000 };
let api, settleExpiredFights, autoFinishExpiredFights;
let ana, beto, eva;

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({ '/pvp': 'pvp.js', '/social': 'social.js', '/social-feed': 'social_feed.js' });
  ({ settleExpiredFights, autoFinishExpiredFights } = await import('../utils/pvp_cleanup.js'));
  ana = await api.user('ana');
  beto = await api.user('beto');
  eva = await api.user('eva');
});
after(async () => { if (HAS_DB) await api.close(); });

const challenge = (as, challengedId, body = {}) =>
  api.call('POST', '/pvp/challenge', { as, body: { challengedId, allowedExercises: ['pullups', 'pushups'], ...body } });
const accept = (as, id) => api.call('POST', `/pvp/${id}/accept`, { as });
const logSet = (as, id, exercise = 'pullups', reps = 10) => api.call('POST', `/pvp/${id}/log-set`, { as, body: { exercise, reps } });
const finish = (as, id) => api.call('POST', `/pvp/${id}/finish`, { as });
const fight = async (id) => (await api.query('SELECT * FROM pvp_fights WHERE id = $1', [id])).rows[0];
const events = async (id, type) =>
  (await api.query('SELECT COUNT(*)::int AS n FROM pvp_events WHERE fight_id = $1 AND type = $2', [id, type])).rows[0].n;

/** Un duelo recién empezado entre dos personas nuevas. */
let pairs = 0;
const startFight = async (body) => {
  pairs += 1;
  const one = await api.user(`retador${pairs}`);
  const two = await api.user(`retado${pairs}`);
  const { status, json } = await challenge(one, two, body);
  assert.equal(status, 200, json.message);
  assert.equal((await accept(two, json.id)).status, 200);
  return { id: json.id, one, two };
};
const runOut = (id) => api.query(`UPDATE pvp_fights SET started_at = NOW() - INTERVAL '1 hour' WHERE id = $1`, [id]);

test('nadie puede cerrar un duelo antes de tiempo, ni siquiera quien va ganando', opts, async () => {
  const { id, one, two } = await startFight();
  assert.equal((await logSet(one, id)).status, 200);
  assert.equal((await finish(eva, id)).status, 403);
  for (const who of [one, two]) {
    const early = await finish(who, id);
    assert.equal(early.status, 409);
    assert.ok(early.json.seconds_left > 50, `quedan ${early.json.seconds_left} s`);
  }
  assert.equal((await fight(id)).status, 'active');
});

test('al acabar el tiempo gana quien conserva más vida, y se cierra una sola vez', opts, async () => {
  const { id, one, two } = await startFight();
  await logSet(two, id);
  await runOut(id);
  const results = await Promise.all([finish(one, id), finish(two, id), settleExpiredFights(), finish(one, id)]);
  assert.deepEqual([0, 1, 3].map(i => [results[i].status, results[i].json.winnerId]), [[200, two], [200, two], [200, two]]);
  assert.equal(await events(id, 'finish'), 1);
});

test('si nadie golpea, o empatan en todo, no hay ganador', opts, async () => {
  const { id, one } = await startFight();
  await runOut(id);
  assert.deepEqual((await finish(one, id)).json, { winnerId: null });
});

test('después del final ya no entran series', opts, async () => {
  const { id, one } = await startFight();
  await runOut(id);
  assert.equal((await logSet(one, id)).status, 409);
  assert.equal((await fight(id)).damage1, 0);
});

test('un duelo con un perfil privado solo lo ven los que pelean', opts, async () => {
  const hidden = await api.user('oculto', { name: 'NombreOculto' });
  const { json: { id } } = await challenge(ana, hidden);
  await accept(hidden, id);
  await api.query('UPDATE users SET is_private = TRUE WHERE id = $1', [hidden]);
  for (const path of [`/pvp/${id}`, `/pvp/${id}/events`]) {
    const seen = await api.call('GET', path, { as: eva });
    assert.equal(seen.status, 404, path);
    assert.ok(!seen.text.includes('NombreOculto'));
  }
  for (const who of [ana, hidden]) assert.equal((await api.call('GET', `/pvp/${id}`, { as: who })).status, 200);
});

test('un duelo entre perfiles públicos se puede ver cuando empieza, no mientras es un reto', opts, async () => {
  const [one, two] = [await api.user('publica1'), await api.user('publica2')];
  const { json: { id } } = await challenge(one, two);
  assert.equal((await api.call('GET', `/pvp/${id}`, { as: eva })).status, 404);
  await accept(two, id);
  const { status, json } = await api.call('GET', `/pvp/${id}`, { as: eva });
  assert.equal(status, 200);
  assert.ok(json.seconds_left > 50 && json.seconds_left <= 60);
});

test('la semilla de los críticos no sale nunca del servidor', opts, async () => {
  const [one, two] = [await api.user('semilla1'), await api.user('semilla2')];
  const created = await challenge(one, two);
  const { id } = created.json;
  const accepted = await accept(two, id);
  await logSet(one, id);
  const { seed } = await fight(id);
  assert.match(seed, /^[0-9a-f]{32}$/);
  const answers = [created, accepted, await api.call('GET', `/pvp/${id}`, { as: one }),
    await api.call('GET', '/pvp/my-fights', { as: one }), await api.call('GET', `/pvp/${id}/events`, { as: one })];
  for (const { status, text } of answers) {
    assert.equal(status, 200);
    assert.ok(!text.includes(seed) && !text.includes('"seed"') && !text.includes('"state"'));
  }
});

test('los ajustes de un reto tienen límites', opts, async () => {
  const wrong = [
    { maxHp: 'mucho' }, { maxHp: 1 }, { maxHp: 1e9 }, { maxHp: 1000.5 }, { timeLimit: 5 }, { timeLimit: 1e6 }, { timeLimit: [60] },
    { allowedExercises: [] }, { allowedExercises: 'pullups' }, { allowedExercises: ['pullups', 'volar'] }, { allowedExercises: [{}] },
    { battlefield: 'Otra Arena' }, { battlefield: 'http://sin-cifrar.example/a.jpg' }, { battlefield: 'javascript:alert(1)' },
    { battlefield: { a: 1 } }, { battlefield: `https://example.com/${'a'.repeat(500)}` },
  ];
  for (const body of wrong) assert.equal((await challenge(ana, eva, body)).status, 400, JSON.stringify(body));

  const battlefield = `https://images.example.com/${'ruta/'.repeat(15)}arena.jpg`;
  const { status, json } = await challenge(ana, eva, { battlefield, maxHp: 8000, timeLimit: 1800, allowedExercises: ['dips', 'legs', 'dips'] });
  assert.equal(status, 200);
  assert.deepEqual([json.battlefield, json.max_hp, json.time_limit, json.allowed_exercises], [battlefield, 8000, 1800, ['dips', 'legs']]);
  await api.call('POST', `/pvp/${json.id}/decline`, { as: ana });
});

test('retar a quien no existe o a un desconocido privado da la misma respuesta', opts, async () => {
  const hidden = await api.user('escondida', { is_private: true });
  const [ghost, unknown] = [await challenge(ana, 'no-existe'), await challenge(ana, hidden)];
  assert.deepEqual([ghost.status, unknown.status], [404, 404]);
  assert.equal(ghost.text, unknown.text);
  for (const id of [undefined, null, 5, ['a'], {}]) assert.equal((await challenge(ana, id)).status, 404, JSON.stringify(id));
  assert.equal((await challenge(ana, ana)).status, 400);

  await api.query('INSERT INTO friendships (user_id_1, user_id_2) VALUES ($1, $2)', [hidden, ana]);
  assert.equal((await challenge(ana, hidden)).status, 200, 'a una amistad con perfil privado sí se la puede retar');
});

test('entre dos personas solo hay un duelo abierto, aunque se reten a la vez', opts, async () => {
  const [one, two] = [await api.user('cruce1'), await api.user('cruce2')];
  const answers = await Promise.all([challenge(one, two), challenge(two, one), challenge(one, two), challenge(two, one)]);
  assert.deepEqual(answers.map(a => a.status).sort(), [200, 409, 409, 409]);
  const { rows: [{ n }] } = await api.query(
    `SELECT COUNT(*)::int AS n FROM notifications WHERE type = 'PVP_CHALLENGE' AND user_id IN ($1, $2)`, [one, two]);
  assert.equal(n, 1);
});

test('hay un máximo de retos sin contestar por persona', opts, async () => {
  const eager = await api.user('insistente');
  const rivals = [];
  for (let i = 0; i < 11; i++) rivals.push(await api.user(`rival${i}`));
  const statuses = [];
  for (const rival of rivals) statuses.push((await challenge(eager, rival)).status);
  assert.deepEqual(statuses, [...Array(10).fill(200), 429]);
});

test('aceptar dos veces a la vez empieza el duelo una sola vez y avisa a quien retó', opts, async () => {
  const [one, two] = [await api.user('aviso1'), await api.user('aviso2')];
  const { json: { id } } = await challenge(one, two);
  assert.equal((await accept(one, id)).status, 403, 'quien reta no puede aceptarse a sí mismo');
  const answers = await Promise.all([accept(two, id), accept(two, id)]);
  assert.deepEqual(answers.map(a => a.status).sort(), [200, 409]);
  assert.equal(await events(id, 'start'), 1);
  const { rows } = await api.query(`SELECT target_id FROM notifications WHERE user_id = $1 AND type = 'PVP_ACCEPTED'`, [one]);
  assert.deepEqual(rows, [{ target_id: String(id) }]);
});

test('un reto se puede rechazar o cancelar, y después se puede volver a retar', opts, async () => {
  const [one, two] = [await api.user('rechazo1'), await api.user('rechazo2')];
  const first = (await challenge(one, two)).json.id;
  assert.equal((await api.call('POST', `/pvp/${first}/decline`, { as: eva })).status, 409);
  assert.deepEqual((await api.call('POST', `/pvp/${first}/decline`, { as: two })).json, { status: 'declined' });
  assert.equal((await accept(two, first)).status, 409);

  const second = (await challenge(one, two)).json.id;
  assert.deepEqual((await api.call('POST', `/pvp/${second}/decline`, { as: one })).json, { status: 'cancelled' });
  assert.equal((await challenge(two, one)).status, 200);
});

test('un reto olvidado caduca a la semana', opts, async () => {
  const [one, two] = [await api.user('olvido1'), await api.user('olvido2')];
  const { json: { id } } = await challenge(one, two);
  await api.query(`UPDATE pvp_fights SET created_at = NOW() - INTERVAL '8 days' WHERE id = $1`, [id]);
  await autoFinishExpiredFights();
  assert.equal((await fight(id)).status, 'cancelled');
});

test('una serie con repeticiones imposibles no hace nada', opts, async () => {
  const { id, one } = await startFight({ anticheatEnabled: false });
  for (const reps of ['abc', '3.7', 3.7, null, -5, 0, 1e12, [10], {}, true]) {
    const { status, text } = await logSet(one, id, 'pullups', reps);
    assert.equal(status, 400, JSON.stringify(reps));
    assert.ok(!/syntax|integer|numeric/i.test(text), text);
  }
  assert.equal((await logSet(one, id, 'dips', 5)).status, 400, 'ejercicio que no está en este duelo');
  assert.equal((await logSet(eva, id)).status, 404);
  assert.deepEqual([(await fight(id)).hp2, await events(id, 'set')], [5000, 0]);
});

test('entre dos series hay que esperar, y el AntiCheat limita las repeticiones', opts, async () => {
  const { id, one } = await startFight();
  assert.equal((await logSet(one, id, 'pullups', 16)).status, 400);
  assert.equal((await logSet(one, id, 'pullups', 15)).status, 200);
  assert.equal((await logSet(one, id, 'pullups', 1)).status, 429);
});

test('el golpe que deja sin vida al rival termina el duelo', opts, async () => {
  const { id, one, two } = await startFight({ maxHp: 500, anticheatEnabled: false });
  const answers = await Promise.all([logSet(one, id, 'pullups', 100), logSet(two, id, 'pullups', 100)]);
  assert.deepEqual(answers.map(a => a.status).sort(), [200, 409], 'solo cuenta el primero que llega');
  const end = await fight(id);
  assert.equal(end.status, 'completed');
  assert.equal(end.winner_id, answers[0].status === 200 ? one : two);
  assert.equal(await events(id, 'finish'), 1);
});

test('el confeti es de los que pelean y una vez cada cinco segundos', opts, async () => {
  const { id, one } = await startFight();
  const confetti = (as) => api.call('POST', `/pvp/${id}/confetti`, { as });
  assert.deepEqual([(await confetti(eva)).status, (await confetti(one)).status, (await confetti(one)).status], [409, 200, 409]);
});

test('el feed enseña los duelos en marcha y terminados, no los rechazados', opts, async () => {
  const live = await startFight();
  const [one, two] = [await api.user('feed1'), await api.user('feed2')];
  const declined = (await challenge(one, two)).json.id;
  await api.call('POST', `/pvp/${declined}/decline`, { as: two });
  const { json } = await api.call('GET', '/social-feed/feed', { as: eva });
  const duels = (json.posts || json.feed || json).filter(p => p.post_type === 'pvp').map(p => p.pvp_data);
  const shown = duels.find(d => d.id === live.id);
  assert.ok(shown.seconds_left > 50);
  assert.ok(!duels.some(d => d.id === declined));
});

test('un id que no es un número no es un error del servidor', opts, async () => {
  for (const id of ['abc', '0', '1.5', '99999999999']) {
    assert.equal((await api.call('GET', `/pvp/${id}`, { as: ana })).status, 404, id);
    assert.equal((await finish(ana, id)).status, 404, id);
  }
});
