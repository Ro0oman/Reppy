// Deja una base de datos LOCAL lista para desarrollar: esquema, catálogo, campaña y un grupo de
// gente de ejemplo con entrenamientos, duelos, retos y avisos. Se puede repetir: la gente de
// ejemplo se vuelve a crear desde cero; lo demás que haya en la base no se toca.
//
//   npm run seed:dev        (desde backend/, con DATABASE_URL apuntando a localhost)
//
// Se entra con demo@reppy.local / reppy-demo
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import pool, { query, withTransaction } from '../db.js';
import { syncBossHealth } from '../utils/boss.js';
import { ensureActiveRun, engageNode } from '../utils/campaignEngine.js';
import { getLocalDateString } from '../utils/date.js';
import { applySchema } from '../utils/schema.js';
import { recalculateUserStats } from '../utils/stats.js';
import { getUserWithGear } from '../utils/user.js';

const { hostname } = new URL(process.env.DATABASE_URL || 'postgres://sin-definir');
if (!['localhost', '127.0.0.1'].includes(hostname)) {
  console.error(`Esto solo se ejecuta contra una base local, y DATABASE_URL apunta a «${hostname}».`);
  process.exit(1);
}

// ---- Catálogo ----------------------------------------------------------------------------------

const SCRIPTS = [
  'scripts/seed_base.js',
  'scripts/seed_rpg_items.js',
  'archive/diversify_consumables.js',
  'archive/add_roulette_ticket.js',
  'archive/seed_missions.js',
  'archive/apply_guided_training_migration.js',
  'archive/apply_guided_v2_migration.js',
  'scripts/seed_prestige_titles.js',
  'scripts/seed_achievement_titles.js',
  'scripts/seed_campaign.js',
];

/** Azar repetible: cada vez salen los mismos datos. */
let state = 20261223;
const random = () => {
  state = (state + 0x6D2B79F5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (min, max) => min + Math.floor(random() * (max - min + 1));
const pick = (list) => list[between(0, list.length - 1)];

const GEAR = [
  { type: 'head', stats: ['int', 'vig'], words: /Máscara|Diadema|Casco|Yelmo|Corona|Capuchón|Cofia|Cinta|Frontal|Protector/ },
  { type: 'weapon', stats: ['str', 'dex'], words: /Abanico|Arco|Azada|Escudo|Espada|Espadón|Garras|Hacha|Lanza|Maza|Kunai/ },
  { type: 'boots', stats: ['dex', 'end'], words: /Botas|Calzado|Soportes|Grebas|Pies|Polainas|Sandalias|Espinilleras/ },
  { type: 'armor', stats: ['end', 'str'], words: /./ },
];
const TIERS = [
  { rarity: 'common', points: 2, price: 300 }, { rarity: 'rare', points: 5, price: 900 },
  { rarity: 'especial', points: 9, price: 2400 }, { rarity: 'legendary', points: 16, price: 6000 },
  { rarity: 'calistenico', points: 26, price: 15000 },
];

// Los objetos de seed_base.js y seed_rpg_items.js no traen icono ni precio.
const STARTER_ICONS = {
  'Casco de Novato': 'helmet', 'Gran Yelmo de Hierro': 'heavy-helm', 'Corona del Rey Reppy': 'crown',
  'Espada de Madera': 'gladius', 'Hacha de Guerra': 'battle-axe', 'Katana de Electrum': 'sword-spin', 'Maza Calisténica': 'warhammer',
  'Túnica de Tela': 'robe', 'Harrapos de Entrenamiento': 'leather-vest', 'Cota de Malla': 'chain-mail',
  'Armadura de Placas Rúnicas': 'breastplate', 'Armadura del Dios Calisténico': 'abdominal-armor',
  'Sandalias Gastadas': 'sandal', 'Botas de Explorador': 'walking-boot', 'Botas de Hermes': 'winged-leg',
};

/** Equipo con los nombres e iconos de verdad; tipo, rareza y atributos son inventados. */
async function seedGear() {
  const items = JSON.parse(readFileSync(new URL('../data/editable_items.json', import.meta.url), 'utf8'));
  for (const { name, icon } of items) {
    const { type, stats: [main, second] } = GEAR.find(({ words }) => words.test(name));
    const { rarity, points, price } = TIERS[[0, 0, 1, 1, 1, 2, 2, 3, 3, 4][between(0, 9)]];
    // Las pociones ya existen (diversify_consumables.js): solo les falta el icono.
    await query(
      `INSERT INTO items (name, description, type, rarity, stats, price, svg_key)
       VALUES ($1, 'Forjado con sudor, magnesio y muchas dominadas.', $2, $3, $4, $5, $6)
       ON CONFLICT (name) DO UPDATE SET svg_key = COALESCE(items.svg_key, EXCLUDED.svg_key)`,
      [name, type, rarity, { [main]: points, [second]: Math.ceil(points / 2) }, price, icon]);
  }
  for (const [name, icon] of Object.entries(STARTER_ICONS)) {
    await query('UPDATE items SET svg_key = $2 WHERE name = $1 AND svg_key IS NULL', [name, `gi:${icon}`]);
  }
  for (const { rarity, price } of TIERS) {
    await query("UPDATE items SET price = $2 WHERE rarity = $1 AND price = 0 AND type IN ('head', 'weapon', 'armor', 'boots')", [rarity, price]);
  }
  await query(
    `INSERT INTO items (name, description, type, rarity, css_value, price, price_gems, is_seasonal, is_customizable)
     SELECT name, description, type, COALESCE(rarity, 'common'), css_value, price, price / 100, is_seasonal, TRUE FROM cosmetics
     ON CONFLICT (name) DO NOTHING`);
}

/** Qué atributo trabaja cada ejercicio propio: decide contra qué enemigos de la campaña pega más. */
async function setExerciseStats() {
  await query("UPDATE exercises SET stat_type = 'str_xp' WHERE slug IN ('pullups', 'dips')");
  await query("UPDATE exercises SET stat_type = 'pwr_xp' WHERE slug IN ('weighted_pullups', 'muscleups')");
}

/** Las imágenes de los jefes, de frontend/public en vez de una web externa. */
async function useLocalBossImages() {
  await query(
    `UPDATE boss_fights
     SET image_url = '/images/bosses/' || regexp_replace(lower(name), '[^a-z0-9]', '_', 'g') || '.webp'
     WHERE image_url LIKE 'http%'`);
}

/** El jefe anterior al de ahora cayó ayer: su noticia sigue en el feed. */
async function announceLastKill() {
  const top = [['demo_iria', 18450], ['demo_leo', 15220], ['demo', 12980]];
  await query(
    `INSERT INTO boss_kill_posts (boss_fight_id, boss_name, boss_image, killer_user_id, killer_name, top3, created_at)
     SELECT b.id, b.name, b.image_url, 'demo_leo', 'Leo',
            (SELECT JSONB_AGG(JSONB_BUILD_OBJECT('id', u.id, 'name', u.name, 'avatar_url', u.avatar_url, 'damage_dealt', d.damage) ORDER BY d.damage DESC)
             FROM UNNEST($1::text[], $2::int[]) AS d(id, damage) JOIN users u ON u.id = d.id),
            NOW() - INTERVAL '20 hours'
     FROM boss_fights b ORDER BY b.order_index DESC LIMIT 1`,
    [top.map(([id]) => id), top.map(([, damage]) => damage)]);
}

// ---- Gente de ejemplo --------------------------------------------------------------------------

const DAY = 24 * 60 * 60 * 1000;
const dayAgo = (n) => getLocalDateString(new Date(Date.now() - n * DAY));

// `days`: antigüedad · `rate`: probabilidad de entrenar cada día · `streak`: días seguidos hasta hoy
const PEOPLE = [
  { id: 'demo', name: 'Nora', avatar: 7, days: 120, rate: 0.8, streak: 12, level: 1.2, today: false, bio: 'De no colgarme de la barra a 12 dominadas. Hoy, una más.' },
  { id: 'demo_leo', name: 'Leo', avatar: 31, days: 110, rate: 0.75, streak: 9, level: 1.25, today: true, bio: 'Muscle-up o nada.' },
  { id: 'demo_iria', name: 'Iria', avatar: 40, days: 90, rate: 0.85, streak: 31, level: 1.1, today: true, bio: 'Un día, una serie. Sin excusas.' },
  { id: 'demo_marc', name: 'Marc', avatar: 4, days: 70, rate: 0.5, streak: 2, level: 0.9, today: true },
  { id: 'demo_ada', name: 'Ada', avatar: 9, days: 45, rate: 0.7, streak: 5, level: 0.8, today: true },
  { id: 'demo_sam', name: 'Sam', avatar: 33, days: 30, rate: 0.6, streak: 0, level: 0.6, today: false },
  { id: 'demo_noa', name: 'Noa', avatar: 11, days: 60, rate: 0.7, streak: 4, level: 1, today: true, is_private: true },
];
const EXERCISES = [
  { slug: 'pullups', base: 32, weight: true }, { slug: 'pushups', base: 60 }, { slug: 'dips', base: 40, weight: true },
  { slug: 'legs', base: 55 }, { slug: 'muscleups', base: 6 }, { slug: 'inverted_rows', base: 35 }, { slug: 'plank', base: 90 },
];
const STATS = `total_reps, current_level, total_xp`;

async function createPerson(person) {
  const { id, name, avatar, days, bio = null, is_private = false } = person;
  await query(
    `INSERT INTO users (id, name, username, email, password_hash, avatar_url, bio, is_private, created_at, reppy_coins, reppy_gems,
                        boss_chests, epic_chests, legendary_chests, level_chests, cha_xp, referral_code, onboarding_mode,
                        goal_onboarding_completed, has_seen_rpg_release, has_seen_easter_modal, has_seen_avatar_overhaul,
                        has_seen_damage_overhaul, has_seen_armory_update)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW() - $9 * INTERVAL '1 day', $10, $11, 3, 1, 1, 1, 900, $12, 'full', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE)`,
    [id, name, name.toLowerCase(), id === 'demo' ? 'demo@reppy.local' : `${id}@reppy.local`, await bcrypt.hash('reppy-demo', 10),
      `/img/avatars/avatar_${avatar}.webp`, bio, is_private, days, id === 'demo' ? 3480 : 800, id === 'demo' ? 46 : 10, `DEMO${name.toUpperCase()}`]);
}

/** Meses de entrenamientos: van a más con el tiempo y respetan la racha pedida. */
async function train({ id, days, rate, streak, level, today }, bossId) {
  for (let ago = days; ago >= 0; ago -= 1) {
    if (ago === 0 && !today) continue;
    const onStreak = ago <= streak;
    if (ago === streak + 1 || (!onStreak && random() > rate)) continue;
    const progress = level * (0.55 + 0.45 * (1 - ago / days));
    const first = between(0, 3);
    const chosen = [EXERCISES[first], EXERCISES[(first + between(1, 2)) % 4], ...(random() < 0.35 ? [EXERCISES[between(4, 6)]] : [])];
    const at = new Date(Date.now() - ago * DAY - between(1, 9) * 60 * 60 * 1000 - between(0, 59) * 60 * 1000);
    for (const { slug, base, weight } of chosen) {
      const count = Math.max(3, Math.round(base * progress * (0.8 + random() * 0.4)));
      const added = weight && random() < 0.25 * progress ? pick([5, 7.5, 10]) : 0;
      const isCrit = random() < 0.15;
      const damage = slug === 'plank' ? count * 4 : Math.round(count * between(18, 26) * progress * (isCrit ? 2 : 1));
      await query(
        `INSERT INTO reps (user_id, count, date, exercise_type, added_weight, boss_damage_dealt, base_damage, gear_bonus, buff_bonus,
                           is_crit, boss_fight_id, coins_earned, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $2, $12)`,
        [id, count, dayAgo(ago), slug, added, damage, Math.round(damage * 0.7), Math.round(damage * 0.2), Math.round(damage * 0.1), isCrit, bossId, at]);
    }
  }
  await query(
    `INSERT INTO event_participants (boss_fight_id, user_id, damage_dealt, past_damage)
     SELECT $2::int, $1::varchar, COALESCE(SUM(boss_damage_dealt) FILTER (WHERE date > CURRENT_DATE - 2), 0),
            COALESCE(SUM(boss_damage_dealt) FILTER (WHERE date <= CURRENT_DATE - 2), 0)
     FROM reps WHERE user_id = $1`, [id, bossId]);
}

/** Objetos en la mochila; los mejores de cada hueco, puestos. */
async function equip({ id }, { items, tiers }) {
  await query(
    `INSERT INTO user_items (user_id, item_id, is_new, acquired_at)
     SELECT $1::varchar, id, FALSE, NOW() - (RANDOM() * 60) * INTERVAL '1 day' FROM (
       SELECT id FROM items WHERE type IN ('head', 'weapon', 'armor', 'boots') AND rarity = ANY($3) ORDER BY md5(id || $1::varchar) LIMIT $2) gear
     UNION ALL
     SELECT $1::varchar, id, FALSE, NOW() - INTERVAL '3 days' FROM items WHERE type = 'consumable' AND rarity = ANY($3)
     UNION ALL
     SELECT $1::varchar, id, FALSE, NOW() - INTERVAL '9 days' FROM items WHERE name IN ('Neon Pulse', 'Carbon Scan', 'Lava Core', 'Arcane Master', 'Plata 2')
     ON CONFLICT DO NOTHING`, [id, items, tiers]);
  const best = (type) => `(SELECT i.id FROM user_items ui JOIN items i ON i.id = ui.item_id WHERE ui.user_id = $1 AND i.type = '${type}'
    ORDER BY array_position(ARRAY['calistenico', 'legendary', 'especial', 'rare', 'common'], i.rarity::text), i.id LIMIT 1)`;
  await query(
    `UPDATE users SET equipped_head_id = ${best('head')}, equipped_weapon_id = ${best('weapon')}, equipped_armor_id = ${best('armor')},
       equipped_boots_id = ${best('boots')}, equipped_title_id = (SELECT id FROM items WHERE name = $2),
       equipped_post_background_id = (SELECT id FROM items WHERE name = $3)
     WHERE id = $1`, [id, id === 'demo_iria' ? 'Arcane Master' : 'Plata 2', { demo_iria: 'Neon Pulse', demo_leo: 'Carbon Scan' }[id] ?? null]);
  await query("UPDATE user_items SET is_new = TRUE WHERE id = (SELECT MAX(id) FROM user_items WHERE user_id = $1)", [id]);
}

async function socialize() {
  for (const friend of ['demo_leo', 'demo_iria', 'demo_marc', 'demo_noa']) {
    await query("INSERT INTO friendships (user_id_1, user_id_2, status) VALUES ('demo', $1, 'accepted')", [friend]);
  }

  const comments = ['¡Qué bestia! 💪', 'Mañana te alcanzo.', '¿Cuánto descansas entre series?', 'Ese lastre pesa más que yo.', 'Racha intacta 🔥'];
  const { rows: days } = await query(
    `SELECT DISTINCT user_id, date FROM reps WHERE date > CURRENT_DATE - 6 AND user_id LIKE 'demo%' AND user_id <> 'demo_noa'
     ORDER BY date DESC, user_id`);
  for (const { user_id: owner, date } of days) {
    const { rows: [summary] } = await query(
      `INSERT INTO daily_summaries (user_id, date, title, description) VALUES ($1, $2, $3, $4) RETURNING id`,
      [owner, date, random() < 0.4 ? pick(['Tirón y a casa', 'Día de lastre', 'Poco, pero hecho', 'Empuje al fallo']) : null,
        random() < 0.3 ? pick(['Última serie sufrida, pero dentro.', 'Hoy pesaba el agarre.', 'Nueva marca en dominadas.']) : null]);
    for (const { id } of PEOPLE) {
      if (random() < 0.45) await query("INSERT INTO summary_interactions (summary_id, user_id, type) VALUES ($1, $2, 'LIKE')", [summary.id, id]);
      if (id !== owner && random() < 0.15) {
        await query("INSERT INTO summary_interactions (summary_id, user_id, type, content) VALUES ($1, $2, 'COMMENT', $3)", [summary.id, id, pick(comments)]);
      }
    }
  }

  const yesterday = dayAgo(1);
  const notices = [
    ['PVP_CHALLENGE', 'demo_marc', 'te ha retado a un duelo', null, 0.2],
    ['CHALLENGE_RECEIVED', 'demo_ada', 'te reta: 150 reps en 24 h', null, 0.6],
    ['LIKE', 'demo_iria', 'le ha dado like a tu entrenamiento', yesterday, 3],
    ['COMMENT', 'demo_leo', 'ha comentado: «Mañana te alcanzo.»', yesterday, 4],
    ['STREAK_REWARD', null, '¡Racha de 12 días! Has ganado 110 Reppy Coins', null, 20],
    ['LEVEL_UP', null, '¡Has alcanzado un nuevo nivel!', null, 26],
    ['FRIEND_ADDED', 'demo_marc', 'te ha añadido como amigo', null, 50],
  ];
  for (const [type, actor, content, target, hoursAgo] of notices) {
    await query(
      `INSERT INTO notifications (user_id, type, actor_id, content, target_id, target_user_id, is_read, created_at)
       VALUES ('demo', $1, $2, $3, $4, 'demo', $5, NOW() - $6 * INTERVAL '1 hour')`,
      [type, actor, content, target, hoursAgo > 10, hoursAgo]);
  }
}

async function compete() {
  const duel = (rival, status, extra) => {
    const row = { challenger_id: 'demo', challenged_id: rival, status, hp1: 5000, hp2: 5000, max_hp: 5000, time_limit: 900, battlefield: 'Neon Gym', ...extra };
    const keys = Object.keys(row);
    return query(`INSERT INTO pvp_fights (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`, Object.values(row));
  };
  const minutesAgo = (n) => new Date(Date.now() - n * 60 * 1000);
  await duel('demo_leo', 'active', { hp1: 3640, hp2: 2210, damage1: 2790, damage2: 1360, started_at: minutesAgo(4), created_at: minutesAgo(9) });
  const { rows: [pending] } = await duel('demo', 'pending', { challenger_id: 'demo_marc', battlefield: 'Dark Arena', created_at: minutesAgo(12) });
  await duel('demo_iria', 'completed', {
    hp1: 1180, hp2: 0, damage1: 5000, damage2: 3820, winner_id: 'demo', battlefield: 'Forest Temple',
    started_at: minutesAgo(1500), ended_at: minutesAgo(1489), created_at: minutesAgo(1510),
  });
  await query("UPDATE notifications SET target_id = $1 WHERE user_id = 'demo' AND type = 'PVP_CHALLENGE'", [pending.id]);

  await query(
    `INSERT INTO async_challenges (challenger_id, challenged_id, goal_type, goal_value, challenger_score, challenged_score, status,
                                   winner_id, reward_coins, reward_gems, created_at, expires_at, resolved_at)
     VALUES ('demo', 'demo_iria', 'reps', 200, 124, 88, 'active', NULL, 400, 2, NOW() - INTERVAL '7 hours', NOW() + INTERVAL '17 hours', NULL),
            ('demo_ada', 'demo', 'reps', 150, 0, 0, 'pending', NULL, 300, 1, NOW() - INTERVAL '30 minutes', NULL, NULL),
            ('demo', 'demo_leo', 'damage', 5000, 6120, 4310, 'finished', 'demo', 200, 1, NOW() - INTERVAL '4 days', NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days')`);
}

/** Nora va por la segunda zona: lo anterior superado, una pelea a medias y una misión por cobrar. */
async function startCampaign() {
  const run = await withTransaction((client) => ensureActiveRun(client, 'demo'));
  if (!run) return;
  await query(
    `INSERT INTO user_node_progress (run_id, node_id, status, kills, cleared_at)
     SELECT $1, id, 'cleared', CASE WHEN enemy_type_id IS NULL THEN 0 ELSE COALESCE((pack->>'count')::int, 1) END, NOW() - INTERVAL '2 days'
     FROM campaign_nodes WHERE slug = ANY($2) ON CONFLICT DO NOTHING`,
    [run.id, ['forest-entrance', 'wolf-den', 'spider-nest', 'elara-camp', 'bandit-ambush', 'shaman-grove', 'troll-bridge']]);
  await query(
    `INSERT INTO user_bestiary (user_id, enemy_type_id, kills)
     SELECT 'demo', n.enemy_type_id, SUM(p.kills) FROM user_node_progress p JOIN campaign_nodes n ON n.id = p.node_id
     WHERE p.run_id = $1 AND n.enemy_type_id IS NOT NULL GROUP BY n.enemy_type_id ON CONFLICT DO NOTHING`, [run.id]);
  await query(
    `INSERT INTO user_npc_quests (run_id, quest_id, status, current_value)
     SELECT $1, id, CASE slug WHEN 'elara-clear-bandits' THEN 'claimed' ELSE 'completed' END, (objective->>'count')::int
     FROM npc_quests WHERE slug IN ('elara-clear-bandits', 'elara-wolf-cull') ON CONFLICT DO NOTHING`, [run.id]);

  const { rows: [warlord] } = await query("SELECT id FROM campaign_nodes WHERE slug = 'warlord-camp'");
  const user = await getUserWithGear('demo');
  const { status, body } = await withTransaction((client) => engageNode(client, 'demo', warlord.id, user));
  if (status !== 200) throw new Error(body.message);
  await query('UPDATE user_node_progress SET enemy_current_hp = enemy_total_hp * 0.62 WHERE run_id = $1 AND node_id = $2', [run.id, warlord.id]);
}

// ------------------------------------------------------------------------------------------------

await applySchema();
for (const script of SCRIPTS) {
  console.log(`— ${script}`);
  execFileSync(process.execPath, [script], {
    cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: ['ignore', 'ignore', 'inherit'],
  });
}
await seedGear();
await setExerciseStats();
await useLocalBossImages();

const { rows: [boss] } = await query("SELECT id FROM boss_fights WHERE status <> 'defeated' ORDER BY order_index LIMIT 1");
await query('DELETE FROM boss_kill_posts WHERE killer_user_id = ANY($1)', [PEOPLE.map(({ id }) => id)]);
await query('DELETE FROM users WHERE id = ANY($1)', [PEOPLE.map(({ id }) => id)]);
for (const person of PEOPLE) {
  await createPerson(person);
  await train(person, boss.id);
  await equip(person, person.id === 'demo'
    ? { items: 22, tiers: ['common', 'rare', 'especial', 'legendary'] }
    : { items: 8, tiers: ['common', 'rare', 'especial'] });
}
await socialize();
await compete();
await announceLastKill();
for (const { id } of PEOPLE) await recalculateUserStats(id);
await startCampaign(); // después de tener nivel: sin él no se abren sus paradas
// Los puntos de nivel y los avisos que acaba de crear el recálculo no son de ahora.
await query("DELETE FROM notifications WHERE user_id = ANY($1) AND created_at > NOW() - INTERVAL '5 minutes'", [PEOPLE.map(({ id }) => id)]);
await syncBossHealth();
// Le falta justo lo que le han quitado entre todos desde ayer.
await query(
  `UPDATE boss_fights SET current_hp = GREATEST(total_hp / 4, total_hp - (SELECT SUM(damage_dealt) FROM event_participants WHERE boss_fight_id = $1))
   WHERE id = $1`, [boss.id]);

const { rows } = await query(`SELECT name, ${STATS} FROM users WHERE id = ANY($1) ORDER BY total_xp DESC`, [PEOPLE.map(({ id }) => id)]);
console.table(rows);
console.log('Listo. Entra con demo@reppy.local / reppy-demo');
await pool.end();
