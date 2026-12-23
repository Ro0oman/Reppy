// Tienda: ofertas del día, compras simultáneas y consumibles. Solo corre contra localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';

const opts = { skip: !HAS_DB, timeout: 30000 };
const run = Date.now().toString(36);
let api, ticketId;
const itemIds = [];

/** Objeto de catálogo que se borra al terminar. */
const item = async (name, columns = {}) => {
  const row = { name: `${name}_${run}`, type: 'head', rarity: 'rare', price: 100, price_gems: 0, ...columns };
  const keys = Object.keys(row);
  const { rows } = await api.query(
    `INSERT INTO items (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
    Object.values(row));
  itemIds.push(rows[0].id);
  return rows[0].id;
};

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({ '/shop': 'shop.js', '/roulette': 'roulette.js' });
  for (let i = 0; i < 8; i++) await item(`casco${i}`);
  const { rows } = await api.query(
    `INSERT INTO items (name, type, price, price_gems, rarity) VALUES ('Ticket de Ruleta', 'consumable', 0, 5, 'especial')
     ON CONFLICT (name) DO UPDATE SET type = 'consumable', price = 0, price_gems = 5 RETURNING id`);
  ticketId = rows[0].id;
  itemIds.push(ticketId);
});

after(async () => {
  if (!HAS_DB) return;
  await api.query('DELETE FROM items WHERE id = ANY($1)', [itemIds]);
  await api.close();
});

const times = (n, fn) => Promise.all(Array.from({ length: n }, fn));
const balance = async (id) => (await api.query('SELECT reppy_coins AS coins, reppy_gems AS gems FROM users WHERE id = $1', [id])).rows[0];
const owned = async (id, itemId) =>
  (await api.query('SELECT quantity FROM user_items WHERE user_id = $1 AND item_id = $2', [id, itemId])).rows[0]?.quantity ?? 0;

test('abrir la tienda varias veces a la vez prepara un solo lote de ofertas', opts, async () => {
  const id = await api.user('escaparate');
  const views = await times(4, () => api.call('GET', '/shop/daily', { as: id }));
  assert.deepEqual(views.map(v => v.status), [200, 200, 200, 200]);
  const { rows } = await api.query('SELECT id, reward_type FROM daily_shop_items WHERE user_id = $1', [id]);
  assert.equal(rows.length, 6);
  assert.equal(rows.filter(r => r.reward_type).length, 1, 'un solo regalo al día');
  const ids = views.map(v => v.json.deals.map(d => d.id).sort().join());
  assert.equal(new Set(ids).size, 1, 'todas las pestañas ven las mismas ofertas');
});

test('las ofertas se renuevan al pasar 24 horas, no antes', opts, async () => {
  const id = await api.user('madrugadora');
  const deals = async () => (await api.call('GET', '/shop/daily', { as: id })).json.deals.map(d => d.id).sort().join();
  const first = await deals();
  assert.equal(await deals(), first);
  await api.query(`UPDATE daily_shop_items SET rotated_at = NOW() - INTERVAL '25 hours' WHERE user_id = $1`, [id]);
  assert.notEqual(await deals(), first);
});

test('el ticket de ruleta nunca sale en oferta: su precio depende de los comprados hoy', opts, async () => {
  const id = await api.user('tahur');
  for (let i = 0; i < 10; i++) {
    const { json } = await api.call('GET', '/shop/daily', { as: id });
    assert.ok(json.deals.every(deal => deal.item_id !== ticketId));
    await api.query(`UPDATE daily_shop_items SET rotated_at = NOW() - INTERVAL '25 hours' WHERE user_id = $1`, [id]);
  }
});

test('refrescar a la vez cobra la escalera y deja un solo lote', opts, async () => {
  const id = await api.user('impaciente', { reppy_gems: 10 });
  const results = await times(3, () => api.call('POST', '/shop/daily/refresh', { as: id }));
  assert.deepEqual(results.map(r => r.status), [200, 200, 200]);
  assert.equal((await balance(id)).gems, 10 - 1 - 2 - 3);
  const { rows } = await api.query('SELECT id FROM daily_shop_items WHERE user_id = $1', [id]);
  assert.equal(rows.length, 6);
});

test('comprar tickets de ruleta a la vez paga cada escalón de precio', opts, async () => {
  const id = await api.user('ludopata', { reppy_gems: 100 });
  const results = await times(4, () => api.call('POST', `/shop/buy/${ticketId}`, { as: id }));
  assert.deepEqual(results.map(r => r.status), [200, 200, 200, 200]);
  assert.equal((await balance(id)).gems, 100 - 5 - 10 - 20 - 40);
  assert.equal(await owned(id, ticketId), 4);
  const { json } = await api.call('GET', '/roulette/status', { as: id });
  assert.deepEqual([json.ticketCount, json.extraSpinCost], [4, 80]);
});

test('un objeto único comprado dos veces a la vez se cobra una', opts, async () => {
  const hat = await item('corona', { type: 'title', is_customizable: true, price: 300 });
  const id = await api.user('coqueta', { reppy_coins: 1000 });
  const results = await times(3, () => api.call('POST', `/shop/buy/${hat}`, { as: id }));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 400, 400]);
  assert.equal((await balance(id)).coins, 700);
  assert.equal(await owned(id, hat), 1);
});

test('un lote descuenta lo que ya tienes', opts, async () => {
  const [a, b] = [await item('pieza_a', { price: 200 }), await item('pieza_b', { price: 150 })];
  const pack = await item('lote', { type: 'bundle', price: 300, bundle_items: `${a}, ${b}` });
  const id = await api.user('coleccionista', { reppy_coins: 1000 });
  await api.query('INSERT INTO user_items (user_id, item_id) VALUES ($1, $2)', [id, a]);
  const { status, json } = await api.call('POST', `/shop/buy/${pack}`, { as: id });
  assert.deepEqual([status, json.refunded, json.remaining_coins], [200, 200, 900]);
  assert.equal(await owned(id, b), 1);
  assert.equal((await api.call('POST', `/shop/buy/${pack}`, { as: id })).status, 400, 'un lote se compra una vez');
});

test('el equipo de combate solo se compra si está en tus ofertas, con descuento', opts, async () => {
  const sword = await item('espada', { type: 'weapon', price: 500 });
  const id = await api.user('espadachina', { reppy_coins: 1000 });
  assert.equal((await api.call('POST', `/shop/buy/${sword}`, { as: id })).status, 400);
  await api.query('INSERT INTO daily_shop_items (user_id, item_id, discounted_price, discounted_gems) VALUES ($1, $2, 400, 0)', [id, sword]);
  const { status, json } = await api.call('POST', `/shop/buy/${sword}`, { as: id });
  assert.deepEqual([status, json.remaining_coins], [200, 600]);
});

test('un cosmético se vende en el catálogo aunque nadie lo marcara como personalizable', opts, async () => {
  const id = await api.user('estilosa', { reppy_coins: 500 });
  const fondo = await item('fondo', { type: 'post_background', price: 300 });
  const temporada = await item('marco', { type: 'border', price: 300, is_seasonal: true });
  const { json: catalogue } = await api.call('GET', '/shop/cosmetics', { as: id });
  assert.equal(catalogue.find(i => i.id === fondo)?.for_sale, true);
  assert.equal(catalogue.find(i => i.id === temporada)?.for_sale, false, 'los de temporada solo salen en los cofres');
  assert.ok(!catalogue.some(i => ['head', 'weapon', 'armor', 'boots'].includes(i.type)), 'el equipo va en las ofertas');

  assert.equal((await api.call('POST', `/shop/buy/${fondo}`, { as: id })).status, 200);
  assert.equal((await api.call('POST', `/shop/buy/${temporada}`, { as: id })).status, 400);
  assert.equal((await balance(id)).coins, 200);
});

test('las ofertas del día son de equipo y pociones, nunca cosméticos', opts, async () => {
  const id = await api.user('escaparatista');
  for (let i = 0; i < 6; i++) await item(`fondo_oferta${i}`, { type: 'post_background' });
  const { rotateDailyShop } = await import('../utils/shop_rotation.js');
  const seen = new Set();
  for (let i = 0; i < 15; i++) {
    await api.withTransaction((client) => rotateDailyShop(client, id));
    const { rows } = await api.query('SELECT i.type FROM daily_shop_items d JOIN items i ON i.id = d.item_id WHERE d.user_id = $1', [id]);
    rows.forEach(r => seen.add(r.type));
  }
  assert.ok(!seen.has('post_background'), `han salido: ${[...seen]}`);
});

test('la tienda anuncia lo que de verdad traen los cofres', opts, async () => {
  const id = await api.user('cofrera');
  const { CHESTS } = await import('../utils/chests.js');
  const { json: { chests } } = await api.call('GET', '/shop/daily', { as: id });
  assert.equal(chests.length, 3);
  for (const chest of chests) {
    assert.deepEqual(chest.contents, { coins: CHESTS[chest.id].coins, items: CHESTS[chest.id].items });
  }
});

test('un ticket de ruleta no se gasta como si fuera una poción', opts, async () => {
  const id = await api.user('despistada');
  await api.query('INSERT INTO user_items (user_id, item_id, quantity) VALUES ($1, $2, 1)', [id, ticketId]);
  assert.equal((await api.call('POST', `/shop/activate/${ticketId}`, { as: id })).status, 400);
  assert.equal(await owned(id, ticketId), 1);
});

test('una poción sin efectos configurados funciona igual', opts, async () => {
  const potion = await item('pocion', { type: 'consumable', stats: null });
  const id = await api.user('alquimista');
  await api.query('INSERT INTO user_items (user_id, item_id, quantity) VALUES ($1, $2, 2)', [id, potion]);
  const { status, json } = await api.call('POST', `/shop/activate/${potion}`, { as: id });
  assert.deepEqual([status, json.bonus], [200, 'Daño x1.5']);
  assert.equal(await owned(id, potion), 1);
});

test('marcar como vistos solo toca los objetos indicados y los propios', opts, async () => {
  const [id, other] = [await api.user('ordenada'), await api.user('ajena')];
  const items = [await item('visto_a'), await item('visto_b'), await item('visto_c')];
  for (const owner of [id, other]) {
    for (const itemId of items) await api.query('INSERT INTO user_items (user_id, item_id, is_new) VALUES ($1, $2, TRUE)', [owner, itemId]);
  }
  const fresh = async (owner) => (await api.query('SELECT item_id FROM user_items WHERE user_id = $1 AND is_new ORDER BY item_id', [owner])).rows.map(r => r.item_id);

  assert.equal((await api.call('POST', '/shop/mark-seen', { as: id, body: { items: items.slice(0, 2) } })).status, 200);
  assert.deepEqual(await fresh(id), [items[2]]);
  assert.equal((await api.call('POST', `/shop/mark-seen/${items[2]}`, { as: id })).status, 200, 'la forma de siempre sigue valiendo');
  assert.deepEqual(await fresh(id), []);
  assert.deepEqual(await fresh(other), items);

  for (const body of [{}, { items: 'todos' }, { items: ['x'] }]) {
    assert.equal((await api.call('POST', '/shop/mark-seen', { as: id, body })).status, 400);
  }
});

test('un id que no es un número da 400 y nunca detalles internos', opts, async () => {
  const id = await api.user('curiosa');
  const calls = [
    ['POST', '/shop/buy/abc'], ['POST', '/shop/activate/abc'], ['POST', '/shop/equip/abc?type=head'],
    ['POST', '/shop/daily/claim/abc'], ['POST', '/shop/mark-seen/abc'], ['GET', '/shop/item/abc'],
    ['GET', '/shop/bundle/99999999999/contents'],
  ];
  for (const [method, path] of calls) {
    const { status, text } = await api.call(method, path, { as: id });
    assert.equal(status, 400, path);
    assert.doesNotMatch(text, /syntax|integer|debug/i);
  }
});
