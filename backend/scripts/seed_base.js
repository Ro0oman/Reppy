// Datos de partida: jefes de la comunidad, cosméticos y equipo básico. Idempotente.
// El esquema no va aquí, sino en schema.sql, que se aplica en cada arranque.
//
//   node scripts/seed_base.js
//
// También lo lanza `GET /db/init` con la cabecera `x-init-secret` (variable DB_INIT_SECRET).
import { fileURLToPath } from 'node:url';
import pool, { withTransaction } from '../db.js';

const STATEMENTS = [
  `UPDATE cosmetics SET is_seasonal = TRUE WHERE name IN ('Aura de Pascua', 'Rabbit Slayer', 'Easter Celebration')`,
  `UPDATE cosmetics SET rarity = 'legendary' WHERE price >= 1200`,
  `UPDATE cosmetics SET rarity = 'especial' WHERE price < 1200 AND price >= 600`,
  `UPDATE cosmetics SET rarity = 'rare' WHERE price < 600 AND price >= 200`,
  `UPDATE boss_fights SET status = 'defeated' WHERE order_index = 0 AND status = 'active'`,
  `INSERT INTO boss_fights (name, description, total_hp, current_hp, start_date, end_date, status, image_url, order_index) 
   SELECT 'Artorias the Abysswalker', 'Se saltó tantos "días de pierna" que acabó caminando por el abismo. Su brazo izquierdo está roto de intentar muscle-ups sin calentar.', GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '100 years', 'active', 'https://static.wikia.nocookie.net/darksouls/images/4/45/Artorias_the_Abysswalker_Render.png', 1
   WHERE NOT EXISTS (SELECT 1 FROM boss_fights WHERE name = 'Artorias the Abysswalker')`,
  `INSERT INTO boss_fights (name, description, total_hp, current_hp, start_date, end_date, status, image_url, order_index) 
   SELECT 'The Ender Dragon', 'Soberana del Fin y de las dominadas con lastre. Si no haces el rango completo, te lanza un aliento que huele a batido de proteínas caducado.', GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '100 years', 'active', 'https://static.wikia.nocookie.net/minecraft_gamepedia/images/b/be/Ender_Dragon.png', 2
   WHERE NOT EXISTS (SELECT 1 FROM boss_fights WHERE name = 'The Ender Dragon')`,
  `INSERT INTO boss_fights (name, description, total_hp, current_hp, start_date, end_date, status, image_url, order_index) 
   SELECT 'Rathalos', 'El Rey de los Cielos... y de las dominadas explosivas. Vuela porque no aguanta el peso de su propio ego en la barra.', GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '100 years', 'active', 'https://static.wikia.nocookie.net/monsterhunter/images/d/df/Rathalos-Render.png', 3
   WHERE NOT EXISTS (SELECT 1 FROM boss_fights WHERE name = 'Rathalos')`,
  `INSERT INTO boss_fights (name, description, total_hp, current_hp, start_date, end_date, status, image_url, order_index) 
   SELECT 'Baldur', 'Bendecido con la invulnerabilidad y maldito con un porcentaje de grasa tan bajo que no siente las agujetas. "No siento nada, ni siquiera el bombeo".', GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '100 years', 'active', 'https://static.wikia.nocookie.net/godofwar/images/6/68/Baldur_GOW.png', 4
   WHERE NOT EXISTS (SELECT 1 FROM boss_fights WHERE name = 'Baldur')`,
  `INSERT INTO boss_fights (name, description, total_hp, current_hp, start_date, end_date, status, image_url, order_index) 
   SELECT 'Arthas, El Rey Exánime', 'Empuña la Agonía de Escarcha para mantener sus batidos fríos. Su ejército de no-muertos son solo gente que intentó seguir su rutina de 1000 pull-ups.', GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '100 years', 'active', 'https://static.wikia.nocookie.net/wowwiki/images/5/52/Arthas_the_Lich_King.png', 5
   WHERE NOT EXISTS (SELECT 1 FROM boss_fights WHERE name = 'Arthas, El Rey Exánime')`,
  `INSERT INTO boss_fights (name, description, total_hp, current_hp, start_date, end_date, status, image_url, order_index) 
   SELECT 'Malenia, Espada de Miquella', 'Nunca ha conocido la derrota, ni el descanso entre series. Su técnica secreta es beber creatina pura durante los descansos.', GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '100 years', 'active', 'https://static.wikia.nocookie.net/eldenring/images/3/3b/Malenia_-_Artwork.png', 6
   WHERE NOT EXISTS (SELECT 1 FROM boss_fights WHERE name = 'Malenia, Espada de Miquella')`,
  `INSERT INTO boss_fights (name, description, total_hp, current_hp, start_date, end_date, status, image_url, order_index) 
   SELECT 'Sephiroth', 'Lleva el pelo tan largo para ocultar que no tiene trapecios. El "Ángel de una Sola Ala" porque el otro dorsal se le desgarró haciendo un Front Lever.', GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '100 years', 'active', 'https://static.wikia.nocookie.net/finalfantasy/images/1/1d/Sephiroth_-_Remake.png', 7
   WHERE NOT EXISTS (SELECT 1 FROM boss_fights WHERE name = 'Sephiroth')`,
  `INSERT INTO boss_fights (name, description, total_hp, current_hp, start_date, end_date, status, image_url, order_index) 
   SELECT 'Calamity Ganon', 'La maldad pura que asoló Hyrule porque alguien usó su rack de potencia para hacer curls de bíceps.', GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '100 years', 'active', 'https://static.wikia.nocookie.net/zelda_gamepedia/images/4/44/BotW_Calamity_Ganon_Artwork.png', 8
   WHERE NOT EXISTS (SELECT 1 FROM boss_fights WHERE name = 'Calamity Ganon')`,
  `INSERT INTO boss_fights (name, description, total_hp, current_hp, start_date, end_date, status, image_url, order_index) 
   SELECT 'Diablo', 'Viene a contar tus repeticiones en el gimnasio del infierno. Si no tocas la barbilla en la barra, tu serie no cuenta para el ranking.', GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '100 years', 'active', 'https://static.wikia.nocookie.net/diablo/images/0/05/Diablo_III_Render.png', 9
   WHERE NOT EXISTS (SELECT 1 FROM boss_fights WHERE name = 'Diablo')`,
  `INSERT INTO boss_fights (name, description, total_hp, current_hp, start_date, end_date, status, image_url, order_index) 
   SELECT 'The Nameless King', 'Perdió su nombre en una apuesta sobre quién aguantaba más en plancha isométrica sobre un dragón de tormenta.', GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), GREATEST(10000, (SELECT COUNT(*) * 25 FROM users)), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '100 years', 'active', 'https://static.wikia.nocookie.net/darksouls/images/d/d4/The_Nameless_King_Render.png', 10
   WHERE NOT EXISTS (SELECT 1 FROM boss_fights WHERE name = 'The Nameless King')`,
  `UPDATE boss_fights SET description = 'Se saltó tantos "días de pierna" que acabó caminando por el abismo. Su brazo izquierdo está roto de intentar muscle-ups sin calentar.' WHERE name = 'Artorias the Abysswalker'`,
  `UPDATE boss_fights SET description = 'Soberana del Fin y de las dominadas con lastre. Si no haces el rango completo, te lanza un aliento que huele a batido de proteínas caducado.' WHERE name = 'The Ender Dragon'`,
  `UPDATE boss_fights SET description = 'El Rey de los Cielos... y de las dominadas explosivas. Vuela porque no aguanta el peso de su propio ego en la barra.' WHERE name = 'Rathalos'`,
  `UPDATE boss_fights SET description = 'Bendecido con la invulnerabilidad y maldito con un porcentaje de grasa tan bajo que no siente las agujetas. "No siento nada, ni siquiera el bombeo".' WHERE name = 'Baldur'`,
  `UPDATE boss_fights SET description = 'Empuña la Agonía de Escarcha para mantener sus batidos fríos. Su ejército de no-muertos son solo gente que intentó seguir su rutina de 1000 pull-ups.' WHERE name = 'Arthas, El Rey Exánime'`,
  `UPDATE boss_fights SET description = 'Nunca ha conocido la derrota, ni el descanso entre series. Su técnica secreta es beber creatina pura durante los descansos.' WHERE name = 'Malenia, Espada de Miquella'`,
  `UPDATE boss_fights SET description = 'Lleva el pelo tan largo para ocultar que no tiene trapecios. El "Ángel de una Sola Ala" porque el otro dorsal se le desgarró haciendo un Front Lever.' WHERE name = 'Sephiroth'`,
  `UPDATE boss_fights SET description = 'La maldad pura que asoló Hyrule porque alguien usó su rack de potencia para hacer curls de bíceps.' WHERE name = 'Calamity Ganon'`,
  `UPDATE boss_fights SET description = 'Viene a contar tus repeticiones en el gimnasio del infierno. Si no tocas la barbilla en la barra, tu serie no cuenta para el ranking.' WHERE name = 'Diablo'`,
  `UPDATE boss_fights SET description = 'Perdió su nombre en una apuesta sobre quién aguantaba más en plancha isométrica sobre un dragón de tormenta.' WHERE name = 'The Nameless King'`,
  `INSERT INTO cosmetics (name, description, type, price, css_value) 
   SELECT 'Plata 2', 'El inicio de un largo camino. Al menos no estás en Plata 1.', 'title', 150, 'color: #a0a0a0; font-weight: bold;'
   WHERE NOT EXISTS (SELECT 1 FROM cosmetics WHERE name = 'Plata 2')`,
  `INSERT INTO cosmetics (name, description, type, price, css_value) 
   SELECT 'Nova de Oro 4', 'Ya empiezas a entender cómo funciona esto. Un rango con prestigio.', 'title', 450, 'color: #ffd700; font-weight: bold; text-shadow: 0 0 5px rgba(255,215,0,0.5);'
   WHERE NOT EXISTS (SELECT 1 FROM cosmetics WHERE name = 'Nova de Oro 4')`,
  `INSERT INTO cosmetics (name, description, type, price, css_value, is_seasonal, rarity) 
   SELECT 'Arcane Master', 'Portador del flujo eterno del mana.', 'title', 2500, 'title-mana', true, 'legendary'
   WHERE NOT EXISTS (SELECT 1 FROM cosmetics WHERE name = 'Arcane Master')`,
  `INSERT INTO cosmetics (name, description, type, price, css_value, is_seasonal, rarity) 
   SELECT 'Mana Surge', 'Energía arcana fluyendo por tu avatar.', 'border', 2500, 'frame-mana', true, 'legendary'
   WHERE NOT EXISTS (SELECT 1 FROM cosmetics WHERE name = 'Mana Surge')`,
  `INSERT INTO cosmetics (name, description, type, price, css_value, is_seasonal, rarity) 
   SELECT 'Abyssal Portal', 'Un vistazo al abismo infinito.', 'background', 2500, 'bg-mana', true, 'legendary'
   WHERE NOT EXISTS (SELECT 1 FROM cosmetics WHERE name = 'Abyssal Portal')`,
  `INSERT INTO cosmetics (name, description, type, price, css_value, is_seasonal, rarity) 
   SELECT 'Dragonborn', 'Sangre de dragón corre por tus venas.', 'title', 2500, 'title-lava', true, 'legendary'
   WHERE NOT EXISTS (SELECT 1 FROM cosmetics WHERE name = 'Dragonborn')`,
  `INSERT INTO cosmetics (name, description, type, price, css_value, is_seasonal, rarity) 
   SELECT 'Lava Core', 'Forjado en el corazón de un volcán.', 'border', 2500, 'frame-lava', true, 'legendary'
   WHERE NOT EXISTS (SELECT 1 FROM cosmetics WHERE name = 'Lava Core')`,
  `INSERT INTO cosmetics (name, description, type, price, css_value, is_seasonal, rarity) 
   SELECT 'Inferno', 'El mundo arde a tu alrededor.', 'background', 2500, 'bg-lava', true, 'legendary'
   WHERE NOT EXISTS (SELECT 1 FROM cosmetics WHERE name = 'Inferno')`,
  `INSERT INTO cosmetics (name, description, type, price, css_value, is_seasonal, rarity) 
   SELECT 'Synthetix', 'Tu realidad se está fragmentando.', 'title', 2500, 'title-glitch', true, 'legendary'
   WHERE NOT EXISTS (SELECT 1 FROM cosmetics WHERE name = 'Synthetix')`,
  `INSERT INTO cosmetics (name, description, type, price, css_value, is_seasonal, rarity) 
   SELECT 'Prismatic Aura', 'Distorsión cromática de alta velocidad.', 'border', 2500, 'frame-prismatic', true, 'legendary'
   WHERE NOT EXISTS (SELECT 1 FROM cosmetics WHERE name = 'Prismatic Aura')`,
  `INSERT INTO cosmetics (name, description, type, price, css_value, is_seasonal, rarity) 
   SELECT 'Digital Storm', 'Tormenta de datos encriptados.', 'background', 2500, 'bg-glitch', true, 'legendary'
   WHERE NOT EXISTS (SELECT 1 FROM cosmetics WHERE name = 'Digital Storm')`,
  `INSERT INTO items (name, description, type, price, css_value, rarity) 
   VALUES ('Carbon Scan', 'Textura de carbono oscuro con línea de escaneo láser.', 'post_background', 1111, 'post-bg-carbon', 'rare')
   ON CONFLICT (name) DO UPDATE SET rarity = EXCLUDED.rarity`,
  `INSERT INTO items (name, description, type, price, css_value, rarity) 
   VALUES ('Neon Pulse', 'Borde de neón con pulso reactivo.', 'post_background', 2222, 'post-bg-neon', 'especial')
   ON CONFLICT (name) DO UPDATE SET rarity = EXCLUDED.rarity`,
  `INSERT INTO items (name, description, type, price, css_value, rarity) 
   VALUES ('Matrix Rain', '¿Ves el código? Lluvia de datos digital.', 'post_background', 3333, 'post-bg-matrix', 'legendary')
   ON CONFLICT (name) DO UPDATE SET rarity = EXCLUDED.rarity`,
  `INSERT INTO items (name, description, type, price, css_value, rarity) 
   VALUES ('Inferno Core', 'Calor extremo y brasas ascendentes.', 'post_background', 4444, 'post-bg-inferno', 'legendary')
   ON CONFLICT (name) DO UPDATE SET rarity = EXCLUDED.rarity`,
  `INSERT INTO items (name, description, type, price, css_value, rarity) 
   VALUES ('Void Gravity', 'Punto de no retorno gravitacional.', 'post_background', 5555, 'post-bg-void', 'calistenico')
   ON CONFLICT (name) DO UPDATE SET rarity = EXCLUDED.rarity`,
  `INSERT INTO items (name, description, type, price, css_value, rarity) 
   VALUES ('Calisthenics Legend', 'El rango máximo de la disciplina pura.', 'title', 9999, 'title-calistenico', 'calistenico')
   ON CONFLICT (name) DO UPDATE SET rarity = EXCLUDED.rarity`,
  `INSERT INTO items (name, description, type, rarity, stats) 
   VALUES ('Harrapos de Entrenamiento', 'Ropa vieja pero funcional para empezar.', 'armor', 'common', '{"end": 1}')
   ON CONFLICT (name) DO UPDATE SET rarity = EXCLUDED.rarity, stats = EXCLUDED.stats`,
  `INSERT INTO items (name, description, type, rarity, stats) 
   VALUES ('Maza de Hierro', 'Pesada y contundente.', 'weapon', 'rare', '{"str": 3}')
   ON CONFLICT (name) DO UPDATE SET rarity = EXCLUDED.rarity, stats = EXCLUDED.stats`,
  `INSERT INTO items (name, description, type, rarity, stats) 
   VALUES ('Casco de Élite', 'Protección avanzada para guerreros experimentados.', 'head', 'especial', '{"end": 5, "vig": 2}')
   ON CONFLICT (name) DO UPDATE SET rarity = EXCLUDED.rarity, stats = EXCLUDED.stats`,
  `INSERT INTO items (name, description, type, rarity, stats) 
   VALUES ('Espada de Dragón', 'Forjada con fuego eterno.', 'weapon', 'legendary', '{"str": 10, "dex": 5}')
   ON CONFLICT (name) DO UPDATE SET rarity = EXCLUDED.rarity, stats = EXCLUDED.stats`,
  `INSERT INTO items (name, description, type, rarity, stats)
   VALUES ('Armadura del Dios Calisténico', 'La culminación del entrenamiento físico.', 'armor', 'calistenico', '{"str": 20, "end": 20, "vig": 20}')
   ON CONFLICT (name) DO UPDATE SET rarity = EXCLUDED.rarity, stats = EXCLUDED.stats`,
];

export const seedBase = () => withTransaction(async (client) => {
  for (const sql of STATEMENTS) await client.query(sql);
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await seedBase();
  console.log('Datos de partida listos.');
  await pool.end();
}
