// Quién puede escuchar cada canal en directo y qué se ve de cada persona en ellos.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';

// Claves de mentira: autorizar un canal es una firma local, no sale nada a la red.
Object.assign(process.env, { PUSHER_APP_ID: '1', PUSHER_KEY: 'clave', PUSHER_SECRET: 'secreto', PUSHER_CLUSTER: 'eu' });

const opts = { skip: !HAS_DB, timeout: 30000 };
let api, ana, luis, eva, oculto;
const sent = [];

const listen = (as, channel, socket = '123.456') =>
  api.call('POST', '/pusher/auth', { as, body: { socket_id: socket, channel_name: channel } });
const member = ({ json }) => JSON.parse(json.channel_data);

const fight = async (challenger, challenged, status) => {
  const { rows: [{ id }] } = await api.query(
    `INSERT INTO pvp_fights (challenger_id, challenged_id, status, hp1, hp2, max_hp, time_limit, started_at)
     VALUES ($1, $2, $3, 1000, 1000, 1000, 300, NOW()) RETURNING id`, [challenger, challenged, status]);
  return id;
};

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({ '/': 'realtime.js' });
  const { default: getPusher } = await import('../pusher.js');
  getPusher().trigger = async (channel, event, data) => { sent.push({ channel, event, data }); };
  ana = await api.user('ana', { name: 'Ana Directo', avatar_url: '/img/avatars/avatar_1.webp' });
  luis = await api.user('luis');
  eva = await api.user('eva');
  oculto = await api.user('oculto', { name: 'Nombre Secreto', avatar_url: '/img/avatars/avatar_2.webp', is_private: true, current_level: 33 });
});
after(() => HAS_DB && api.close());

test('en la lista de conectados cada cual sale con su nombre', opts, async () => {
  const res = await listen(ana, 'presence-global');
  assert.equal(res.status, 200);
  assert.deepEqual(member(res), {
    user_id: ana, user_info: { name: 'Ana Directo', avatar_url: '/img/avatars/avatar_1.webp', level: 1, prestige_level: 0 },
  });
});

test('un perfil privado sale con un alias que no permite saber quién es', opts, async () => {
  const first = await listen(oculto, 'presence-global');
  const again = await listen(oculto, 'presence-global', '999.111');
  assert.equal(first.status, 200);
  assert.match(member(first).user_id, /^anon-[0-9a-f]{16}$/);
  assert.equal(member(first).user_id, member(again).user_id, 'el alias no cambia entre conexiones');
  assert.deepEqual(member(first).user_info, { name: 'Atleta Anónimo', avatar_url: '', level: 1, prestige_level: 0 });
  for (const secret of [oculto, 'Nombre Secreto', 'avatar_2']) {
    assert.ok(!JSON.stringify(first.json).includes(secret), `se publica «${secret}»`);
  }
});

test('el canal de avisos de una persona solo lo escucha ella', opts, async () => {
  assert.equal((await listen(ana, `private-user-${ana}`)).status, 200);
  assert.equal((await listen(luis, `private-user-${ana}`)).status, 403);
});

test('un duelo lo siguen quienes pelean y, si es público y ha empezado, los demás', opts, async () => {
  const pending = await fight(ana, luis, 'pending');
  const active = await fight(ana, luis, 'active');
  const hidden = await fight(ana, oculto, 'active');
  const can = async (who, id) => (await listen(who, `presence-pvp-${id}`)).status;

  assert.deepEqual([await can(ana, pending), await can(luis, pending), await can(eva, pending)], [200, 200, 403]);
  assert.deepEqual([await can(ana, active), await can(eva, active)], [200, 200]);
  assert.deepEqual([await can(oculto, hidden), await can(eva, hidden)], [200, 403]);
  assert.equal(await can(ana, 2147483000), 403, 'un duelo que no existe');
  assert.equal(await can(ana, 'abc'), 403);
});

test('ningún otro canal se autoriza', opts, async () => {
  for (const channel of ['private-admin', 'presence-otra', 'private-encrypted-x', 'global-events', 'presence-pvp-', 'private-user-']) {
    assert.equal((await listen(ana, channel)).status, 403, channel);
  }
});

test('una petición mal hecha se rechaza sin errores internos', opts, async () => {
  for (const body of [undefined, {}, { socket_id: '1.1' }, { socket_id: 'x', channel_name: 'presence-global' },
    { socket_id: ['1.1'], channel_name: 'presence-global' }, { socket_id: '1.1:presence-otra', channel_name: 'presence-global' }]) {
    const { status, json } = await api.call('POST', '/pusher/auth', { as: ana, body });
    assert.deepEqual([status, json], [400, { message: 'Petición no válida' }]);
  }
  assert.equal((await listen(undefined, 'presence-global')).status, 401);
});

test('las versiones antiguas de la web pueden seguir llamando a /test/ping', opts, async () => {
  const { status, json } = await api.call('POST', '/test/ping', { as: ana, body: { userId: ana } });
  assert.deepEqual([status, json], [200, { ok: true }]);
  assert.equal(sent.length, 0, 'ya no publica a nadie en el canal de conectados');
});

test('cuando un perfil privado remata a un jefe no se publica quién ha sido', opts, async () => {
  const { settleBossKill } = await import('../utils/bossRewards.js');
  const { rows: [boss] } = await api.query(
    `INSERT INTO boss_fights (name, total_hp, current_hp, status, order_index, start_date, end_date)
     VALUES ('Jefe en directo', 100, 0, 'defeated', -2000, NOW(), NOW() + INTERVAL '1 day') RETURNING *`);
  await api.query('INSERT INTO event_participants (boss_fight_id, user_id, damage_dealt) VALUES ($1, $2, 100)', [boss.id, oculto]);
  try {
    const { rows: [user] } = await api.query('SELECT * FROM users WHERE id = $1', [oculto]);
    await settleBossKill(user, boss);
    for (let i = 0; i < 50 && !sent.some(({ event }) => event === 'boss_kill'); i++) await new Promise(r => setTimeout(r, 50));

    const publicEvents = sent.filter(({ channel }) => channel === 'global-events');
    assert.deepEqual(publicEvents.map(({ event }) => event).sort(), ['boss_damage', 'boss_kill']);
    for (const secret of [oculto, 'Nombre Secreto']) assert.ok(!JSON.stringify(publicEvents).includes(secret), `se publica «${secret}»`);

    // Con el mismo alias que en la lista de conectados, para que esa persona sepa que ha sido ella.
    const alias = member(await listen(oculto, 'presence-global')).user_id;
    const [hit, kill] = ['boss_damage', 'boss_kill'].map((name) => publicEvents.find(({ event }) => event === name).data);
    assert.deepEqual([hit.userId, kill.killerUserId], [alias, alias]);
  } finally {
    await api.query('DELETE FROM boss_fights WHERE id = $1', [boss.id]);
  }
});
