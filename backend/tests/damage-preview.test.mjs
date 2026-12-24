// Lo que la web anuncia («tu golpe medio», «≈ 1.240 de daño») frente a lo que se hace de
// verdad al registrar la serie: contra el jefe y contra el enemigo de la campaña.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';
import { calculateDamage } from '../utils/damage.js';
import { NEW_ACCOUNT_RATES, expectedDamage } from '../../frontend/src/utils/damageCalculator.js';

const opts = { skip: !HAS_DB, timeout: 30000 };
const run = Date.now().toString(36);
const push = `prueba_empuje_${run}`, legs = `prueba_pierna_${run}`, hold = `prueba_plancha_${run}`;
// Una serie larguísima: así la suerte de los críticos se promedia.
const MANY = 10000;
let api, nora, boss, campaign, savedPullups;

const log = async (exercise_type, count, added_weight = 0) => {
  const { status, json } = await api.call('POST', '/reps', { as: nora, body: { count, exercise_type, added_weight } });
  assert.equal(status, 200, JSON.stringify(json));
  return json;
};
const power = async () => (await api.call('GET', '/reps/stats', { as: nora })).json.combatPower;
const exercise = async (slug) => (await api.call('GET', '/exercises', { as: nora })).json.find((row) => row.slug === slug);
const close = (announced, real, label, tolerance = 0.04) =>
  assert.ok(Math.abs(announced / real - 1) < tolerance, `${label}: anuncia ${Math.round(announced)} y hace ${Math.round(real)}`);

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({ '/reps': 'reps.js', '/exercises': 'exercises.js', '/campaign': 'campaign.js' });
  savedPullups = (await api.query("SELECT difficulty_multiplier, stat_type FROM exercises WHERE slug = 'pullups'")).rows[0];
  // Los multiplicadores del catálogo real: una dominada vale 1.
  await api.query(
    `INSERT INTO exercises (slug, title_key, description_key, unit, difficulty_multiplier, stat_type) VALUES
       ('pullups', 'ex_pullups_std', '', 'reps', 1.0, 'str_xp'), ($1, 'Empuje', '', 'reps', 1.2, 'end_xp'),
       ($2, 'Pierna', '', 'reps', 0.8, 'vig_xp'), ($3, 'Plancha', '', 'seconds', 0.5, 'end_xp')
     ON CONFLICT (slug) DO UPDATE SET difficulty_multiplier = EXCLUDED.difficulty_multiplier, stat_type = EXCLUDED.stat_type`,
    [push, legs, hold]);
  nora = await api.user('avance', { str_xp: 4000, dex_xp: 900, fth_xp: 2000, vig_xp: 900, total_xp: 9000, current_level: 5 });
  // Un jefe que no se acaba, por delante de los demás.
  boss = (await api.query(
    `INSERT INTO boss_fights (name, total_hp, current_hp, start_date, end_date, order_index)
     VALUES ($1, 2000000000, 2000000000, NOW(), NOW() + INTERVAL '1 year', -1000) RETURNING id`, [`Saco ${run}`])).rows[0].id;
});
after(async () => {
  if (!HAS_DB) return;
  await api.query('DELETE FROM reps WHERE user_id = $1', [nora]);
  await api.query('DELETE FROM boss_fights WHERE id = $1', [boss]);
  await api.query('DELETE FROM campaigns WHERE id = $1', [campaign]);
  await api.query('DELETE FROM exercises WHERE slug = ANY($1)', [[push, legs, hold, ...(savedPullups ? [] : ['pullups'])]]);
  if (savedPullups) {
    await api.query("UPDATE exercises SET difficulty_multiplier = $1, stat_type = $2 WHERE slug = 'pullups'",
      [savedPullups.difficulty_multiplier, savedPullups.stat_type]);
  }
  await api.close();
});

test('la portada enseña lo que pega una cuenta recién creada', () => {
  const { rates } = calculateDamage({}, 1, 'pullups', null, false, true, 1);
  close(NEW_ACCOUNT_RATES.scaled, rates.scaled, 'lo que multiplica el ejercicio', 0.001);
  close(NEW_ACCOUNT_RATES.flat, rates.flat, 'lo fijo', 0.001);
});

test('«tu golpe medio» es lo que hace una dominada', opts, async () => {
  const { average } = await power();
  const { damage_dealt_this_set: real } = await log('pullups', MANY);
  close(average, real / MANY, 'dominada');
});

test('el avance del formulario acierta con cualquier ejercicio, con lastre y por tiempo', opts, async () => {
  for (const [slug, weight] of [['pullups', 0], ['pullups', 30], ['pullups', 500], [push, 0], [legs, 12.5]]) {
    const { rates } = await power(); // cada serie sube los atributos: se mira justo antes
    const announced = expectedDamage(rates, await exercise(slug), MANY, { weight });
    const { damage_dealt_this_set: real } = await log(slug, MANY, weight);
    close(announced, real, `${slug} +${weight} kg`);
  }
  // Por tiempo hay un tope de una hora (180 repeticiones): queda algo de suerte.
  for (const seconds of [3000, 9000]) {
    const { rates } = await power();
    const announced = expectedDamage(rates, await exercise(hold), seconds);
    const { damage_dealt_this_set: real } = await log(hold, seconds);
    close(announced, real, `${seconds} s`, 0.25);
  }
});

test('contra un enemigo de campaña cuentan su debilidad, su resistencia y la senda oscura', opts, async () => {
  const insert = async (sql, params) => (await api.query(`${sql} RETURNING id`, params)).rows[0].id;
  campaign = await insert("INSERT INTO campaigns (slug, status, config) VALUES ($1, 'archived', $2)",
    [`prueba_${run}`, { path: { dark: { curse_damage_multiplier: 0.75 } } }]);
  const zone = await insert("INSERT INTO campaign_zones (campaign_id, slug) VALUES ($1, 'zona')", [campaign]);
  const enemy = await insert(
    `INSERT INTO enemy_types (campaign_id, slug, family, base_hp, weakness_stat, resist_stat) VALUES ($1, $2, 'minion', 1, 'str', 'vig')`,
    [campaign, `saco_${run}`]);
  const node = await insert("INSERT INTO campaign_nodes (zone_id, slug, enemy_type_id) VALUES ($1, 'nodo', $2)", [zone, enemy]);
  const lap = await insert("INSERT INTO campaign_runs (user_id, campaign_id, path) VALUES ($1, $2, 'dark')", [nora, campaign]);
  await api.query(
    `INSERT INTO user_node_progress (run_id, node_id, status, enemy_current_hp, enemy_total_hp, kills)
     VALUES ($1, $2, 'engaged', 2000000000, 2000000000, 0)`, [lap, node]);

  // Volver a elegir el nodo no reinicia la pelea y cuenta lo mismo que /status.
  const { json: { run: _run, ...again } } = await api.call('POST', `/campaign/engage/${node}`, { as: nora });
  assert.deepEqual(again, (await api.call('GET', '/campaign/status', { as: nora })).json.engaged);

  for (const slug of ['pullups', legs, push]) { // débil, resiste, ni una cosa ni la otra
    const { json: { engaged } } = await api.call('GET', '/campaign/status', { as: nora });
    const announced = expectedDamage(engaged.rates, await exercise(slug), MANY, { enemy: engaged.enemy });
    const { campaign: { damage } } = await log(slug, MANY);
    close(announced, damage, slug);
  }
});
