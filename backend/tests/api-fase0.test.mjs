// Fase 0 (B1, B3, B4, B5, B6, B7): comportamiento de la API contra una BD real.
// Necesita Postgres en DATABASE_URL y SOLO corre contra localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import express from 'express';

const URL_DB = process.env.DATABASE_URL || '';
const HAS_DB = /@(localhost|127\.0\.0\.1)[:/]/.test(URL_DB);
const __dirname = dirname(fileURLToPath(import.meta.url));
process.env.JWT_SECRET ||= 'test-secret';

// Contraseña de prueba generada en cada ejecución (no hay secretos en el repo).
const TEST_PASSWORD = `pw-${randomUUID()}`;
let query, pool, server, base;
const stamp = Date.now();
const emailA = `fase0_a_${stamp}@test.local`;
const emailB = `fase0_b_${stamp}@test.local`;
let tokenA, tokenB, idA, idB;

const call = (method, path, { token, body } = {}) => fetch(`${base}${path}`, {
  method,
  headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  body: body ? JSON.stringify(body) : undefined,
});
const ymd = (offsetDays) => {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

before(async () => {
  if (!HAS_DB) return;
  ({ query, default: pool } = await import('../db.js'));
  await query(readFileSync(join(__dirname, '..', 'schema.sql'), 'utf8'));
  const app = express();
  app.use(express.json());
  app.use('/auth', (await import('../auth.js')).default);
  app.use('/users', (await import('../users.js')).default);
  app.use('/profile', (await import('../profile.js')).default);
  app.use('/reps', (await import('../reps.js')).default);
  server = http.createServer(app);
  await new Promise(r => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (!HAS_DB) return;
  await query('DELETE FROM users WHERE email IN ($1, $2)', [emailA, emailB]);
  await new Promise(r => server.close(r));
  await pool.end();
});

test('B3: el registro valida nombre, email y contraseña con códigos ERR_*', { skip: !HAS_DB }, async () => {
  const cases = [
    [{ name: '', email: emailA, password: TEST_PASSWORD }, 'ERR_INVALID_NAME'],
    [{ name: 'x'.repeat(51), email: emailA, password: TEST_PASSWORD }, 'ERR_INVALID_NAME'],
    [{ name: 'Ana', email: 'no-es-un-email', password: TEST_PASSWORD }, 'ERR_INVALID_EMAIL'],
    [{ name: 'Ana', email: emailA, password: 'corta' }, 'ERR_WEAK_PASSWORD'],
  ];
  for (const [body, code] of cases) {
    const res = await call('POST', '/auth/signup', { body });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).code, code);
  }
  assert.equal((await query('SELECT 1 FROM users WHERE email = $1', [emailA])).rowCount, 0);
});

test('B4: una cuenta nueva nace con has_seen_rpg_release = true', { skip: !HAS_DB }, async () => {
  for (const [name, email, set] of [['Ana', emailA, (t, i) => { tokenA = t; idA = i; }], ['Bea', emailB, (t, i) => { tokenB = t; idB = i; }]]) {
    const res = await call('POST', '/auth/signup', { body: { name, email, password: TEST_PASSWORD } });
    assert.equal(res.status, 200);
    const out = await res.json();
    set(out.token, out.user.id);
  }
  const row = (await query('SELECT has_seen_rpg_release FROM users WHERE id = $1', [idA])).rows[0];
  assert.equal(row.has_seen_rpg_release, true);
});

test('B5: /users/me y PATCH /profile no devuelven campos sensibles', { skip: !HAS_DB }, async () => {
  await query(`UPDATE users SET hevy_api_key = 'cifrada', hevy_webhook_token = 'tok' WHERE id = $1`, [idA]);
  const bad = ['password_hash', 'hevy_api_key', 'hevy_webhook_token', 'token_version'];

  const me = await (await call('GET', '/users/me', { token: tokenA })).json();
  assert.equal(me.id, idA);
  for (const f of bad) assert.ok(!(f in me), `/users/me no debe incluir ${f}`);
  assert.ok('is_admin' in me, 'el cliente necesita is_admin (B7)');

  const patched = await (await call('PATCH', '/users/profile', { token: tokenA, body: { name: 'Ana 2' } })).json();
  for (const f of bad) assert.ok(!(f in patched.user), `PATCH /profile no debe incluir ${f}`);
});

test('B6: el perfil ajeno no muestra peso, monedas ni gemas; el propio sí', { skip: !HAS_DB }, async () => {
  await query('UPDATE users SET body_weight = 70, reppy_coins = 123, reppy_gems = 7 WHERE id = $1', [idA]);
  const other = (await (await call('GET', `/profile/${idA}`, { token: tokenB })).json()).user;
  assert.equal(other.id, idA);
  for (const f of ['body_weight', 'reppy_coins', 'reppy_gems']) assert.ok(!(f in other), `perfil ajeno no debe incluir ${f}`);
  const own = (await (await call('GET', `/profile/${idA}`, { token: tokenA })).json()).user;
  assert.equal(own.reppy_coins, 123);
  assert.equal(own.reppy_gems, 7);
});

// La segunda visita sale de la caché de stats, que devolvía la fila entera de `users`:
// contraseña cifrada, email y claves de Hevy, a cualquiera y sin iniciar sesión.
test('B6: volver a ver un perfil no filtra credenciales ni pierde la racha', { skip: !HAS_DB }, async () => {
  await query(`UPDATE users SET hevy_api_key = 'cifrada', hevy_webhook_token = 'tok' WHERE id = $1`, [idA]);
  await query(`INSERT INTO reps (user_id, count, date, exercise_type) VALUES ($1, 10, $2, 'pullups')`, [idA, ymd(0)]);
  const { recalculateUserStats } = await import('../utils/stats.js');
  await recalculateUserStats(idA);

  const views = [];
  for (const token of [undefined, undefined, tokenB]) views.push(await (await call('GET', `/profile/${idA}`, { token })).json());
  for (const view of views) {
    for (const f of ['email', 'password_hash', 'hevy_api_key', 'hevy_webhook_token', 'token_version', 'body_weight', 'reppy_coins', 'reppy_gems']) {
      assert.ok(!(f in view.user), `un perfil ajeno no debe incluir ${f}`);
    }
    assert.equal(view.stats.streak, 1);
    assert.equal(view.stats.totalReps, 10);
    assert.equal(view.stats.totalVolume, 700);
    assert.ok(view.user.xp_for_next_level > 0);
  }
  assert.deepEqual(views[1], views[0]);
  await query('DELETE FROM reps WHERE user_id = $1', [idA]);
  await recalculateUserStats(idA);
});

test('dos recálculos a la vez pagan la racha y los puntos de habilidad una sola vez', { skip: !HAS_DB }, async () => {
  const { recalculateUserStats } = await import('../utils/stats.js');
  await query(`INSERT INTO reps (user_id, count, date, exercise_type) VALUES ($1, 5000, $2, 'pullups')`, [idB, ymd(0)]);
  await query(`UPDATE users SET reppy_coins = 0, last_streak_reward_date = NULL, skill_points = 0, skill_points_claimed = 1, level_chests_claimed = 1 WHERE id = $1`, [idB]);
  await query('DELETE FROM notifications WHERE user_id = $1', [idB]);

  const results = await Promise.all(Array.from({ length: 8 }, () => recalculateUserStats(idB)));
  const user = (await query('SELECT reppy_coins, skill_points, current_level FROM users WHERE id = $1', [idB])).rows[0];
  assert.ok(user.current_level > 1);
  assert.equal(user.reppy_coins, 55);                       // racha de 1 día: 50 + 5
  assert.equal(user.skill_points, user.current_level - 1);  // un punto por nivel
  assert.ok(results.every(r => r.current_level === user.current_level && r.streak === 1));
  const notes = (await query(`SELECT type, COUNT(*)::int AS n FROM notifications WHERE user_id = $1 GROUP BY type ORDER BY type`, [idB])).rows;
  assert.deepEqual(notes, [{ type: 'LEVEL_UP', n: 1 }, { type: 'STREAK_REWARD', n: 1 }]);
  await query('DELETE FROM reps WHERE user_id = $1', [idB]);
  await recalculateUserStats(idB);
});

test('B1: reps acepta hoy, ayer y mañana; rechaza fechas lejanas con 400', { skip: !HAS_DB }, async () => {
  for (const off of [-1, 0, 1]) {
    const res = await call('POST', '/reps', { token: tokenA, body: { count: 1, date: ymd(off), exercise_type: 'pullups' } });
    assert.notEqual(res.status, 400, `date ${ymd(off)} (offset ${off}) no debe dar 400`);
  }
  for (const off of [-2, 2, 30]) {
    const res = await call('POST', '/reps', { token: tokenA, body: { count: 1, date: ymd(off), exercise_type: 'pullups' } });
    assert.equal(res.status, 400, `date ${ymd(off)} (offset ${off}) debe dar 400`);
    assert.ok((await res.json()).message);
  }
});
