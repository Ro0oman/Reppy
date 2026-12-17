// Añade seis jefes de la comunidad a la cola (orden 12-17), detrás de los que ya hay.
//
//   node scripts/seed_bosses_2026_12.js           → solo muestra lo que haría (no escribe)
//   node scripts/seed_bosses_2026_12.js --apply   → los inserta en una transacción
//
// Idempotente: un jefe cuyo nombre ya exista se salta. Si algún order_index de
// 12-17 ya está ocupado por otro jefe, no inserta nada.
//
// La vida no se fija a mano: utils/boss.js#syncBossHealth la recalcula como
// max(50.000, activos × 400) × 8 (legendario) / × 3 (épico) / × 1. Aquí se
// guarda el valor de hoy (50k / 150k / 400k) y los flags que lo deciden, que
// también eligen el cofre que reparte cada jefe.
//
// Imágenes: solo Sephiroth tiene ya la suya (frontend/public/images/bosses/sephiroth.webp).
// El resto entra sin image_url (la interfaz no pinta imagen si falta); se rellena
// desde el panel de administración cuando estén los ficheros.
import { query, withTransaction } from '../db.js';

const BOSSES = [
  {
    order_index: 12, name: 'Sephiroth', weakness_stat: 'dex', tier: 'normal',
    image_url: '/images/bosses/sephiroth.webp',
    description: 'El Ángel de una Sola Ala. Dicen que el otro ala se le cayó haciendo un front lever sin calentar. Su Masamune mide más que tu rango de movimiento.',
  },
  {
    order_index: 13, name: 'Gwyn, Señor de la Ceniza', weakness_stat: 'fth', tier: 'epic',
    image_url: null,
    description: 'Lleva mil años avivando la Primera Llama y ni una semana sin entrenar. Si cortas la racha, te convierte en ceniza.',
  },
  {
    order_index: 14, name: 'Radahn, Azote Estelar', weakness_stat: 'end', tier: 'legendary',
    image_url: null,
    description: 'Domina la gravedad para que sus dominadas pesen como estrellas. Monta un caballo diminuto porque se niega a saltarse el día de pierna.',
  },
  {
    order_index: 15, name: 'Sif, la Gran Loba Gris', weakness_stat: 'dex', tier: 'normal',
    image_url: null,
    description: 'Guarda la tumba de su amo con una espada en la boca y un agarre que ya quisieras en la barra. Cojea, pero no se salta ni una serie.',
  },
  {
    order_index: 16, name: 'Titán de la Barra Fija', weakness_stat: 'vig', tier: 'epic',
    image_url: null,
    description: 'Nació colgado de una barra de parque y nunca se soltó. Cada día que entrenas seguido le quita un poco de agarre.',
  },
  {
    order_index: 17, name: 'Hidra de las Mil Flexiones', weakness_stat: 'vig', tier: 'legendary',
    image_url: null,
    description: 'Por cada cabeza que le cortas le salen dos y piden otra serie. Solo cae ante quien vuelve a entrenar día tras día.',
  },
];

const HP = { normal: 50000, epic: 150000, legendary: 400000 };
const apply = process.argv.includes('--apply');

async function run() {
  const existing = await query('SELECT id, TRIM(name) AS name, order_index FROM boss_fights');
  const byName = new Set(existing.rows.map(r => r.name.toLowerCase()));
  const toInsert = BOSSES.filter(b => !byName.has(b.name.toLowerCase()));
  const clash = existing.rows.filter(r => toInsert.some(b => b.order_index === r.order_index));

  console.log(`Jefes en la BD: ${existing.rowCount}. Orden máximo: ${Math.max(...existing.rows.map(r => r.order_index))}.`);
  for (const b of BOSSES) {
    const skip = byName.has(b.name.toLowerCase());
    console.log(`${skip ? 'YA EXISTE' : 'NUEVO    '}  #${b.order_index}  ${b.name}  ${HP[b.tier]} HP  débil a ${b.weakness_stat.toUpperCase()}  ${b.tier}  ${b.image_url ? 'con imagen' : 'sin imagen'}`);
  }
  if (clash.length) {
    console.error('Orden ocupado por otro jefe, no se inserta nada:', clash.map(r => `#${r.order_index} ${r.name}`).join(', '));
    process.exit(1);
  }
  if (!toInsert.length) { console.log('Nada que insertar.'); process.exit(0); }
  if (!apply) { console.log(`\nModo prueba: no se ha escrito nada. Añade --apply para insertar ${toInsert.length}.`); process.exit(0); }

  await withTransaction(async (client) => {
    for (const b of toInsert) {
      await client.query(
        `INSERT INTO boss_fights
           (name, description, total_hp, current_hp, start_date, end_date, status,
            weakness_stat, image_url, order_index, is_epic, is_legendary)
         VALUES ($1, $2, $3, $3, NOW(), NOW() + INTERVAL '100 years', 'active', $4, $5, $6, $7, $8)`,
        [b.name, b.description, HP[b.tier], b.weakness_stat, b.image_url, b.order_index,
         b.tier === 'epic', b.tier === 'legendary']
      );
    }
  });
  console.log(`Insertados ${toInsert.length} jefes.`);
  process.exit(0);
}

run().catch((e) => { console.error('Error:', e); process.exit(1); });
