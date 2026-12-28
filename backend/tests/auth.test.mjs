// Registro, entrada con contraseña y con Google, invitaciones y cambio de contraseña.
// Solo corre contra localhost. El límite de altas es de 10 por IP: aquí se hacen menos.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { HAS_DB, startApi } from './helpers/api.mjs';

const opts = { skip: !HAS_DB, timeout: 30000 };
const run = Date.now().toString(36);
const mail = (name) => `${name}_${run}@test.local`;
let api;
const created = [];

// Google sin salir a la red: el «token» es el propio perfil en JSON.
process.env.GOOGLE_CLIENT_ID = 'test-client';
OAuth2Client.prototype.verifyIdToken = async ({ idToken }) => {
  if (!String(idToken).startsWith('{')) throw new Error('Wrong number of segments in token');
  return { getPayload: () => JSON.parse(idToken) };
};

before(async () => { if (HAS_DB) api = await startApi({ '/auth': 'auth.js', '/referral': 'referral.js', '/users': 'users.js' }); });
after(async () => {
  if (!HAS_DB) return;
  await api.query('DELETE FROM users WHERE id = ANY($1)', [created]);
  await api.close();
});

const remember = (answer) => { if (answer.json?.user) created.push(answer.json.user.id); return answer; };
const signup = async (body) => remember(await api.call('POST', '/auth/signup', { body: { name: 'Ana', password: 'contraseña1', ...body } }));
const login = (email, password = 'contraseña1') => api.call('POST', '/auth/login', { body: { email, password } });
const google = async (profile, extra = {}) =>
  remember(await api.call('POST', '/auth/google', { body: { token: typeof profile === 'string' ? profile : JSON.stringify(profile), ...extra } }));
const row = async (id) => (await api.query('SELECT * FROM users WHERE id = $1', [id])).rows[0];

test('el correo vale con cualquier mayúscula y con espacios alrededor', opts, async () => {
  const first = await signup({ name: '  Ana  ', email: `  Ana_${run}@Test.Local ` });
  assert.equal(first.status, 200, first.text);
  const saved = await row(first.json.user.id);
  assert.deepEqual([saved.name, saved.email], ['Ana', `ana_${run}@test.local`]);

  for (const typed of [`ana_${run}@test.local`, `ANA_${run}@TEST.LOCAL`, ` Ana_${run}@Test.Local `]) {
    assert.equal((await login(typed)).json.user?.id, saved.id, typed);
  }
  assert.equal((await signup({ email: `aNa_${run}@test.local` })).json.code, 'ERR_USER_EXISTS');
});

test('quien ya tenía dos cuentas que solo cambian en las mayúsculas sigue entrando en cada una', opts, async () => {
  const bcrypt = (await import('bcryptjs')).default;
  const lower = await api.user('doble', { email: `doble_${run}@test.local`, password_hash: await bcrypt.hash('minúsculas', 4) });
  const upper = await api.user('DOBLE', { email: `Doble_${run}@test.local`, password_hash: await bcrypt.hash('mayúsculas', 4) });
  assert.equal((await login(`doble_${run}@test.local`, 'minúsculas')).json.user.id, lower);
  assert.equal((await login(`Doble_${run}@test.local`, 'mayúsculas')).json.user.id, upper);
});

test('enviar el registro dos veces a la vez crea una sola cuenta y lo explica', opts, async () => {
  const answers = await Promise.all([signup({ email: mail('doble_envio') }), signup({ email: mail('doble_envio') })]);
  assert.deepEqual(answers.map(a => a.status).sort(), [200, 400]);
  assert.equal(answers.find(a => a.status === 400).json.code, 'ERR_USER_EXISTS');
});

test('un código de invitación raro no impide registrarse', opts, async () => {
  const { status, json } = await signup({ email: mail('codigo_raro'), referral_code: { a: 1 } });
  assert.equal(status, 200);
  assert.equal((await row(json.user.id)).referred_by, null);
});

test('registrarse con una invitación da 50 gemas, os hace amigos y avisa a quien invitó', opts, async () => {
  const host = await api.user('anfitriona', { referral_code: `INV${run.slice(-5).toUpperCase()}` });
  const { json } = await signup({ email: mail('invitado'), referral_code: `inv${run.slice(-5)}` });
  const guest = await row(json.user.id);
  assert.deepEqual([guest.referred_by, guest.reppy_gems], [host, 50]);
  const count = async (sql, params) => (await api.query(sql, params)).rowCount;
  assert.equal(await count('SELECT 1 FROM friendships WHERE user_id_1 = $1 AND user_id_2 = $2', [host, guest.id]), 1);
  assert.equal(await count(`SELECT 1 FROM notifications WHERE user_id = $1 AND type = 'FRIEND_ADDED'`, [host]), 1);
  assert.equal(await count(`SELECT 1 FROM gem_transactions WHERE user_id = $1 AND amount = 50`, [guest.id]), 1);
});

test('entrar sin contraseña o con algo que no es texto no es un error del servidor', opts, async () => {
  for (const body of [{}, { email: 'a@b.es' }, { email: { a: 1 }, password: 'x' }, { email: 'a@b.es', password: 5 }]) {
    assert.equal((await api.call('POST', '/auth/login', { body })).status, 400, JSON.stringify(body));
  }
  assert.equal((await api.call('POST', '/auth/signup')).status, 400);
});

test('Google: alta, vuelta a entrar y dos toques seguidos en el botón', opts, async () => {
  const profile = { sub: `g_${run}`, name: 'Gema Google', email: `Gema_${run}@Gmail.test` };
  const answers = await Promise.all([google(profile), google(profile)]);
  assert.deepEqual(answers.map(a => [a.status, a.json.user?.id]), [[200, profile.sub], [200, profile.sub]]);
  assert.equal(answers.filter(a => a.json.is_new_user).length, 1);
  assert.equal((await google(profile)).json.is_new_user, false);
  assert.equal((await google('esto-no-es-un-token')).status, 401);
});

test('Google: las altas a la vez salen bien en cualquier orden', opts, async () => {
  for (let i = 0; i < 25; i += 1) {
    const profile = { sub: `gx${i}_${run}`, name: 'Gema', email: `gx${i}_${run}@gmail.test` };
    const answers = await Promise.all([google(profile), google(profile), google(profile)]);
    assert.deepEqual(answers.map(({ status }) => status), [200, 200, 200]);
  }
});

test('al registrarse y al entrar se guarda el idioma de la app, y solo si es español o inglés', opts, async () => {
  const saved = async (id) => (await row(id)).locale;
  const { user } = (await signup({ email: mail('idioma'), locale: 'en' })).json;
  assert.deepEqual([user.locale, await saved(user.id)], ['en', 'en']);

  const enter = (locale) => api.call('POST', '/auth/login', { body: { email: mail('idioma'), password: 'contraseña1', locale } });
  for (const locale of [undefined, null, 'fr', 'EN', ['es'], { es: 1 }]) {
    const { status, json } = await enter(locale);
    assert.deepEqual([status, json.user?.locale, await saved(user.id)], [200, 'en', 'en'], `${JSON.stringify(locale)} ni impide entrar ni cambia nada`);
  }
  assert.equal((await enter('es')).json.user.locale, 'es');
  assert.equal(await saved(user.id), 'es');

  const profile = { sub: `g3_${run}`, name: 'Gema', email: `gema3_${run}@gmail.test` };
  for (const [sent, expected] of [[undefined, null], ['en', 'en'], [undefined, 'en'], ['es', 'es']]) {
    assert.equal((await google(profile, { locale: sent })).json.user.locale, expected);
    assert.equal(await saved(profile.sub), expected);
  }
  assert.equal((await google({ ...profile, sub: `g4_${run}`, email: `gema4_${run}@gmail.test` }, { locale: 'en' })).json.user.locale, 'en');
  assert.equal(await saved(`g4_${run}`), 'en');
});

test('Google con el correo de una cuenta con contraseña lo explica y no toca la cuenta', opts, async () => {
  const owner = (await signup({ email: mail('con_clave') })).json.user.id;
  const { status, json } = await google({ sub: `g2_${run}`, name: 'Otra', email: mail('CON_CLAVE') });
  assert.deepEqual([status, json.code], [409, 'ERR_EMAIL_HAS_PASSWORD']);
  assert.equal((await login(mail('con_clave'))).json.user.id, owner);
});

test('cambiar la contraseña cierra las demás sesiones y deja abierta esta', opts, async () => {
  const session = (await signup({ email: mail('cambio') })).json;
  const { id } = session.user;
  const change = (body, as = id) => api.call('POST', '/auth/change-password', { as, body });

  assert.equal((await change({ current_password: 'no es esta', new_password: 'contraseña2' })).json.code, 'ERR_WRONG_PASSWORD');
  assert.equal((await change({ current_password: 'contraseña1', new_password: 'corta' })).json.code, 'ERR_WEAK_PASSWORD');
  assert.equal((await change({ current_password: 'contraseña1', new_password: 'contraseña1' })).json.code, 'ERR_SAME_PASSWORD');
  assert.equal((await change({})).status, 400);
  const me = await api.call('GET', '/users/me', { as: id });
  assert.equal(me.status, 200, 'los fallos no cierran la sesión');
  assert.deepEqual([me.json.has_password, me.json.password_hash], [true, undefined]);

  const { status, json } = await change({ current_password: 'contraseña1', new_password: 'contraseña2' });
  assert.equal(status, 200);
  assert.equal(jwt.verify(json.token, process.env.JWT_SECRET).tv, 1);
  assert.equal((await api.call('GET', '/users/me', { as: id })).status, 401, 'un token de antes ya no vale');
  assert.equal((await login(mail('cambio'))).json.code, 'ERR_WRONG_PASSWORD');
  assert.equal((await login(mail('cambio'), 'contraseña2')).status, 200);

  const googler = await api.user('solo_google');
  assert.equal((await change({ current_password: 'x', new_password: 'contraseña2' }, googler)).json.code, 'ERR_GOOGLE_ONLY');
  assert.equal((await api.call('GET', '/users/me', { as: googler })).json.has_password, false);
});

test('dos pestañas a la vez enseñan el mismo código de invitación', opts, async () => {
  const id = await api.user('sin_codigo');
  await api.query('UPDATE users SET referral_code = NULL WHERE id = $1', [id]);
  const answers = await Promise.all(Array.from({ length: 4 }, () => api.call('GET', '/referral/stats', { as: id })));
  assert.equal(new Set(answers.map(a => a.json.referral_code)).size, 1);
  assert.equal(answers[0].json.referral_code, (await row(id)).referral_code);
});
