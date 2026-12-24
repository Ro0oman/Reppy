// Las dos ruletas: cada premio llega de verdad a la cuenta, y lo que se dibuja en la web es lo
// que reparte el servidor.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';
import { WHEELS } from '../../frontend/src/utils/wheels.js';

const opts = { skip: !HAS_DB, timeout: 30000 };
let api;
let tables;

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({ '/roulette': 'roulette.js' });
  const { ROULETTE_PRIZES, DAILY_PRIZES } = await import('../roulette.js');
  tables = { quick: ROULETTE_PRIZES, daily: DAILY_PRIZES };
}, opts);
after(async () => { await api?.close(); }, opts);

const CHEST_COLUMNS = { level: 'level_chests', boss: 'boss_chests', epic: 'epic_chests' };

/** Hace que el próximo sorteo caiga en mitad del hueco de ese premio. */
const aimAt = (prizes, prize) => {
  const start = prizes.slice(0, prizes.indexOf(prize)).reduce((total, { weight }) => total + weight, 0);
  Math.random = () => (start + prize.weight / 2) / 100;
};

test('las dos ruedas de la web tienen los premios y el tamaño de los del servidor', opts, () => {
  for (const [name, prizes] of Object.entries(tables)) {
    const weights = prizes.reduce((total, { weight }) => total + weight, 0);
    assert.ok(Math.abs(weights - 100) < 1e-9, `${name}: los pesos suman ${weights}, no 100`);
    const byId = (a, b) => a.id - b.id;
    const drawn = WHEELS[name].map(({ id, type, value, rarity, size }) => ({ id, type, value, rarity, weight: Number((size / 3.6).toFixed(6)) }));
    const real = prizes.map(({ id, type, value, rarity, weight }) => ({ id, type, value, rarity, weight }));
    assert.deepEqual(drawn.sort(byId), real.sort(byId), name);
  }
});

for (const [name, path, stamp] of [['quick', '/roulette/spin', 'last_spin_at'], ['daily', '/roulette/daily-spin', 'last_daily_spin_at']]) {
  test(`cada premio de la ruleta «${name}» llega a la cuenta`, opts, async () => {
    const id = await api.user(`gira_${name}`, { reppy_coins: 0, reppy_gems: 0 });
    // Un consumible de cada rareza, por si la BD de pruebas está vacía.
    for (const { type, rarity } of tables[name]) {
      if (type !== 'consumable') continue;
      await api.query(
        `INSERT INTO items (name, type, rarity, price, svg_key, stats) VALUES ($1, 'consumable', $2, 1, 'gi:potion', '{"multiplier": 1.5}')
         ON CONFLICT DO NOTHING`, [`Poción de prueba ${rarity}`, rarity]);
    }
    const account = async () => {
      const { rows: [user] } = await api.query('SELECT reppy_coins, reppy_gems, level_chests, boss_chests, epic_chests FROM users WHERE id = $1', [id]);
      const { rows: [bag] } = await api.query('SELECT COALESCE(SUM(quantity), 0)::int AS items FROM user_items WHERE user_id = $1', [id]);
      return { ...user, ...bag };
    };

    const random = Math.random;
    try {
      for (const prize of tables[name]) {
        await api.query(`UPDATE users SET ${stamp} = NULL WHERE id = $1`, [id]);
        const had = await account();
        aimAt(tables[name], prize);
        const { status, json } = await api.call('POST', path, { as: id });
        Math.random = random;
        assert.equal(status, 200, JSON.stringify(json));
        assert.equal(json.prize.id, prize.id);

        const expected = { ...had };
        if (prize.type === 'coins') expected.reppy_coins += prize.value;
        else if (prize.type === 'gems') expected.reppy_gems += prize.value;
        else if (prize.type === 'chest') expected[CHEST_COLUMNS[prize.rarity]] += 1;
        else expected.items += 1;
        assert.deepEqual(await account(), expected, `premio ${prize.id}`);
        assert.equal(json.new_coins, expected.reppy_coins);
        assert.equal(json.new_gems, expected.reppy_gems);
        // Para enseñar la poción hacen falta su dibujo y su efecto.
        if (prize.type === 'consumable') {
          assert.equal(json.prize.item.rarity, prize.rarity);
          assert.ok('svg_key' in json.prize.item && 'stats' in json.prize.item, 'la poción llega con dibujo y efecto');
        }
      }
    } finally {
      Math.random = random;
    }
    const again = await api.call('POST', path, { as: id });
    assert.equal(again.status, 400, 'sin esperar ni ticket no hay otro giro');
  });
}
