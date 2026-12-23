// Registrar, corregir y borrar series: lo que se paga, lo que se devuelve y lo que pasa
// cuando varias personas lo hacen a la vez. Solo corre contra una BD en localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';

const opts = { skip: !HAS_DB, timeout: 30000 };
const PERKS = { power: 5, coin_gain: 5, coin_flat: 5 };
const run = Date.now().toString(36);
let api, ingestHevyWorkout, recalculateUserStats, campaignId;
const bossIds = [];

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({ '/reps': 'reps.js', '/training': 'training.js', '/boss': 'boss.js' });
  ({ ingestHevyWorkout } = await import('../utils/hevyIngest.js'));
  ({ recalculateUserStats } = await import('../utils/stats.js'));
  const { rows: [campaign] } = await api.query('INSERT INTO campaigns (slug) VALUES ($1) RETURNING id', [`t_${run}`]);
  campaignId = campaign.id;
});

after(async () => {
  if (!HAS_DB) return;
  await api.query('DELETE FROM boss_fights WHERE id = ANY($1)', [bossIds]);
  await api.query('DELETE FROM campaigns WHERE id = $1', [campaignId]);
  await api.query('DELETE FROM exercises WHERE slug LIKE $1', [`%${run}`]);
  await api.query('DELETE FROM training_plans WHERE slug LIKE $1', [`%${run}`]);
  await api.close();
});

/** Con los premios diarios ya cobrados: lo que cambie en su cartera viene de las series. */
const player = (name, columns = {}) => api.user(name, {
  last_first_hit_date: new Date(), last_streak_reward_date: new Date(), reppy_coins: 1000, ...columns,
});
const prestigious = async (name) => {
  const id = await player(name, { skill_perks: PERKS });
  await api.query('INSERT INTO campaign_runs (user_id, campaign_id, prestige_level) VALUES ($1, $2, 3)', [id, campaignId]);
  return id;
};
/** Un jefe que va antes que cualquier otro que haya en la BD. */
const boss = async (hp, total = hp, name = 'Jefe de series') => {
  const { rows: [{ id }] } = await api.query(
    `INSERT INTO boss_fights (name, total_hp, current_hp, status, order_index, start_date, end_date)
     VALUES ($1, $2, $3, 'active', -1000, NOW(), NOW() + INTERVAL '1 day') RETURNING id`, [name, total, hp]);
  bossIds.push(id);
  return id;
};
const retire = (id) => api.query(`UPDATE boss_fights SET status = 'defeated', current_hp = 0 WHERE id = $1`, [id]);
const one = async (sql, params) => (await api.query(sql, params)).rows[0];
const coins = async (id) => (await one('SELECT reppy_coins FROM users WHERE id = $1', [id])).reppy_coins;
const log = (as, count = 10, body = {}) => api.call('POST', '/reps', { as, body: { count, exercise_type: 'pullups', ...body } });
const lastHits = async (bossId) => (await one(
  `SELECT COUNT(*)::int AS n FROM notifications WHERE type = 'BOSS_DEFEATED' AND user_id IN
     (SELECT user_id FROM event_participants WHERE boss_fight_id = $1)`, [bossId])).n;

test('doce personas registrando a la vez no cuelgan el servidor', opts, async () => {
  const fight = await boss(10_000_000);
  const ids = await Promise.all(Array.from({ length: 12 }, (_, i) => player(`cola${i}`)));
  const answers = await Promise.all(ids.map(id => log(id)));
  assert.deepEqual(answers.map(a => a.status), ids.map(() => 200));

  const { current_hp } = await one('SELECT current_hp FROM boss_fights WHERE id = $1', [fight]);
  const { dealt } = await one('SELECT SUM(damage_dealt)::int AS dealt FROM event_participants WHERE boss_fight_id = $1', [fight]);
  assert.equal(10_000_000 - current_hp, dealt, 'no se pierde el daño de nadie');
  await retire(fight);
});

test('borrar un registro devuelve justo lo que pagó, con mejoras y prestigio', opts, async () => {
  const id = await prestigious('mejoras');
  const first = await log(id, 100);
  // 100 dominadas = 100 monedas base; +25 % y +0,5 por repetición; ×1,3 por 3 prestigios.
  assert.equal(first.json.earnedCoins, Math.round((100 * 1.25 + 50) * 1.3));
  assert.equal(await coins(id), 1000 + first.json.earnedCoins);

  const lowered = await api.call('PUT', `/reps/${first.json.id}`, { as: id, body: { count: 40 } });
  assert.equal(lowered.json.count, 40);
  assert.equal(await coins(id), 1000 + Math.round(first.json.earnedCoins * 0.4));

  assert.equal((await api.call('DELETE', `/reps/${first.json.id}`, { as: id })).status, 200);
  assert.equal(await coins(id), 1000);
});

test('corregir la cantidad no vuelve a tirar el daño', opts, async () => {
  const fight = await boss(10_000_000);
  const id = await player('corrige', { dex_xp: 5000 });
  const { json: rep } = await log(id, 100);
  const edit = async (count) => (await api.call('PUT', `/reps/${rep.id}`, { as: id, body: { count } })).json;

  assert.equal((await edit(100)).boss_damage_dealt, rep.boss_damage_dealt, 'la misma cantidad no cambia nada');
  const half = await edit(50);
  assert.equal(half.boss_damage_dealt, Math.round(rep.boss_damage_dealt / 2));
  const raised = await edit(51);
  assert.ok(raised.boss_damage_dealt - half.boss_damage_dealt < rep.boss_damage_dealt / 10, 'subir 1 suma solo el daño de 1');

  const { current_hp } = await one('SELECT current_hp FROM boss_fights WHERE id = $1', [fight]);
  assert.equal(10_000_000 - current_hp, raised.boss_damage_dealt, 'el jefe refleja el registro corregido');
  await retire(fight);
});

test('una entrada que no vale da 400 y no guarda nada', opts, async () => {
  const id = await player('invalido');
  const bad = [
    { count: 0 }, { count: -5 }, { count: 12.5 }, { count: 'abc' }, { count: null }, { count: 100001 }, { count: [5] },
    { count: 5, exercise_type: 'no_existe' }, { count: 5, exercise_type: { a: 1 } },
    { count: 5, added_weight: -1 }, { count: 5, added_weight: 1e30 }, { count: 5, added_weight: 'x' },
    { count: 5, date: '2020-01-01' }, { count: 5, date: { a: 1 } },
  ];
  for (const body of bad) {
    const res = await api.call('POST', '/reps', { as: id, body });
    assert.equal(res.status, 400, `${JSON.stringify(body)} → ${res.status} ${res.text}`);
  }
  assert.equal((await api.call('PUT', '/reps/1', { as: id, body: { count: 50_000_000 } })).status, 400);
  assert.equal((await api.call('DELETE', '/reps/abc', { as: id })).status, 404);
  assert.equal((await api.call('GET', '/reps/heatmap?year=abc', { as: id })).status, 400);
  assert.equal((await one('SELECT COUNT(*)::int AS n FROM reps WHERE user_id = $1', [id])).n, 0);
  assert.equal(await coins(id), 1000);
});

test('el total del día por ejercicio tiene tope', opts, async () => {
  const id = await player('tope');
  assert.equal((await log(id, 99_999)).status, 200);
  const over = await log(id, 2);
  assert.equal(over.status, 400);
  assert.equal((await one('SELECT count FROM reps WHERE user_id = $1', [id])).count, 99_999);
});

test('el lastre del día es la media de las series, no el de la última', opts, async () => {
  const id = await player('lastre');
  await log(id, 10, { added_weight: 20 });
  const second = await log(id, 30, { added_weight: 0 });
  assert.equal(Number(second.json.added_weight), 5);
});

test('un ejercicio con el nombre largo se puede registrar', opts, async () => {
  const slug = `${'dominadas_con_agarre_neutro_y_pausa_de_tres_segundos_arriba'.slice(0, 60)}_${run}`;
  await api.query(`INSERT INTO exercises (slug, title_key, description_key) VALUES ($1, 'Larga', '')`, [slug]);
  const id = await player('largo');
  assert.equal((await log(id, 5, { exercise_type: slug })).status, 200);
});

test('rematar a la vez paga un solo golpe de gracia', opts, async () => {
  const fight = await boss(1, 100, 'Jefe rematado');
  const ids = await Promise.all(Array.from({ length: 6 }, (_, i) => player(`remata${i}`)));
  const answers = await Promise.all(ids.map(id => log(id, 100)));
  assert.deepEqual(answers.map(a => a.status), ids.map(() => 200));
  assert.equal(await lastHits(fight), 1);
  const row = await one('SELECT status, current_hp, last_hit_user_id FROM boss_fights WHERE id = $1', [fight]);
  assert.equal(row.status, 'defeated');
  assert.equal(row.current_hp, 0);
  assert.ok(ids.includes(row.last_hit_user_id));
  assert.equal((await one('SELECT COUNT(*)::int AS n FROM boss_kill_posts WHERE boss_fight_id = $1', [fight])).n, 1);
});

test('deshacer el golpe final no anula lo de los demás ni lo vuelve a pagar', opts, async () => {
  const fight = await boss(5, 5000, 'Jefe que revive');
  const [other, killer] = [await player('otro'), await player('deshace')];
  // La otra persona ya le había quitado 4995.
  await api.query('INSERT INTO event_participants (boss_fight_id, user_id, damage_dealt) VALUES ($1, $2, 4995)', [fight, other]);

  for (let round = 0; round < 3; round++) {
    const { json: rep } = await log(killer, 50);
    assert.equal((await one('SELECT status FROM boss_fights WHERE id = $1', [fight])).status, 'defeated');
    await api.call('DELETE', `/reps/${rep.id}`, { as: killer });
    const after = await one('SELECT status, current_hp FROM boss_fights WHERE id = $1', [fight]);
    assert.deepEqual(after, { status: 'active', current_hp: 5 }, 'vuelve a como estaba antes de su golpe');
  }
  assert.equal(await lastHits(fight), 1);
  await retire(fight);
});

test('al reiniciar los jefes nadie pierde nivel, y volver a matarlo se paga y se publica otra vez', opts, async (t) => {
  const { others } = await one('SELECT COUNT(*)::int AS others FROM boss_fights WHERE id <> ALL($1)', [bossIds]);
  if (others > 0) return t.skip('hay otros jefes en esta base de datos: el reinicio también les afectaría');

  const fight = await boss(5, 100, 'Jefe de dos vueltas');
  const id = await player('vueltas');
  await api.query('INSERT INTO event_participants (boss_fight_id, user_id, damage_dealt) VALUES ($1, $2, 2000000)', [fight, id]);
  await log(id, 50);
  await recalculateUserStats(id);
  const before = await one('SELECT fth_xp, current_level FROM users WHERE id = $1', [id]);
  assert.ok(before.fth_xp >= 40000); // 1 de XP por cada 50 de daño

  const { json } = await api.call('GET', '/boss/active', { as: id }); // no queda ninguno en pie: vuelta nueva
  assert.equal(json.boss.status, 'active');
  assert.equal(json.boss.current_hp, json.boss.total_hp);
  await recalculateUserStats(id);
  assert.deepEqual(await one('SELECT fth_xp, current_level FROM users WHERE id = $1', [id]), before);

  await api.query(`UPDATE boss_fights SET current_hp = 1 WHERE id = $1`, [fight]);
  await api.query(`UPDATE boss_fights SET status = 'defeated' WHERE id <> $1`, [fight]);
  await log(id, 50);
  assert.equal(await lastHits(fight), 2);
  assert.equal((await one('SELECT COUNT(*)::int AS n FROM boss_kill_posts WHERE boss_fight_id = $1', [fight])).n, 2);
});

/** Un plan de un ejercicio y 3 días que da 30 de XP y 40 monedas por día. */
const plan = async (slug, reps, owner = null) => {
  const { rows: [{ id }] } = await api.query(
    `INSERT INTO training_plans (slug, title_key, description_key, goal_type, duration_days, owner_user_id)
     VALUES ($1, 'Plan', '', 'test', 3, $2) RETURNING id`, [`${slug}_${run}`, owner]);
  for (let day = 1; day <= 3; day++) {
    const { rows: [{ id: dayId }] } = await api.query(
      `INSERT INTO training_plan_days (plan_id, day_number, title_key, focus, reward_xp, reward_coins)
       VALUES ($1, $2, 'Día', 'test', 30, 40) RETURNING id`, [id, day]);
    await api.query(
      `INSERT INTO training_plan_blocks (plan_day_id, order_index, block_type, title, exercise_type, target_sets, target_reps)
       VALUES ($1, 0, 'work', 'Dominadas', 'pullups', 2, $2)`, [dayId, reps]);
  }
  return `${slug}_${run}`;
};
const trainPlan = async (as, planSlug) => {
  const { json: { todayWorkout: workout } } = await api.call('POST', '/training/select', { as, body: { planSlug } });
  const { json: { session } } = await api.call('POST', '/training/sessions/start', { as, body: { planDayId: workout.day.id } });
  const sets = workout.blocks.flatMap(block => Array.from({ length: block.targetSets },
    (_, i) => ({ blockId: block.id, setIndex: i + 1, actualReps: block.targetReps, completed: true })));
  return api.call('POST', `/training/sessions/${session.id}/complete`, { as, body: { sets } });
};

test('una sesión guiada vale lo mismo que registrarlo a mano, y el premio del plan es uno al día', opts, async () => {
  const [guided, manual] = [await prestigious('guiado'), await prestigious('manual')];
  const slug = await plan('plan', 25); // 2 × 25
  const byHand = await log(manual, 50);

  const first = await trainPlan(guided, slug);
  assert.equal(first.status, 200, first.text);
  assert.equal(first.json.earnedCoins, byHand.json.earnedCoins + 40);
  assert.equal(first.json.rewardXp, 30);

  // Volver a elegir el plan quita el bloqueo del día; el premio no se repite.
  const again = await trainPlan(guided, slug);
  assert.equal(again.status, 200, again.text);
  assert.deepEqual([again.json.rewardXp, again.json.rewardCoins], [0, 0]);
  assert.equal((await one('SELECT cha_xp FROM users WHERE id = $1', [guided])).cha_xp, 30);
  assert.equal((await one('SELECT count FROM reps WHERE user_id = $1', [guided])).count, 100);
});

test('una rutina propia se puede editar después de usarla, y es privada', opts, async () => {
  const [owner, stranger] = [await player('rutina'), await player('curioso')];
  const exercise = `press_${run}`;
  await api.query(`INSERT INTO exercises (slug, title_key, description_key) VALUES ($1, 'Press', '')`, [exercise]);
  const body = { title: 'Mi rutina', blocks: [{ exerciseType: exercise, targetSets: 1, targetReps: 5 }] };
  const { json: { plan: custom } } = await api.call('POST', '/training/custom-plans', { as: owner, body });
  assert.equal((await trainPlan(owner, custom.slug)).status, 200);

  body.blocks[0].targetReps = 8;
  const edited = await api.call('PUT', `/training/custom-plans/${custom.id}`, { as: owner, body });
  assert.equal(edited.status, 200, edited.text);
  assert.equal(edited.json.plan.blocks[0].targetReps, 8);
  assert.equal((await one('SELECT total_reps FROM workout_sessions WHERE user_id = $1', [owner])).total_reps, 5, 'la sesión hecha se conserva');

  assert.equal((await api.call('POST', '/training/select', { as: stranger, body: { planSlug: custom.slug } })).status, 404);
  await api.query('DELETE FROM training_plans WHERE id = $1', [custom.id]);
});

test('Hevy: el mismo entrenamiento a la vez cuenta una vez, con las mismas reglas', opts, async () => {
  const [hevy, manual] = [await prestigious('hevy'), await prestigious('hevymano')];
  await api.query(
    `INSERT INTO hevy_exercise_map (hevy_template_id, reppy_exercise_type) VALUES ('TESTPULL', 'pullups') ON CONFLICT DO NOTHING`);
  const workout = {
    id: `w_${run}`, title: 'Espalda', start_time: new Date().toISOString(),
    exercises: [{ exercise_template_id: 'TESTPULL', title: 'Pull Up', sets: [{ type: 'warmup', reps: 9 }, { reps: 20 }, { reps: 10, weight_kg: 30 }] }],
  };
  const byHand = await log(manual, 30);
  const results = await Promise.all([1, 2, 3].map(() => ingestHevyWorkout(hevy, workout)));
  assert.equal(results.filter(r => r.imported).length, 1);

  const imported = results.find(r => r.imported);
  assert.equal(imported.totalReps, 30);
  assert.equal(imported.volumeKg, 300);
  assert.equal(imported.coins, byHand.json.earnedCoins);
  const row = await one('SELECT count, added_weight FROM reps WHERE user_id = $1', [hevy]);
  assert.equal(row.count, 30);
  assert.equal(await coins(hevy), 1000 + imported.coins);
  await api.query(`DELETE FROM hevy_exercise_map WHERE hevy_template_id = 'TESTPULL'`);
});

test('quien invitó cobra una sola vez aunque el invitado registre dos veces de golpe', opts, async () => {
  const referrer = await player('padrino');
  const invited = await player('invitado', { referred_by: referrer });
  await Promise.all([log(invited, 5), log(invited, 5), log(invited, 5)]);
  assert.equal((await one('SELECT reppy_gems FROM users WHERE id = $1', [referrer])).reppy_gems, 50);
  assert.equal((await one(`SELECT COUNT(*)::int AS n FROM gem_transactions WHERE user_id = $1`, [referrer])).n, 1);
});
