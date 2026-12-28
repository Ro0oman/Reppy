// Todos los avisos que manda el servidor, provocados de verdad: cada persona los recibe en su idioma,
// y en español si no consta ninguno. Solo corre contra una BD en localhost.
import { test, before, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import webpush from 'web-push';
import { HAS_DB, startApi } from './helpers/api.mjs';
import { notificationTexts } from '../utils/notificationTexts.js';

const vapid = webpush.generateVAPIDKeys();
Object.assign(process.env, { VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey });
const pushed = [];
webpush.sendNotification = async ({ endpoint }, body) => { pushed.push({ to: endpoint.split('/').pop(), ...JSON.parse(body) }); };

const opts = { skip: !HAS_DB, timeout: 30000 };
const PUSH_ONLY = ['BOSS_KILL', 'STREAK_REMINDER', 'RIVAL_OVERTAKE', 'REFERRAL_REMINDER', 'WINBACK'];
const run = Date.now().toString(36);
const newcomers = [];
let api, jobs, ana, campaignId, npcId, counter = 0;

const one = async (sql, params) => (await api.query(sql, params)).rows[0];
const post = async (path, as, body) => {
  const answer = await api.call('POST', path, { as, body });
  assert.ok(answer.status < 300, `${path} → ${answer.status} ${answer.text}`);
  return answer.json;
};
/** `count` dominadas de hace `daysAgo` días. */
const train = (id, daysAgo = 0, count = 10) => api.query(
  `INSERT INTO reps (user_id, count, exercise_type, date) VALUES ($1, $2, 'pullups', CURRENT_DATE - $3::int)`, [id, count, daysAgo]);
const today = async () => (await one('SELECT CURRENT_DATE AS day')).day;
const fallenBoss = () => one(
  `INSERT INTO boss_fights (name, total_hp, current_hp, status, order_index, start_date, end_date)
   VALUES ($1, 100, 0, 'defeated', -1000, NOW(), NOW()) RETURNING *`, [`Jefe ${run}`]);
/** Una misión de campaña aceptada: 5 repeticiones, con plazo o sin él. */
const quest = async (userId, name, deadline = null) => {
  const { id: runId } = await one('INSERT INTO campaign_runs (user_id, campaign_id) VALUES ($1, $2) RETURNING id', [userId, campaignId]);
  const { id } = await one(
    `INSERT INTO npc_quests (npc_id, slug, name, objective) VALUES ($1, $2, $3, '{"type":"reps","count":5}') RETURNING id`,
    [npcId, `q_${run}_${++counter}`, name]);
  await api.query(`INSERT INTO user_npc_quests (run_id, quest_id, status, deadline_at) VALUES ($1, $2, 'accepted', $3)`, [runId, id, deadline]);
};

/**
 * Hace pasar lo mismo (`cause`) a tres personas que solo se distinguen en el idioma, y `job` una vez
 * al final. Comprueba lo que le llega a cada una al móvil y a la campana.
 *
 * @param {object} vars  los datos que tiene que llevar la frase
 */
async function check(type, vars, cause, { actor, job, columns } = {}) {
  const texts = notificationTexts(type, vars);
  const people = [];
  for (const locale of ['en', 'es', null]) {
    const id = await api.user(`lee${++counter}`, { name: 'Eva', locale, ...columns });
    await api.query('INSERT INTO push_subscriptions (user_id, subscription_json) VALUES ($1, $2)', [id, { endpoint: `https://push.test/${id}` }]);
    people.push({ id, locale });
  }
  for (const { id } of people) await cause?.(id);
  await job?.();

  for (const { id, locale } of people) {
    const isMine = (message) => message.to === id && message.data.type === type;
    for (let i = 0; i < 60 && !pushed.some(isMine); i++) await new Promise(r => setTimeout(r, 25)); // el push no se espera

    const lang = locale ?? 'es';
    const { title, body } = texts[lang];
    assert.deepEqual(
      pushed.filter(isMine).map((message) => [message.lang, message.title, message.body]),
      [[lang, title, actor ? `${actor} ${body}` : body]], `${type}, idioma ${locale}`);

    const bell = (await api.call('GET', '/notifications', { as: id })).json.filter((notification) => notification.type === type);
    assert.deepEqual(
      bell.map(({ content, content_en: en }) => [content, en]),
      PUSH_ONLY.includes(type) ? [] : [[texts.es.body, texts.en.body]], `${type} en la campana`);
  }
}

before(async () => {
  if (!HAS_DB) return;
  api = await startApi({
    '/auth': 'auth.js', '/challenges': 'async_challenges.js', '/notifications': 'notifications.js',
    '/pvp': 'pvp.js', '/social': 'social.js', '/social-feed': 'social_feed.js',
  });
  jobs = Object.assign({}, ...await Promise.all([
    'bossRewards', 'campaignQuests', 'missions', 'referralReminders', 'rivalReminders', 'stats', 'streakReminders', 'winbackReminders',
  ].map((name) => import(`../utils/${name}.js`))));
  ana = await api.user('ana', { name: 'Ana' });
  ({ id: campaignId } = await one('INSERT INTO campaigns (slug) VALUES ($1) RETURNING id', [`c_${run}`]));
  ({ id: npcId } = await one('INSERT INTO npcs (campaign_id, slug) VALUES ($1, $2) RETURNING id', [campaignId, `n_${run}`]));
});
after(async () => {
  if (!HAS_DB) return;
  await api.query('DELETE FROM users WHERE id = ANY($1)', [newcomers]);
  await api.query('DELETE FROM campaigns WHERE id = $1', [campaignId]);
  await api.query('DELETE FROM boss_fights WHERE name = $1', [`Jefe ${run}`]);
  await api.query('DELETE FROM missions WHERE title_key LIKE $1', [`m_${run}%`]);
  await api.close();
});

test('el inglés distingue uno de varios, y sin nombre en inglés la misión lleva el español', () => {
  const en = (type, vars) => notificationTexts(type, vars).en.body;
  assert.equal(en('NEW_CHEST', { chests: 1 }), 'You’ve received 1 boss chest!');
  assert.equal(en('NEW_CHEST', { chests: 2 }), 'You’ve received 2 boss chests!');
  assert.match(en('RIVAL_OVERTAKE', { rival: 'Marc', reps: '1' }), /^Marc is 1 rep ahead/); // un BIGINT llega como texto
  assert.match(en('QUEST_FAILED', { quest: { es: 'La deuda' } }), /^Broken pact: La deuda\./);
});

test('me gusta, comentarios y amistades', opts, async () => {
  const actor = 'Ana';
  const date = await today();
  await check('LIKE', {}, async (id) => { await train(id); await post('/social-feed/like', ana, { userId: id, date }); }, { actor });

  const comment = (as, targetUserId) => post('/social-feed/comment', as, { targetUserId, date, content: 'hola' });
  await check('COMMENT', { isOwner: true }, async (id) => { await train(id); await comment(ana, id); }, { actor });
  await check('COMMENT', { isOwner: false }, async (id) => {
    const owner = await api.user(`autor${++counter}`);
    await train(owner);
    await comment(id, owner);
    await comment(ana, owner);
  }, { actor });

  await check('FRIEND_ADDED', {}, (id) => post('/social/add', ana, { friendId: id }), { actor });
  await check('FRIEND_ADDED', { invited: true }, async (id) => {
    const code = `L${++counter}${run}`.toUpperCase();
    await api.query('UPDATE users SET referral_code = $1 WHERE id = $2', [code, id]);
    const { user } = await post('/auth/signup', undefined, {
      name: 'Noa', email: `noa${counter}_${run}@test.local`, password: randomBytes(9).toString('hex'), referral_code: code,
    });
    newcomers.push(user.id);
  }, { actor: 'Noa' });
});

test('duelos y retos', opts, async () => {
  const actor = 'Ana';
  for (const [path, received, accepted] of [
    ['/pvp', 'PVP_CHALLENGE', 'PVP_ACCEPTED'], ['/challenges', 'CHALLENGE_RECEIVED', 'CHALLENGE_ACCEPTED'],
  ]) {
    const send = path === '/pvp' ? '/pvp/challenge' : path;
    await check(received, {}, (id) => post(send, ana, { challengedId: id }), { actor });
    await check(accepted, {}, async (id) => post(`${path}/${(await post(send, id, { challengedId: ana })).id}/accept`, ana), { actor });
  }
});

test('nivel, racha, misiones y cofres', opts, async () => {
  // 400 repeticiones hoy y 10 ayer: nivel 3 y dos días seguidos, que valen 60 monedas.
  const progress = async (id) => { await train(id, 0, 400); await train(id, 1); await jobs.recalculateUserStats(id); };
  await check('LEVEL_UP', { level: 3 }, progress);
  await check('STREAK_REWARD', { streak: 2, coins: 60 }, progress);

  await check('MISSION_COMPLETED', {}, async (id) => {
    const mission = await one(`INSERT INTO missions (title_key, goal_type, goal_value) VALUES ($1, 'reps', 5) RETURNING id`, [`m_${run}_${++counter}`]);
    await api.query('INSERT INTO user_missions (user_id, mission_id) VALUES ($1, $2)', [id, mission.id]);
    await jobs.updateMissions(id, { reps: 10 });
  });

  for (const chests of [1, 2]) {
    await check('NEW_CHEST', { chests }, async (id) => {
      for (let i = 0; i < chests; i++) {
        await api.query('INSERT INTO event_participants (boss_fight_id, user_id, damage_dealt) VALUES ($1, $2, 5)', [(await fallenBoss()).id, id]);
      }
      await jobs.autoGrantPendingChests(id);
    });
  }
});

test('la caída de un jefe, a quien lo remata y a toda la comunidad', opts, async () => {
  const boss = `Jefe ${run}`;
  await check('BOSS_DEFEATED', { boss }, async (id) => jobs.settleBossKill({ id, name: 'Eva', is_private: false }, await fallenBoss()));

  const kill = async (killer) => jobs.settleBossKill(killer, await fallenBoss());
  await check('BOSS_KILL', { boss, killer: 'Ana' }, null, { job: () => kill({ id: ana, name: 'Ana', is_private: false }) });

  const hidden = await api.user('oculta', { name: 'NombrePrivado', is_private: true });
  await check('BOSS_KILL', { boss }, null, { job: () => kill({ id: hidden, name: 'NombrePrivado', is_private: true }) });
  assert.ok(!JSON.stringify(pushed).includes('NombrePrivado'), 'un perfil privado no enseña su nombre en ningún idioma');
});

test('misiones y pactos de la campaña, con el nombre de la misión en cada idioma', opts, async () => {
  const name = { es: 'La deuda', en: 'The debt' };
  await check('QUEST_COMPLETED', {}, async (id) => {
    await quest(id, name);
    await jobs.advanceNpcQuests(id, [{ type: 'reps', value: 9 }]);
  });
  const expired = new Date(Date.now() - 1000);
  await check('QUEST_FAILED', { quest: name }, (id) => quest(id, name, expired), { job: jobs.sweepExpiredPacts });
});

test('recordatorios de racha, de rival, de invitar y de vuelta', opts, async (t) => {
  // Tantas repeticiones que nadie más de la base queda en medio.
  const rival = await api.user('rival', { name: 'Marc' });
  await train(rival, 0, 900_012);
  await check('RIVAL_OVERTAKE', { rival: 'Marc', reps: 12 }, (id) => train(id, 0, 900_000), { job: jobs.runRivalReminders });

  const lastWeek = new Date(Date.now() - 9 * 24 * 60 * 60 * 1000);
  await check('REFERRAL_REMINDER', {}, (id) => train(id, 2), { job: jobs.runReferralReminders, columns: { created_at: lastWeek } });

  for (const [days, streak] of [[3, 1], [3, 5], [7, 1], [14, 1], [14, 12]]) {
    await check('WINBACK', { name: 'Eva', days, streak, reps: 1234 }, async (id) => {
      for (let i = 0; i < streak; i++) await train(id, days + i);
    }, { job: jobs.runWinbackReminders, columns: { total_reps: 1234 } });
  }

  // El de la racha solo sale en las últimas horas del día: aquí son las ocho de la tarde.
  t.after(() => mock.timers.reset());
  await check('STREAK_REMINDER', { name: 'Eva', hours: 4, streak: 2 }, async (id) => { await train(id, 1); await train(id, 2); }, {
    job: async () => {
      mock.timers.enable({ apis: ['Date'], now: new Date().setHours(20, 0, 0, 0) });
      await jobs.runStreakReminders();
    },
  });
});
