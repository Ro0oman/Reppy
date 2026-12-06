// Logros: definiciones coherentes y desbloqueo (BD solo con DATABASE_URL, solo localhost).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { ACHIEVEMENTS, TIER_TITLE_CSS } from '../data/achievements.js';

test('las claves y los títulos de los logros son únicos y los tiers válidos', () => {
  const keys = ACHIEVEMENTS.map((a) => a.key);
  assert.equal(new Set(keys).size, keys.length);
  const titles = ACHIEVEMENTS.filter((a) => a.title).map((a) => a.title.name);
  assert.equal(new Set(titles).size, titles.length);
  for (const a of ACHIEVEMENTS) {
    assert.ok(TIER_TITLE_CSS[a.tier], a.key);
    assert.ok(a.target > 0, a.key);
  }
});

const HAS_DB = !!process.env.DATABASE_URL;
const __dirname = dirname(fileURLToPath(import.meta.url));
let query, withTransaction, pool, evaluateAchievements;
if (HAS_DB) {
  ({ query, withTransaction, default: pool } = await import('../db.js'));
  ({ evaluateAchievements } = await import('../utils/achievements.js'));
}
const UID = 'achievements-test';
const opts = { skip: !HAS_DB && 'sin DATABASE_URL' };

before(async () => {
  if (!HAS_DB) return;
  await query(readFileSync(join(__dirname, '..', 'schema.sql'), 'utf8'));
  await query('DELETE FROM users WHERE id = $1', [UID]);
  await query(`INSERT INTO users (id, name, email, current_level, total_reps) VALUES ($1, 'Ach', 'ach@test.local', 50, 10500)`, [UID]);
  await query(`INSERT INTO items (name, type, rarity, css_value, is_exclusive) VALUES ('Incansable', 'title', 'especial', 'title-renacido-iii', TRUE)
               ON CONFLICT (name) DO UPDATE SET is_exclusive = TRUE`);
  // 8 días seguidos + 1 suelto
  for (let i = 0; i < 8; i++) await query(`INSERT INTO reps (user_id, count, date) VALUES ($1, 10, CURRENT_DATE - $2::int)`, [UID, i]);
  await query(`INSERT INTO reps (user_id, count, date) VALUES ($1, 10, CURRENT_DATE - 30)`, [UID]);
});
after(async () => { if (HAS_DB && pool) { await query('DELETE FROM users WHERE id = $1', [UID]); await pool.end(); } });

test('desbloquea los logros cumplidos (reps, nivel, racha) y no los demás', opts, async () => {
  const out = await withTransaction((c) => evaluateAchievements(c, UID));
  const got = new Set(out.newly_unlocked);
  for (const k of ['reps_100', 'reps_1000', 'reps_10000', 'level_10', 'level_25', 'level_50', 'streak_7']) assert.ok(got.has(k), k);
  for (const k of ['reps_50000', 'level_75', 'streak_30', 'prestige_1', 'friends_1']) assert.ok(!got.has(k), k);
  const streak30 = out.achievements.find((a) => a.key === 'streak_30');
  assert.equal(streak30.progress, 8);
  assert.equal(streak30.unlocked_at, null);
});

test('el título de un logro se otorga una vez y reevaluar no repite el desbloqueo', opts, async () => {
  const again = await withTransaction((c) => evaluateAchievements(c, UID));
  assert.deepEqual(again.newly_unlocked, []);
  const t = await query(`SELECT COUNT(*)::int AS n FROM user_items ui JOIN items i ON i.id = ui.item_id WHERE ui.user_id = $1 AND i.name = 'Incansable'`, [UID]);
  assert.equal(t.rows[0].n, 1);
});

test('el desbloqueo es permanente aunque se borren las reps', opts, async () => {
  await query('DELETE FROM reps WHERE user_id = $1', [UID]);
  await query('UPDATE users SET total_reps = 0 WHERE id = $1', [UID]);
  const out = await withTransaction((c) => evaluateAchievements(c, UID));
  assert.ok(out.achievements.find((a) => a.key === 'reps_10000').unlocked_at);
});
