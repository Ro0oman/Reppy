// Planes guiados: textos, publicación del día y bloqueo hasta mañana.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BACKEND, HAS_DB, readSchema, startApi } from './helpers/api.mjs';
import { blockTexts } from '../utils/guidedPlanTexts.js';

const opts = { skip: !HAS_DB, timeout: 30000 };
const run = Date.now().toString(36);
let api;

before(async () => { if (HAS_DB) api = await startApi({ '/training': 'training.js' }); });
after(async () => {
  if (!HAS_DB) return;
  await api.query('DELETE FROM training_plans WHERE slug LIKE $1', [`%${run}`]);
  await api.close();
});

const one = async (sql, params) => (await api.query(sql, params)).rows[0];

/** Un plan de serie de 3 días con un bloque de dos series. */
async function plan(name, block = {}) {
  const slug = `${name}_${run}`;
  const { id } = await one(
    `INSERT INTO training_plans (slug, title_key, description_key, goal_type, duration_days)
     VALUES ($1, 'plan_five_pullups_title', '', 'test', 3) RETURNING id`, [slug]);
  for (let day = 1; day <= 3; day++) {
    const { id: dayId } = await one(
      `INSERT INTO training_plan_days (plan_id, day_number, title_key, focus) VALUES ($1, $2, 'guided_day_density', 'test') RETURNING id`, [id, day]);
    const { title, instructions, exercise } = { title: 'Dominadas submaximas', instructions: 'Texto sin traducir', exercise: 'pullups', ...block };
    await api.query(
      `INSERT INTO training_plan_blocks (plan_day_id, order_index, block_type, title, instructions, exercise_type, target_sets, target_reps)
       VALUES ($1, 1, 'strength', $2, $3, $4, 2, 5)`, [dayId, title, instructions, exercise]);
  }
  return slug;
}
const start = async (as, planSlug) => {
  const { json: { todayWorkout: workout } } = await api.call('POST', '/training/select', { as, body: { planSlug } });
  const { json: { session } } = await api.call('POST', '/training/sessions/start', { as, body: { planDayId: workout.day.id } });
  const sets = [1, 2].map(setIndex => ({ blockId: workout.blocks[0].id, setIndex, actualReps: 5, completed: true }));
  return { workout, finish: (lang) => api.call('POST', `/training/sessions/${session.id}/complete`, { as, body: { sets, lang } }) };
};

test('todos los textos de los planes de serie están en los dos idiomas', () => {
  const source = readFileSync(join(BACKEND, 'archive', 'apply_guided_training_migration.js'), 'utf8');
  const text = String.raw`('[^']*'|\x60[^\x60]*\x60)`;
  const blocks = [...source.matchAll(new RegExp(String.raw`'(?:warmup|strength|control|volume|backoff|skill|test|finisher|density)',\s*${text},\s*${text},`, 'g'))];
  assert.ok(blocks.length > 50, `solo se han encontrado ${blocks.length} bloques`);
  const plain = (literal) => literal.slice(1, -1).replace(/\$\{[^}]*\}/g, '3');
  for (const [, title, instructions] of blocks) {
    const texts = blockTexts({ title: plain(title), instructions: plain(instructions) });
    assert.ok(texts.titleEn, `sin traducir: ${title}`);
    assert.ok(texts.instructionsEn, `sin traducir: ${instructions}`);
  }
  assert.deepEqual(blockTexts({ title: 'EMOM 12x2', instructions: null }),
    { title: 'EMOM 12 × 2', titleEn: 'EMOM 12 × 2', instructions: null, instructionsEn: null });
  assert.equal(blockTexts({ title: 'constructor', instructions: '' }).title, 'constructor');
});

test('un plan de serie llega traducido; lo que no está en la lista sale tal cual', opts, async () => {
  const { workout } = await start(await api.user('traducido'), await plan('traducido'));
  assert.deepEqual([workout.blocks[0].title, workout.blocks[0].titleEn], ['Dominadas submáximas', 'Submaximal pull-ups']);
  assert.deepEqual([workout.blocks[0].instructions, workout.blocks[0].instructionsEn], ['Texto sin traducir', null]);
});

test('el día completado se publica con su nombre y no pisa el título que ya tuviera', opts, async () => {
  const planSlug = await plan('publicado');
  const [fresh, english, titled] = [await api.user('sintitulo'), await api.user('eningles'), await api.user('contitulo')];
  await api.query(`INSERT INTO daily_summaries (user_id, date, title, description) VALUES ($1, CURRENT_DATE, 'En el parque', 'Con Ada')`, [titled]);

  const { json: first } = await (await start(fresh, planSlug)).finish();
  assert.deepEqual(first.post, { title: 'Día 1 de 3: 5 dominadas', description: null });
  const { json: translated } = await (await start(english, planSlug)).finish('en');
  assert.equal(translated.post.title, 'Day 1 of 3: 5 pull-ups');
  const { json: second } = await (await start(titled, planSlug)).finish();
  assert.deepEqual(second.post, { title: 'En el parque', description: 'Con Ada' });
});

test('una rutina propia sin descanso no descansa', opts, async () => {
  const id = await api.user('sindescanso');
  const block = { exerciseType: `casa_${run}`, targetSets: 3, targetReps: 10 };
  await api.query(`INSERT INTO exercises (slug, title_key, description_key) VALUES ($1, 'Casa', '')`, [block.exerciseType]);
  const { json: { plan: saved } } = await api.call('POST', '/training/custom-plans', { as: id, body: {
    title: 'Casa', blocks: [{ ...block, restSeconds: 0 }, { ...block, restSeconds: 45 }, block] } });
  const { json: { todayWorkout } } = await api.call('POST', '/training/select', { as: id, body: { planSlug: saved.slug } });
  assert.deepEqual(todayWorkout.blocks.map(b => b.restSeconds), [0, 45, 60]);
});

test('al terminar se dice cuándo se abre el día siguiente', opts, async () => {
  const id = await api.user('manana');
  const { finish } = await start(id, await plan('manana'));
  assert.equal((await api.call('GET', '/training/me', { as: id })).json.unlocksAt, null);
  await finish();
  const { json } = await api.call('GET', '/training/me', { as: id });
  const { midnight } = await one('SELECT (CURRENT_DATE + 1)::timestamptz AS midnight');
  assert.equal(json.completedToday, true);
  assert.equal(json.unlocksAt, midnight.toISOString());
  assert.equal(json.nextWorkoutPreview.day.dayNumber, 2);
});

test('el calentamiento del plan de flexiones vuelve a ser de flexiones', opts, async () => {
  const wrong = await plan('flexiones', { title: 'Push-up escapular', exercise: 'scapular_pulls' });
  const pull = await plan('dominadas', { title: 'Scapular pulls', exercise: 'scapular_pulls' });
  await api.query(readSchema());
  const exercises = async (slug) => (await api.query(
    `SELECT DISTINCT b.exercise_type FROM training_plan_blocks b JOIN training_plan_days d ON d.id = b.plan_day_id
     JOIN training_plans p ON p.id = d.plan_id WHERE p.slug = $1`, [slug])).rows.map(r => r.exercise_type);
  assert.deepEqual(await exercises(wrong), ['scapular_pushups']);
  assert.deepEqual(await exercises(pull), ['scapular_pulls']);
});
