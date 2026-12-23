// Feed: me gusta, comentarios, título del entreno, rivalidad de la semana y jefes caídos.
// Solo corre contra una BD en localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';

const opts = { skip: !HAS_DB, timeout: 30000 };
let api;

// Las medallas se guardan un minuto: su test usa otra copia del módulo para no leer las de los demás.
before(async () => { if (HAS_DB) api = await startApi({ '/feed': 'social_feed.js', '/feed-ranks': 'social_feed.js?ranks' }); });
after(async () => { if (HAS_DB) await api.close(); });

const today = async () => (await api.query(`SELECT TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD') AS day`)).rows[0].day;
/** Usuario con un entreno (`count` repeticiones) el día que se diga. */
const athlete = async (name, { count = 10, date = null, ...columns } = {}) => {
  const id = await api.user(name, columns);
  await api.query(
    `INSERT INTO reps (user_id, date, count, exercise_type) VALUES ($1, COALESCE($2::date, CURRENT_DATE), $3, 'pullups')`,
    [id, date, count]);
  return id;
};
const like = async (as, userId, date) => api.call('POST', '/feed/like', { as, body: { userId, date: date ?? await today() } });
const comment = async (as, targetUserId, content, date) =>
  api.call('POST', '/feed/comment', { as, body: { targetUserId, date: date ?? await today(), content } });
const post = async (as, userId) =>
  (await api.call('GET', `/feed/feed?user=${userId}`, { as })).json.find(p => p.user_id === userId);
const user = async (id) => (await api.query('SELECT cha_xp, reppy_coins FROM users WHERE id = $1', [id])).rows[0];
const notified = async (userId, type) =>
  (await api.query('SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND type = $2', [userId, type])).rows[0].n;

test('el segundo comentario en la misma publicación también se guarda', opts, async () => {
  const [author, fan] = [await athlete('autora'), await api.user('fan')];
  const first = await comment(fan, author, '¡Bestia!');
  assert.deepEqual([first.status, first.json.content, first.json.rewarded], [200, '¡Bestia!', true]);
  assert.equal(first.json.user_name, 'fan');
  const second = await comment(fan, author, 'Mañana te gano');
  assert.deepEqual([second.status, second.json.rewarded], [200, false]);

  const { summary_id: summaryId, comment_count: count } = await post(fan, author);
  assert.equal(Number(count), 2);
  const { json } = await api.call('GET', `/feed/comments/${summaryId}`, { as: fan });
  assert.deepEqual(json.map(c => c.content), ['¡Bestia!', 'Mañana te gano']);
  assert.equal((await user(fan)).cha_xp, 20, 'el Carisma se gana una vez por publicación');
});

test('quitar un me gusta y volver a darlo lo guarda, paga una vez y avisa una vez', opts, async () => {
  const [author, fan] = [await athlete('autor2'), await api.user('fan2')];
  const coins = (await user(author)).reppy_coins;
  assert.deepEqual((await like(fan, author)).json, { liked: true, rewarded: true });
  assert.equal((await like(fan, author)).json.liked, false);
  assert.deepEqual((await like(fan, author)).json, { liked: true, rewarded: false });

  const { like_count: count, user_has_liked: liked } = await post(fan, author);
  assert.deepEqual([Number(count), liked], [1, true]);
  assert.equal((await user(fan)).cha_xp, 5);
  assert.equal((await user(author)).reppy_coins, coins + 5);
  assert.equal(await notified(author, 'LIKE'), 1);
});

test('dos toques a la vez dejan el me gusta como dicen las respuestas', opts, async () => {
  const [author, fan] = [await athlete('autor3'), await api.user('fan3')];
  const taps = await Promise.all([like(fan, author), like(fan, author)]);
  assert.deepEqual(taps.map(t => t.status), [200, 200]);
  const expected = taps.reduce((n, t) => n + (t.json.liked ? 1 : -1), 0);
  assert.equal(Number((await post(fan, author)).like_count), expected);
});

test('dos personas que se dan me gusta a la vez no se bloquean', opts, async () => {
  const pairs = await Promise.all([1, 2, 3].map(async i => [await athlete(`ana${i}`), await athlete(`leo${i}`)]));
  const results = await Promise.all(pairs.flatMap(([a, b]) => [like(a, b), like(b, a)]));
  assert.ok(results.every(r => r.status === 200 && r.json.liked && r.json.rewarded), JSON.stringify(results.map(r => r.json)));
});

test('un me gusta a uno mismo cuenta, pero no da nada', opts, async () => {
  const me = await athlete('narcisa');
  const before = await user(me);
  assert.deepEqual((await like(me, me)).json, { liked: true, rewarded: false });
  assert.deepEqual(await user(me), before);
});

test('sin entreno ese día no hay publicación que valorar', opts, async () => {
  const [author, fan] = [await athlete('autor4'), await api.user('fan4')];
  assert.equal((await like(fan, author, '2020-01-01')).status, 404);
  assert.equal((await comment(fan, author, 'hola', '2020-01-01')).status, 404);
  assert.equal((await like(fan, 'nadie')).status, 404);
  const { rows } = await api.query('SELECT 1 FROM daily_summaries WHERE user_id = $1', [author]);
  assert.equal(rows.length, 0, 'preguntar por un día no crea la publicación');
});

test('las publicaciones de un perfil privado solo existen para su dueño', opts, async () => {
  const [owner, fan] = [await athlete('reservada', { is_private: true }), await api.user('fan5')];
  assert.equal((await like(fan, owner)).status, 404);
  assert.equal((await comment(fan, owner, 'hola')).status, 404);
  assert.equal((await comment(owner, owner, 'nota para mí')).status, 200);
  const { summary_id: summaryId } = await post(owner, owner);
  const read = async (as) => (await api.call('GET', `/feed/comments/${summaryId}`, { as })).json.map(c => c.content);
  assert.deepEqual(await read(owner), ['nota para mí']);
  assert.deepEqual(await read(fan), []);
});

test('una petición mal formada da 400, no 500', opts, async () => {
  const [author, fan] = [await athlete('autor6'), await api.user('fan6')];
  const calls = {
    'fecha del me gusta': like(fan, author, 'ayer'),
    'fecha imposible': like(fan, author, '2026-02-31'),
    'sin destinatario': api.call('POST', '/feed/like', { as: fan, body: {} }),
    'comentario que no es texto': comment(fan, author, { a: 1 }),
    'comentario vacío': comment(fan, author, '   '),
    'comentario eterno': comment(fan, author, 'a'.repeat(1001)),
    'publicación que no es un número': api.call('GET', '/feed/comments/abc'),
    'título eterno': api.call('PUT', '/feed/summary', { as: author, body: { title: 'a'.repeat(256) } }),
    'fecha del título': api.call('PUT', '/feed/summary', { as: author, body: { date: 'hoy', title: 'x' } }),
  };
  for (const [name, call] of Object.entries(calls)) assert.equal((await call).status, 400, name);
});

test('un aviso puede abrir un entreno antiguo, y uno privado solo lo abre su dueño', opts, async () => {
  const id = await athlete('veterana', { date: '2024-03-05' });
  for (const day of ['2024-03-06', '2024-03-07']) {
    await api.query(`INSERT INTO reps (user_id, date, count, exercise_type) VALUES ($1, $2, 5, 'pullups')`, [id, day]);
  }
  const open = async (as) => (await api.call('GET', `/feed/feed?user=${id}&date=2024-03-05`, { as })).json.map(p => p.date.slice(0, 10));
  assert.deepEqual(await open(), ['2024-03-05']);
  assert.equal((await api.call('GET', `/feed/feed?user=${id}&date=ayer`)).json.length, 3, 'una fecha rota no filtra');

  await api.query('UPDATE users SET is_private = TRUE WHERE id = $1', [id]);
  assert.deepEqual(await open(), []);
  assert.deepEqual(await open(id), ['2024-03-05']);
});

test('las medallas del feed son los tres mejores puestos de cada persona', opts, async () => {
  const id = await api.user('medallista');
  for (const [slug, count] of [['prueba_a', 10], ['prueba_b', 20], ['prueba_c', 30], ['prueba_d', 40]]) {
    await api.query('INSERT INTO reps (user_id, date, count, exercise_type) VALUES ($1, CURRENT_DATE, $2, $3)', [id, count, slug]);
  }
  await athlete('sin_medallas', { count: 1 });
  const rival = await api.user('rival_medallista');
  await api.query(`INSERT INTO reps (user_id, date, count, exercise_type) VALUES ($1, CURRENT_DATE, 99, 'prueba_a')`, [rival]);

  const { json } = await api.call('GET', `/feed-ranks/feed?user=${id}`);
  assert.deepEqual(json[0].exercise_ranks, ['prueba_b', 'prueba_c', 'prueba_d'].map(slug => ({ exercise_type: slug, rank: 1 })));
});

test('el rival de la semana es quien va justo por delante, aunque haya empates', opts, async () => {
  const me = await athlete('perseguidora', { count: 90_000 });
  await athlete('empate1', { count: 95_000 });
  await athlete('empate2', { count: 95_000 });
  const { json: { rivalry } } = await api.call('GET', '/feed/stats', { as: me });
  assert.equal(rivalry.repsDiff, 5000);
  assert.match(rivalry.rivalName, /^empate[12]$/);
  assert.equal(rivalry.myRank, rivalry.rivalRank + 2);
});

test('la semana de la rivalidad empieza el lunes, como la del ranking', opts, async () => {
  const { rows: [{ sunday }] } = await api.query(`SELECT TO_CHAR(date_trunc('week', CURRENT_DATE) - INTERVAL '1 day', 'YYYY-MM-DD') AS sunday`);
  const me = await athlete('dominguera', { count: 80_000, date: sunday });
  const { json: { rivalry } } = await api.call('GET', '/feed/stats', { as: me });
  assert.equal(rivalry?.myWeeklyReps ?? 0, 0);
});

test('en el feed, un jefe caído no delata a los perfiles privados', opts, async () => {
  const [killer, second] = [await athlete('Matajefes Oculto', { is_private: true }), await athlete('visible')];
  const { rows: [boss] } = await api.query(
    `INSERT INTO boss_fights (name, total_hp, current_hp, status, start_date, end_date)
     VALUES ('Jefe del feed', 10, 0, 'defeated', NOW(), NOW()) RETURNING id`);
  // Publicación antigua: guardaba nombres reales. El perfil se hizo privado después.
  await api.query(
    `INSERT INTO boss_kill_posts (boss_fight_id, boss_name, killer_user_id, killer_name, top3) VALUES ($1, 'Jefe del feed', $2, 'Matajefes Oculto', $3)`,
    [boss.id, killer, JSON.stringify([
      { id: killer, name: 'Matajefes Oculto', avatar_url: '/secreto.webp', damage_dealt: 9 },
      { id: second, name: 'visible', avatar_url: '', damage_dealt: 1 },
    ])]);
  try {
    const { json, text } = await api.call('GET', '/feed/feed');
    const card = json.find(p => p.post_type === 'boss_kill' && p.pvp_data.boss_fight_id === boss.id);
    assert.equal(card.pvp_data.killer_name, 'Atleta Anónimo');
    assert.deepEqual(card.pvp_data.top3.map(p => p.name), ['Atleta Anónimo', 'visible']);
    assert.deepEqual(card.pvp_data.top3.map(p => p.damage_dealt), [9, 1]);
    for (const secret of [killer, 'Matajefes Oculto', '/secreto.webp']) assert.ok(!text.includes(secret), secret);
  } finally {
    await api.query('DELETE FROM boss_fights WHERE id = $1', [boss.id]);
  }
});
