// Cuánto cambia el daño con cada pieza de equipo: lo que enseñan la tienda y el inventario
// tiene que salir de la misma fórmula con la que se pega.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';

const opts = { skip: !HAS_DB, timeout: 30000 };
const run = Date.now().toString(36);
let api, nora, calculateDamage, getUserWithGear;
const items = {};

const addItem = async (key, type, stats) => {
  const { rows: [item] } = await api.query(
    `INSERT INTO items (name, description, type, rarity, price, stats) VALUES ($1, 'test', $2, 'common', 100, $3) RETURNING id`,
    [`${key} ${run}`, type, stats]);
  items[key] = item.id;
};
// Media de una serie larguísima: así el redondeo no cuenta.
const averageNow = async () => calculateDamage(await getUserWithGear(nora), 100000, 'pullups', null, true, true).avgDamage;
const inventory = async () => {
  const { status, json } = await api.call('GET', '/users/inventory', { as: nora });
  assert.equal(status, 200);
  return Object.fromEntries(Object.entries(items).map(([key, id]) => [key, json.find((row) => row.item_id === id)]));
};

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({ '/users': 'users.js', '/shop': 'shop.js', '/reps': 'reps.js' });
  ({ calculateDamage } = await import('../utils/damage.js'));
  ({ getUserWithGear } = await import('../utils/user.js'));
  await addItem('puesta', 'weapon', { str: 10 });
  await addItem('mejor', 'weapon', { str: 12, dex: 8 });
  await addItem('peor', 'weapon', { cha: 1 });
  await addItem('casco', 'head', { int: 15 });
  await addItem('pocion', 'consumable', { multiplier: 1.6, duration: 3600 });
  nora = await api.user('equipo', { str_xp: 4000, dex_xp: 900, total_xp: 9000, current_level: 5, equipped_weapon_id: items.puesta });
  await api.query('INSERT INTO user_items (user_id, item_id) SELECT $1, unnest($2::int[])', [nora, Object.values(items)]);
});
after(async () => {
  if (!HAS_DB) return;
  await api.query('UPDATE users SET equipped_weapon_id = NULL, equipped_head_id = NULL WHERE id = $1', [nora]);
  await api.query('DELETE FROM user_items WHERE user_id = $1', [nora]);
  await api.query('DELETE FROM items WHERE id = ANY($1)', [Object.values(items)]);
  await api.close();
});

test('el inventario dice cuánto cambiaría el daño con cada pieza', opts, async () => {
  const owned = await inventory();
  assert.equal(owned.puesta.damage_change, 0, 'la que llevas no cambia nada');
  assert.ok(owned.mejor.damage_change > 0, 'más fuerza y destreza es más daño');
  assert.ok(owned.peor.damage_change < 0, 'quitarse 10 de fuerza es menos daño');
  assert.ok(owned.casco.damage_change > 0, 'un hueco vacío solo puede sumar');
  assert.equal(owned.pocion.damage_change, undefined, 'las pociones no ocupan hueco');
});

test('la cifra es la que sale al ponérsela de verdad', opts, async () => {
  const { mejor, casco } = await inventory();
  const before = await averageNow();
  for (const [item, column] of [[mejor, 'equipped_weapon_id'], [casco, 'equipped_head_id']]) {
    const { rows: [{ previous }] } = await api.query(`SELECT ${column} AS previous FROM users WHERE id = $1`, [nora]);
    await api.query(`UPDATE users SET ${column} = $2 WHERE id = $1`, [nora, item.item_id]);
    const real = ((await averageNow()) / before - 1) * 100;
    await api.query(`UPDATE users SET ${column} = $2 WHERE id = $1`, [nora, previous]);
    assert.ok(Math.abs(real - item.damage_change) < 0.15, `${item.name}: anuncia ${item.damage_change} % y da ${real.toFixed(2)} %`);
  }
});

test('una poción activa no cambia la comparación', opts, async () => {
  const { mejor } = await inventory();
  assert.ok(mejor.damage_change > 0);
  const expiry = new Date(Date.now() + 3600e3).toISOString();
  await api.query('UPDATE users SET stat_buffs = $2, damage_multiplier = 3.5, damage_multiplier_expiry = $3 WHERE id = $1',
    [nora, { dex: { value: 100, expiry } }, expiry]);
  assert.equal((await inventory()).mejor.damage_change, mejor.damage_change);
  await api.query(`UPDATE users SET stat_buffs = '{}', damage_multiplier = 1, damage_multiplier_expiry = NULL WHERE id = $1`, [nora]);
});

test('las partes en que se explica el daño son las que lo forman', opts, async () => {
  const { status, json: { combatPower } } = await api.call('GET', '/reps/stats', { as: nora });
  assert.equal(status, 200);
  const { factors, base, gear, buff, total, average, critChance, critMultiplier } = combatPower;
  assert.ok(Math.abs(base + gear + buff - total) <= 2, 'base, equipo y poción suman el golpe sin crítico');
  assert.ok(average > total, 'la media cuenta los críticos');
  assert.ok(Math.abs(average - total * (1 + (critChance / 100) * (critMultiplier - 1))) / average < 0.02);
  // Lo que vale el ejercicio, multiplicado por cada atributo, y lo que la fe suma aparte.
  const product = factors.reduce((all, factor) => all * factor.multiplier, combatPower.exerciseMultiplier) + factors.find((f) => f.stat === 'fth').flat;
  assert.ok(Math.abs(product - total) / total < 0.02, `${product.toFixed(1)} frente a ${total}`);
  assert.equal(factors.find((f) => f.stat === 'str').level, (await getUserWithGear(nora)).str_lvl, 'con lo que suma el equipo');
});

test('las ofertas del día llevan la misma cifra', opts, async () => {
  const { mejor } = await inventory();
  assert.ok(mejor.damage_change > 0);
  await api.query('DELETE FROM daily_shop_items WHERE user_id = $1', [nora]);
  await api.query(
    `INSERT INTO daily_shop_items (user_id, item_id, discounted_price, discounted_gems) VALUES ($1, $2, 80, 0), ($1, $3, 80, 0)`,
    [nora, items.mejor, items.pocion]);
  await api.query(`INSERT INTO daily_shop_items (user_id, reward_type, reward_amount) VALUES ($1, 'coins', 50)`, [nora]);
  const { status, json } = await api.call('GET', '/shop/daily', { as: nora });
  assert.equal(status, 200);
  assert.equal(json.deals.find((d) => d.item_id === items.mejor).damage_change, mejor.damage_change);
  assert.equal(json.deals.find((d) => d.item_id === items.pocion).damage_change, undefined);
  assert.equal(json.deals.find((d) => d.reward_type).damage_change, undefined, 'el regalo no es equipo');
  await api.query('DELETE FROM daily_shop_items WHERE user_id = $1', [nora]);
});
