// Catálogo de ejercicios: favoritos y ejercicios propios. Solo corre contra una BD en localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';

const opts = { skip: !HAS_DB, timeout: 30000 };
const run = Date.now().toString(36);
let api, me, catalogue;

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({ '/exercises': 'exercises.js', '/reps': 'reps.js' });
  me = await api.user('gimnasta');
  // `is_active` a nulo no existe en la práctica, pero el catálogo solo enseña los activos.
  await api.query(
    `INSERT INTO exercises (slug, title_key, description_key, unit)
     SELECT $1 || n, 'Ejercicio ' || n, 'x', 'reps' FROM generate_series(1, 8) n`, [`fav_${run}_`]);
  catalogue = Array.from({ length: 8 }, (_, i) => `fav_${run}_${i + 1}`);
});
after(async () => {
  if (!HAS_DB) return;
  await api.query('DELETE FROM exercises WHERE slug LIKE $1 OR created_by = ANY($2)', [`%${run}%`, [me]]);
  await api.close();
});

const create = (body, as = me) => api.call('POST', '/exercises', { as, body: { unit: 'reps', difficulty_multiplier: 1, ...body } });
const favorites = async (as = me) => (await api.call('GET', '/exercises/favorites', { as })).json.map(e => e.slug);
const saveFavorites = (slugs, as = me) => api.call('PUT', '/exercises/favorites', { as, body: { slugs } });

test('se guardan hasta 7 favoritos, en su orden y sin repetir', opts, async () => {
  const seven = catalogue.slice(0, 7).reverse();
  assert.equal((await saveFavorites([...seven, seven[0]])).status, 200);
  assert.deepEqual(await favorites(), seven);
  assert.equal((await saveFavorites(catalogue)).status, 400, 'ocho son demasiados');
  assert.equal((await saveFavorites([catalogue[0], 'no_existe'])).status, 400);
  assert.equal((await saveFavorites('press_banca')).status, 400);
  assert.deepEqual(await favorites(), seven, 'un error no borra los que había');
});

test('guardar los favoritos dos veces a la vez no los duplica ni falla', opts, async () => {
  const answers = await Promise.all([saveFavorites(catalogue.slice(0, 3)), saveFavorites(catalogue.slice(2, 5))]);
  assert.deepEqual(answers.map(a => a.status), [200, 200]);
  assert.equal((await favorites()).length, 3);
});

test('un ejercicio propio no puede inventarse cuántas monedas da', opts, async () => {
  const { status, json } = await create({ title: `Dominada ${run}`, coin_multiplier: 999 });
  assert.equal(status, 201);
  assert.equal(Number(json.coin_multiplier), 1);
  assert.equal((await create({ title: `Trampa ${run}`, difficulty_multiplier: 999 })).status, 400);
  assert.ok(!('created_by' in json), 'no se enseña quién lo creó');
});

test('un nombre que ya existe usa el del catálogo en vez de crear otro igual', opts, async () => {
  const first = await create({ title: `Fondo ruso ${run}` });
  const again = await create({ title: `  fondo RUSO ${run} ` });
  assert.deepEqual([first.status, again.status], [201, 200]);
  assert.equal(again.json.slug, first.json.slug);
  // El mismo nombre medido en segundos es otro ejercicio.
  const held = await create({ title: `Fondo ruso ${run}`, unit: 'seconds' });
  assert.deepEqual([held.status, held.json.unit], [201, 'seconds']);
  assert.notEqual(held.json.slug, first.json.slug);
});

test('los datos raros se rechazan con un 400', opts, async () => {
  for (const body of [{}, { title: 'x' }, { title: { a: 1 } }, { title: 'x'.repeat(61) }, { title: '¿?¡!' },
    { title: `Vale ${run}`, unit: 'kilos' }, { title: `Vale ${run}`, difficulty_multiplier: 'mucha' }]) {
    assert.equal((await create(body)).status, 400, JSON.stringify(body));
  }
});

test('se pueden crear diez ejercicios al día', opts, async () => {
  const id = await api.user('inventora');
  const answers = [];
  for (let i = 0; i < 11; i++) answers.push((await create({ title: `Nuevo ${i} ${run}` }, id)).status);
  assert.deepEqual(answers, [...Array(10).fill(201), 429]);
});
