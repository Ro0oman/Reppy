// Lo que un extraño NO puede ver de otra persona, comprobado sobre la respuesta entera de
// cada endpoint: los datos privados llevan un valor único y no puede aparecer en ninguna.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { HAS_DB, startApi } from './helpers/api.mjs';

const SECRETS = {
  email: 'centinela_email@test.local',
  password_hash: 'centinela_password',
  hevy_api_key: 'centinela_hevy_key',
  hevy_webhook_token: 'centinela_hevy_token',
  body_weight: 83.217,
  reppy_coins: 918273,
  reppy_gems: 645546,
};
const PRIVATE_NAME = 'NombrePrivado';
let api, open, hidden, stranger, bossId;

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({
    '/profile': 'profile.js', '/leaderboard': 'leaderboard.js', '/boss': 'boss.js',
    '/social': 'social.js', '/social-feed': 'social_feed.js', '/photos': 'photos.js',
  });
  // Con la racha de hoy ya cobrada: ver el perfil la paga y cambiaría las monedas centinela.
  open = await api.user('abierto', {
    ...SECRETS, username: `abierto${Date.now()}`, total_reps: 500, last_streak_reward_date: new Date(),
  });
  hidden = await api.user('oculto', { name: PRIVATE_NAME, is_private: true, total_reps: 900 });
  stranger = await api.user('extrano');
  const boss = await api.query(
    `INSERT INTO boss_fights (name, total_hp, current_hp, status, order_index, start_date, end_date, last_hit_user_id)
     VALUES ('Jefe de privacidad', 100, 50, 'active', -1000, NOW(), NOW() + INTERVAL '1 day', $1)
     RETURNING id`, [hidden]);
  bossId = boss.rows[0].id;
  for (const id of [open, hidden]) {
    await api.query(`INSERT INTO reps (user_id, date, count, exercise_type) VALUES ($1, CURRENT_DATE, 500, 'pullups')`, [id]);
    await api.query(`INSERT INTO daily_summaries (user_id, date, title) VALUES ($1, CURRENT_DATE, 'post')`, [id]);
    await api.query('INSERT INTO event_participants (boss_fight_id, user_id, damage_dealt) VALUES ($1, $2, $3)', [bossId, id, id === hidden ? 40 : 10]);
  }
});

after(async () => {
  if (!HAS_DB) return;
  await api.query('DELETE FROM boss_fights WHERE id = $1', [bossId]);
  await api.close();
});

test('ningún endpoint público enseña datos privados', { skip: !HAS_DB }, async () => {
  const paths = [
    `/profile/${open}`, `/profile/${open}?type=all`, `/profile/${hidden}`, '/profile/top-public', `/photos/user/${open}`,
    '/leaderboard/global', '/leaderboard/global?type=all&timeframe=week',
    '/leaderboard/progress/global', '/boss/active', `/boss/history/${bossId}`,
    '/social/search?q=abierto', `/social/search?q=${PRIVATE_NAME}`, '/social-feed/feed',
  ];
  const leaks = [];
  // Dos rondas: el perfil respondía bien la primera vez y filtraba la segunda (caché).
  for (const as of [undefined, stranger]) {
    for (let round = 1; round <= 2; round++) {
      for (const path of paths) {
        const { status, text } = await api.call('GET', path, { as });
        assert.ok(status < 500, `${path} → ${status}`);
        for (const value of [...Object.values(SECRETS), PRIVATE_NAME, 'password_hash', 'token_version']) {
          if (text.includes(String(value))) leaks.push(`${path} (${as ? 'con' : 'sin'} sesión, vez ${round}): ${value}`);
        }
      }
    }
  }
  assert.deepEqual(leaks, []);
});

test('el ranking de patrimonio sí enseña las monedas', { skip: !HAS_DB }, async () => {
  const { json } = await api.call('GET', '/leaderboard/progress/global?metric=wealth');
  assert.equal(json.find(row => row.id === open).reppy_coins, SECRETS.reppy_coins);
});

test('un perfil privado participa en el boss como anónimo, pero él se ve con su nombre', { skip: !HAS_DB }, async () => {
  const seen = (await api.call('GET', `/boss/history/${bossId}`, { as: stranger })).json;
  assert.equal(seen.contributors.length, 2, 'los anónimos siguen contando como participantes');
  assert.equal(seen.contributors[0].name, 'Atleta Anónimo');
  assert.equal(seen.boss.last_hit_user_name, 'Atleta Anónimo');
  assert.equal(seen.boss.last_hit_user_id, seen.contributors[0].id, 'el «último golpe» sigue señalando su fila');

  const own = (await api.call('GET', `/boss/history/${bossId}`, { as: hidden })).json;
  assert.equal(own.boss.last_hit_user_name, PRIVATE_NAME);
});

test('el perfil de otra persona dice si ya sois amigos, la haya añadido quien la haya añadido', { skip: !HAS_DB }, async () => {
  const [ana, bea, leo] = await Promise.all(['amistad_ana', 'amistad_bea', 'amistad_leo'].map((name) => api.user(name)));
  await api.query('INSERT INTO friendships (user_id_1, user_id_2) VALUES ($1, $2)', [ana, bea]);
  const isFriend = async (as, other) => (await api.call('GET', `/profile/${other}`, { as })).json.social.is_friend;
  assert.equal(await isFriend(ana, bea), true);
  assert.equal(await isFriend(bea, ana), true);
  assert.equal(await isFriend(leo, ana), false);
  assert.equal(await isFriend(undefined, ana), false);
});
