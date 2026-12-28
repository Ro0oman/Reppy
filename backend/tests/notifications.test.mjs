// Avisos: lo que se guarda, lo que llega al móvil y qué dispositivos lo reciben. Que cada persona
// los reciba en su idioma está en notification-language.test.mjs.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import webpush from 'web-push';
import { BACKEND, HAS_DB, startApi } from './helpers/api.mjs';

const vapid = webpush.generateVAPIDKeys();
Object.assign(process.env, { VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey, VAPID_EMAIL: 'mailto:test@test.local' });

const opts = { skip: !HAS_DB, timeout: 30000 };
let api, notify, push, ana, luis, eva;
const pushed = [];
let answer = null; // error que «responde» el servicio de push

/** Alta como la que manda un navegador. */
const device = (name, extra = {}) => {
  const key = createECDH('prime256v1');
  key.generateKeys();
  return {
    endpoint: `https://fcm.googleapis.com/fcm/send/${name}`,
    expirationTime: null,
    keys: { p256dh: key.getPublicKey('base64url'), auth: randomBytes(16).toString('base64url') },
    ...extra,
  };
};
const subscribe = (as, body) => api.call('POST', '/push/subscribe', { as, body });
const devicesOf = async (id) => (await api.query(
  `SELECT subscription_json ->> 'endpoint' AS endpoint FROM push_subscriptions WHERE user_id = $1 ORDER BY id`, [id])
).rows.map(({ endpoint }) => endpoint.split('/').pop());
const notificationsOf = async (as) => (await api.call('GET', '/notifications', { as })).json;

/** Los avisos push se mandan sin esperar por ellos. */
const waitForPushes = async (count) => {
  for (let i = 0; i < 60 && pushed.length < count; i++) await new Promise(r => setTimeout(r, 25));
  await new Promise(r => setTimeout(r, 50));
  return pushed;
};

before(async () => {
  if (!HAS_DB) return;
  webpush.sendNotification = async (subscription, body, options) => {
    pushed.push({ to: subscription.endpoint.split('/').pop(), ...JSON.parse(body), options });
    if (answer) throw Object.assign(new Error('rechazado'), { statusCode: answer });
  };
  api = await startApi({ '/push': 'push.js', '/notifications': 'notifications.js' });
  notify = await import('../utils/notifications.js');
  push = await import('../utils/pushNotifications.js');
  ana = await api.user('ana', { name: 'Ana', avatar_url: '/api/images/abc' });
  luis = await api.user('luis', { name: 'Luis' });
  eva = await api.user('eva', { name: 'Eva', avatar_url: `data:image/png;base64,${'A'.repeat(5000)}` });
});
beforeEach(async () => {
  if (!HAS_DB) return;
  pushed.length = 0;
  answer = null;
  await api.query('DELETE FROM push_subscriptions WHERE user_id = ANY($1)', [[ana, luis, eva]]);
  await api.query('DELETE FROM notifications WHERE user_id = ANY($1)', [[ana, luis, eva]]);
});
after(() => HAS_DB && api.close());

test('un aviso se guarda y llega al móvil con quién, qué y adónde lleva', opts, async () => {
  await subscribe(luis, device('movil-luis'));
  await notify.createNotification(luis, 'LIKE', { actorId: ana, targetId: '2026-10-02' });

  const [saved] = await notificationsOf(luis);
  const url = `/social?date=2026-10-02&user=${luis}`;
  assert.deepEqual([saved.type, saved.actor_name, saved.is_read, saved.url], ['LIKE', 'Ana', false, url]);

  const [message] = await waitForPushes(1);
  assert.equal(message.to, 'movil-luis');
  assert.equal(message.body, 'Ana le ha dado like a tu entrenamiento');
  assert.equal(message.icon, '/api/images/abc');
  assert.deepEqual(message.data, { url, type: 'LIKE' });
  assert.equal(message.options.TTL, 86400, 'un aviso de ayer ya no se entrega');
});

test('cada tipo de aviso abre su página', opts, async () => {
  const expected = {
    COMMENT: `/social?date=7&user=${luis}&action=comment`, FRIEND_ADDED: `/profile/${ana}`,
    PVP_CHALLENGE: '/pvp/7', PVP_ACCEPTED: '/pvp/7', CHALLENGE_RECEIVED: '/social?tab=challenges', CHALLENGE_ACCEPTED: '/social?tab=challenges',
    LEVEL_UP: '/profile', NEW_CHEST: '/inventory', BOSS_DEFEATED: '/dashboard', STREAK_REWARD: '/dashboard',
    MISSION_COMPLETED: '/missions', QUEST_COMPLETED: '/campana', QUEST_FAILED: '/campana',
  };
  const social = ['COMMENT', 'FRIEND_ADDED', 'PVP_CHALLENGE', 'PVP_ACCEPTED', 'CHALLENGE_RECEIVED', 'CHALLENGE_ACCEPTED'];
  for (const type of Object.keys(expected)) {
    await notify.createNotification(luis, type, { actorId: social.includes(type) ? ana : null, targetId: 7 });
  }
  const urls = Object.fromEntries((await notificationsOf(luis)).map(({ type, url }) => [type, url]));
  assert.deepEqual(urls, expected);
});

test('todos los tipos que manda el servidor están en los dos idiomas y, los de la campana, tienen su página', async () => {
  const files = ['', 'utils/'].flatMap(dir => readdirSync(`${BACKEND}/${dir}`).filter(f => f.endsWith('.js')).map(f => `${BACKEND}/${dir}${f}`));
  const source = files.map(file => readFileSync(file, 'utf8')).join('\n');
  const used = (call) => [...new Set([...source.matchAll(call)].map(([, type]) => type))];
  const inBell = used(/createNotifications?\([^;]*?'([A-Z][A-Z_]+)'/g);
  const pushOnly = used(/sendPush\w+\([^;]*?type: '([A-Z][A-Z_]+)'/g);
  assert.ok(inBell.length >= 14 && pushOnly.length >= 5, `solo se han encontrado ${[...inBell, ...pushOnly]}`);

  const { notificationTexts } = await import('../utils/notificationTexts.js');
  for (const type of [...inBell, ...pushOnly]) {
    const { es, en } = notificationTexts(type);
    for (const part of ['title', 'body']) {
      assert.ok(es[part] && en[part] && es[part] !== en[part], `${type}: falta el ${part} en un idioma`);
      assert.doesNotMatch(en[part], /[¡¿áéíóúñ]/, `${type}: el ${part} inglés está en español`);
    }
  }
  const { notificationUrl } = await import('../utils/notifications.js');
  for (const type of inBell) {
    assert.notEqual(notificationUrl({ type, target_id: '1', target_user_id: 'x', actor_id: 'y' }), '/notifications', `${type} no está en URLS`);
  }
});

test('un hilo de comentarios avisa a cada persona con su texto, y a quien comenta no', opts, async () => {
  await notify.createNotifications('COMMENT', ana, [
    { userId: luis, vars: { isOwner: true }, targetId: '2026-10-02', targetUserId: luis },
    { userId: eva, vars: { isOwner: false }, targetId: '2026-10-02', targetUserId: luis },
    { userId: ana, targetId: '2026-10-02', targetUserId: luis },
  ]);
  const inbox = async (who) => (await notificationsOf(who)).map(({ content, target_user_id: author }) => [content, author]);
  assert.deepEqual(await inbox(luis), [['ha comentado en tu publicación', luis]]);
  assert.deepEqual(await inbox(eva), [['ha respondido en una publicación que sigues', luis]]);
  assert.deepEqual(await inbox(ana), []);
});

test('los avisos de antes, que solo se guardaron en español, siguen en la campana', opts, async () => {
  await api.query(
    `INSERT INTO notifications (user_id, type, actor_id, content, target_id, target_user_id)
     VALUES ($1, 'LIKE', $2, 'le ha dado like a tu entrenamiento', '2026-10-02', $1)`, [luis, ana]);
  const [old] = await notificationsOf(luis);
  assert.deepEqual(
    [old.actor_name, old.content, old.content_en, old.url],
    ['Ana', 'le ha dado like a tu entrenamiento', null, `/social?date=2026-10-02&user=${luis}`]);
});

test('una foto enorme no impide que llegue el aviso', opts, async () => {
  await subscribe(luis, device('movil-luis'));
  await notify.createNotification(luis, 'FRIEND_ADDED', { actorId: eva });
  const [message] = await waitForPushes(1);
  assert.equal(message.icon, undefined);
  assert.ok(JSON.stringify(message).length < 1000);
});

test('un dispositivo es de quien tiene la sesión abierta en él', opts, async () => {
  const shared = device('movil-compartido');
  assert.equal((await subscribe(ana, shared)).status, 201);
  assert.equal((await subscribe(luis, shared)).status, 201);
  assert.deepEqual([await devicesOf(ana), await devicesOf(luis)], [[], ['movil-compartido']]);

  await notify.createNotification(ana, 'NEW_CHEST', { vars: { chests: 1 } });
  await waitForPushes(1);
  assert.equal(pushed.length, 0, 'el aviso de Ana le ha llegado a Luis');
});

test('el mismo navegador dado de alta a la vez en dos cuentas queda en una', opts, async () => {
  const shared = device('carrera');
  await Promise.all([ana, luis, ana, luis].map(who => subscribe(who, shared)));
  assert.equal([...await devicesOf(ana), ...await devicesOf(luis)].length, 1);
});

test('repetir el alta en cada visita no duplica el dispositivo', opts, async () => {
  const phone = device('movil');
  await subscribe(ana, phone);
  await subscribe(ana, { ...phone, expirationTime: 1234 });
  assert.deepEqual(await devicesOf(ana), ['movil']);
});

test('se guardan los 10 dispositivos más recientes', opts, async () => {
  for (let i = 1; i <= 12; i++) await subscribe(ana, device(`d${i}`));
  assert.deepEqual(await devicesOf(ana), ['d3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'd10', 'd11', 'd12']);
});

test('una suscripción que no es de un servicio de push se rechaza', opts, async () => {
  const good = device('x');
  const bad = [
    undefined, {}, { endpoint: 'hola' }, { ...good, keys: undefined }, { ...good, keys: { p256dh: 'corta', auth: 'corta' } },
    ...['http://fcm.googleapis.com/x', 'https://localhost/x', 'https://127.0.0.1/x', 'https://[::1]/x', 'https://postgres/x',
      'https://db.internal/x', 'https://fcm.googleapis.com:5432/x', `https://a.com/${'x'.repeat(2100)}`].map(endpoint => ({ ...good, endpoint })),
  ];
  for (const body of bad) {
    const { status, json } = await subscribe(ana, body);
    assert.deepEqual([status, json], [400, { message: 'La suscripción no es válida' }], JSON.stringify(body)?.slice(0, 90));
  }
  assert.deepEqual(await devicesOf(ana), []);
});

test('al salir, ese dispositivo deja de recibir avisos aunque el alta haya cambiado', opts, async () => {
  const phone = device('movil');
  await subscribe(ana, phone);
  await subscribe(ana, device('tablet'));
  await api.call('POST', '/push/unsubscribe', { as: luis, body: phone });
  assert.deepEqual(await devicesOf(ana), ['movil', 'tablet'], 'otra persona no puede dar de baja el mío');
  await api.call('POST', '/push/unsubscribe', { as: ana, body: { ...phone, expirationTime: 99 } });
  assert.deepEqual(await devicesOf(ana), ['tablet']);
});

test('con los avisos desactivados en Ajustes no llega ninguno', opts, async () => {
  await subscribe(ana, device('movil'));
  assert.equal((await api.call('PATCH', '/push/preferences', { as: ana, body: { push_disabled: 'sí' } })).status, 400);
  await api.call('PATCH', '/push/preferences', { as: ana, body: { push_disabled: true } });
  assert.deepEqual((await api.call('GET', '/push/preferences', { as: ana })).json, { push_disabled: true });
  await push.sendPushNotification(ana, { type: 'LEVEL_UP', url: '/' });
  await push.sendPushToEveryone({ type: 'LEVEL_UP', url: '/' });
  assert.deepEqual(pushed.filter(({ to }) => to === 'movil'), []);
});

test('un dispositivo que ya no existe se borra; con un fallo pasajero, no', opts, async () => {
  await subscribe(ana, device('movil'));
  answer = 500;
  await push.sendPushNotification(ana, { type: 'LEVEL_UP', url: '/' });
  assert.deepEqual(await devicesOf(ana), ['movil']);
  answer = 410;
  await push.sendPushNotification(ana, { type: 'LEVEL_UP', url: '/' });
  assert.deepEqual(await devicesOf(ana), []);
});

test('cada cual marca como leídos solo sus avisos', opts, async () => {
  await notify.createNotification(ana, 'LEVEL_UP', { vars: { level: 2 } });
  await notify.createNotification(ana, 'NEW_CHEST', { vars: { chests: 1 } });
  const [second, first] = await notificationsOf(ana);
  assert.equal((await api.call('PUT', `/notifications/read/${first.id}`, { as: luis })).status, 404);
  assert.equal((await api.call('PUT', '/notifications/read/abc', { as: ana })).status, 404);
  assert.equal((await api.call('PUT', `/notifications/read/${first.id}`, { as: ana })).status, 200);
  assert.deepEqual((await notificationsOf(ana)).map(({ id, is_read: read }) => [id, read]), [[second.id, false], [first.id, true]]);
  assert.equal((await api.call('PUT', '/notifications/read-all', { as: ana })).status, 200);
  assert.ok((await notificationsOf(ana)).every(({ is_read: read }) => read));
});
