// Prestigio destructivo: requisitos (campaña O nivel) y reset de lo no cosmético.
// El bloque de BD solo corre con DATABASE_URL (solo localhost).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { requiredLevel, prestigeEligibility, prestigeCoinMultiplier } from '../utils/prestigeRules.js';

test('el nivel requerido sube 10 por vuelta: 20, 30, 40…', () => {
  assert.deepEqual([0, 1, 2, 3].map(requiredLevel), [20, 30, 40, 50]);
});

test('se puede prestigiar por campaña completada O por nivel', () => {
  assert.equal(prestigeEligibility({ lap: 0, level: 10, campaignCompleted: true }).eligible, true);
  assert.equal(prestigeEligibility({ lap: 0, level: 20, campaignCompleted: false }).eligible, true);
  const no = prestigeEligibility({ lap: 1, level: 29, campaignCompleted: false });
  assert.equal(no.eligible, false);
  assert.equal(no.required_level, 30);
});

test('el bono de monedas crece 10 % por vuelta', () => {
  assert.equal(prestigeCoinMultiplier(0), 1);
  assert.ok(Math.abs(prestigeCoinMultiplier(3) - 1.3) < 1e-9);
});

const HAS_DB = !!process.env.DATABASE_URL;
const __dirname = dirname(fileURLToPath(import.meta.url));
let query, withTransaction, pool, prestige;
if (HAS_DB) {
  ({ query, withTransaction, default: pool } = await import('../db.js'));
  ({ prestige } = await import('../utils/campaignEngine.js'));
}
const UID = 'prestige-reset-test';
const opts = { skip: !HAS_DB && 'sin DATABASE_URL' };

before(async () => {
  if (!HAS_DB) return;
  await query(readFileSync(join(__dirname, '..', 'schema.sql'), 'utf8'));
  await query('DELETE FROM users WHERE id = $1', [UID]);
  await query(`INSERT INTO users (id, name, email, current_level, reppy_coins, reppy_gems, level_chests, epic_chests)
               VALUES ($1, 'Test', 'prestige-reset@test.local', 45, 5000, 300, 2, 3)`, [UID]);
  for (const [name, type] of [['PR sword', 'weapon'], ['PR helm', 'head'], ['PR potion', 'consumable'], ['PR frame', 'border']]) {
    await query(`INSERT INTO items (name, type) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING`, [name, type]);
    await query(`INSERT INTO user_items (user_id, item_id) SELECT $1, id FROM items WHERE name = $2 ON CONFLICT DO NOTHING`, [UID, name]);
  }
  await query(`UPDATE users SET equipped_weapon_id = (SELECT id FROM items WHERE name='PR sword'),
               equipped_head_id = (SELECT id FROM items WHERE name='PR helm'),
               equipped_border_id = (SELECT id FROM items WHERE name='PR frame') WHERE id = $1`, [UID]);
});
after(async () => { if (HAS_DB && pool) { await query('DELETE FROM users WHERE id = $1', [UID]); await pool.end(); } });

test('prestigiar borra monedas, gemas, cofres, equipo y consumibles pero no cosméticos ni nivel', opts, async () => {
  const camp = await query(`INSERT INTO campaigns (slug, status) VALUES ('prestige-reset-test', 'active')
                            ON CONFLICT (slug) DO UPDATE SET status = 'active' RETURNING id`);
  await query('DELETE FROM campaign_runs WHERE user_id = $1', [UID]);
  await query(`INSERT INTO campaign_runs (user_id, campaign_id, status) VALUES ($1, $2, 'active')`, [UID, camp.rows[0].id]);
  const res = await withTransaction((c) => prestige(c, UID));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.prestige_level, 1);
  const u = (await query('SELECT * FROM users WHERE id = $1', [UID])).rows[0];
  assert.equal(u.current_level, 45);
  assert.equal(u.reppy_coins, 0);
  assert.equal(u.reppy_gems, 50);            // solo las gemas de arranque
  assert.equal(u.level_chests + u.epic_chests, 0);
  assert.equal(u.legendary_chests, 1);
  assert.equal(u.equipped_weapon_id, null);
  assert.ok(u.equipped_border_id);            // el cosmético sigue equipado
  const names = (await query(`SELECT i.name FROM user_items ui JOIN items i ON i.id = ui.item_id WHERE ui.user_id = $1`, [UID])).rows.map((r) => r.name);
  assert.ok(names.includes('PR frame'));
  assert.ok(!names.includes('PR sword') && !names.includes('PR potion'));
  const snap = (await query('SELECT snapshot FROM prestige_snapshots WHERE user_id = $1', [UID])).rows[0].snapshot;
  assert.equal(snap.coins, 5000);
  assert.equal(snap.items.length, 3);
});

test('no se puede prestigiar sin campaña ni nivel suficiente (vuelta 1 pide nivel 30)', opts, async () => {
  await query('UPDATE users SET current_level = 29 WHERE id = $1', [UID]);
  const res = await withTransaction((c) => prestige(c, UID));
  assert.equal(res.status, 400);
});

test('la reliquia se conserva equipada y una inválida no deja nada a medias', opts, async () => {
  await query(`UPDATE users SET current_level = 30, reppy_coins = 777 WHERE id = $1`, [UID]);
  await query(`INSERT INTO user_items (user_id, item_id) SELECT $1, id FROM items WHERE name IN ('PR sword','PR helm') ON CONFLICT DO NOTHING`, [UID]);
  const bad = await withTransaction((c) => prestige(c, UID, { relicItemId: 999999 }));
  assert.equal(bad.status, 400);
  assert.equal((await query('SELECT reppy_coins FROM users WHERE id = $1', [UID])).rows[0].reppy_coins, 777);
  const sword = (await query(`SELECT id FROM items WHERE name='PR sword'`)).rows[0].id;
  const ok = await withTransaction((c) => prestige(c, UID, { relicItemId: sword }));
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.relic.item_id, sword);
  const u = (await query('SELECT * FROM users WHERE id = $1', [UID])).rows[0];
  assert.equal(u.equipped_weapon_id, sword);
  assert.equal(u.equipped_head_id, null);
  assert.equal(u.reppy_coins, 0);
});

test('prestige-status cuenta el avance de campaña de tu senda, sin NPCs ni cruces', opts, async () => {
  process.env.JWT_SECRET ||= 'test-secret';
  const { default: jwt } = await import('jsonwebtoken');
  const express = (await import('express')).default;
  const http = await import('node:http');
  const UID2 = 'prestige-status-test';
  await query('DELETE FROM users WHERE id = $1', [UID2]);
  await query(`INSERT INTO users (id, name, email, current_level) VALUES ($1, 'S', 'ps@test.local', 12)`, [UID2]);
  const camp = (await query(`INSERT INTO campaigns (slug, status) VALUES ('ps-test', 'active') ON CONFLICT (slug) DO UPDATE SET status='active' RETURNING id`)).rows[0].id;
  await query(`DELETE FROM campaign_zones WHERE campaign_id = $1`, [camp]);
  const zone = (await query(`INSERT INTO campaign_zones (campaign_id, slug) VALUES ($1, 'z1') RETURNING id`, [camp])).rows[0].id;
  const node = async (slug, type, req = '{}') => (await query(`INSERT INTO campaign_nodes (zone_id, slug, type, requires) VALUES ($1,$2,$3,$4) RETURNING id`, [zone, slug, type, req])).rows[0].id;
  const a = await node('a', 'combat'); await node('b', 'boss'); await node('npc', 'npc'); await node('x', 'crossroads');
  await node('l1', 'combat', '{"path":"light"}'); await node('d1', 'combat', '{"path":"dark"}');
  const run = (await query(`INSERT INTO campaign_runs (user_id, campaign_id, status, path) VALUES ($1,$2,'active','dark') RETURNING id`, [UID2, camp])).rows[0].id;
  await query(`INSERT INTO user_node_progress (run_id, node_id, status) VALUES ($1,$2,'cleared')`, [run, a]);
  const app = express();
  app.use('/campaign', (await import('../campaign.js')).default);
  const server = http.createServer(app); await new Promise((r) => server.listen(0, r));
  const token = jwt.sign({ id: UID2 }, process.env.JWT_SECRET);
  const res = await fetch(`http://127.0.0.1:${server.address().port}/campaign/prestige-status`, { headers: { Authorization: `Bearer ${token}` } });
  const body = await res.json();
  await new Promise((r) => server.close(r));
  await query('DELETE FROM users WHERE id = $1', [UID2]);
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.deepEqual({ cleared: body.campaign.cleared, total: body.campaign.total }, { cleared: 1, total: 3 }); // a, b, d1
  assert.equal(body.required_level, 20);
  assert.equal(body.eligible, false);
});
