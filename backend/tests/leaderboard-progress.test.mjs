// Rankings de hitos y patrimonio: orden, privacidad y alcance (BD solo en localhost).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import express from 'express';
import jwt from 'jsonwebtoken';

const HAS_DB = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL || '');
const __dirname = dirname(fileURLToPath(import.meta.url));
process.env.JWT_SECRET ||= 'test-secret';
let query, pool, server, base;
const IDS = ['lbp-a', 'lbp-b', 'lbp-c', 'lbp-priv'];

before(async () => {
  if (!HAS_DB) return;
  ({ query, default: pool } = await import('../db.js'));
  await query(readFileSync(join(__dirname, '..', 'schema.sql'), 'utf8'));
  await query('DELETE FROM users WHERE id = ANY($1)', [IDS]);
  const camp = await query(`INSERT INTO campaigns (slug, status) VALUES ('lbp-test', 'active') ON CONFLICT (slug) DO UPDATE SET status='active' RETURNING id`);
  // a: prestigio 2, nivel 30, pocas monedas · b: sin prestigio, nivel 80, muchas monedas · c: prestigio 2, nivel 50
  const rows = [['lbp-a', 30, 100, false], ['lbp-b', 80, 900000, false], ['lbp-c', 50, 500, false], ['lbp-priv', 99, 99999999, true]];
  for (const [id, lvl, coins, priv] of rows) {
    await query(`INSERT INTO users (id, name, email, current_level, reppy_coins, is_private) VALUES ($1::text, $1::text, $1::text || '@t.local', $2, $3, $4)`, [id, lvl, coins, priv]);
  }
  for (const id of ['lbp-a', 'lbp-c']) await query(`INSERT INTO campaign_runs (user_id, campaign_id, prestige_level, status) VALUES ($1, $2, 2, 'active')`, [id, camp.rows[0].id]);
  await query(`INSERT INTO user_achievements (user_id, achievement_key) VALUES ('lbp-a','reps_100'),('lbp-a','level_10')`);
  const app = express();
  app.use('/leaderboard', (await import('../leaderboard.js')).default);
  server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  if (!HAS_DB) return;
  await query('DELETE FROM users WHERE id = ANY($1)', [IDS]);
  await new Promise((r) => server.close(r));
  await pool.end();
});

const get = async (path) => (await fetch(`${base}${path}`)).json();
const mine = (rows) => rows.filter((r) => IDS.includes(r.id)).map((r) => r.id);

test('hitos: prestigio primero, luego nivel; el perfil privado no aparece', { skip: !HAS_DB }, async () => {
  const rows = await get('/leaderboard/progress/global?metric=milestones');
  assert.deepEqual(mine(rows), ['lbp-c', 'lbp-a', 'lbp-b']);
  assert.equal(rows.find((r) => r.id === 'lbp-a').achievements_count, 2);
});

test('patrimonio: ordena por monedas y oculta a los privados', { skip: !HAS_DB }, async () => {
  const rows = await get('/leaderboard/progress/global?metric=wealth');
  assert.deepEqual(mine(rows), ['lbp-b', 'lbp-c', 'lbp-a']);
});

test('una métrica desconocida cae en hitos (sin inyección en ORDER BY)', { skip: !HAS_DB }, async () => {
  const rows = await get('/leaderboard/progress/global?metric=1;DROP TABLE users');
  assert.deepEqual(mine(rows), ['lbp-c', 'lbp-a', 'lbp-b']);
});

test('cada fila trae su puesto, y quien mira sale al final aunque no llegue a la tabla', { skip: !HAS_DB }, async () => {
  const crowd = Array.from({ length: 21 }, (_, i) => `lbp-top-${i}`);
  const people = [...crowd, 'lbp-last'];
  const token = jwt.sign({ id: 'lbp-last', tv: 0 }, process.env.JWT_SECRET);
  const as = { headers: { Authorization: `Bearer ${token}` } };
  try {
    await query(`INSERT INTO users (id, name, email, reppy_coins) SELECT id, id, id || '@t.local', 90000000 - n FROM unnest($1::text[]) WITH ORDINALITY AS p(id, n)`, [crowd]);
    await query(`INSERT INTO users (id, name, email, reppy_coins) VALUES ('lbp-last', 'lbp-last', 'lbp-last@t.local', 0)`);
    await query(`INSERT INTO reps (user_id, exercise_type, count, date) SELECT id, 'pullups', CASE WHEN id = 'lbp-last' THEN 1 ELSE 9000 END, CURRENT_DATE FROM unnest($1::text[]) AS id`, [people]);

    for (const [path, value] of [['progress/global?metric=wealth', 'reppy_coins'], ['global?type=pullups&timeframe=today', 'total_reps']]) {
      const open = await get(`/leaderboard/${path}`);
      assert.equal(open.length, 20);
      assert.ok(!open.some((row) => row.id === 'lbp-last'));

      const rows = await (await fetch(`${base}/leaderboard/${path}`, as)).json();
      assert.equal(rows.length, 21);
      assert.equal(rows.at(-1).id, 'lbp-last');
      assert.ok(rows.at(-1).position > 20, `${path}: ${rows.at(-1).position}`);
      assert.equal(rows[0].position, 1);
      assert.ok(rows.every((row, i) => i === 0 || Number(row[value]) <= Number(rows[i - 1][value])));
    }
    // Con las mismas repeticiones, el mismo puesto.
    const tied = await get('/leaderboard/global?type=pullups&timeframe=today');
    assert.deepEqual([...new Set(tied.map((row) => row.position))], [1]);
  } finally {
    await query('DELETE FROM users WHERE id = ANY($1)', [people]);
  }
});
