import express from 'express';
import { query, withTransaction } from './db.js';
import { authenticate } from './middleware.js';
import { getExerciseCombatStat } from './utils/exerciseCombat.js';
import { parseText, RequestError, sendError } from './utils/input.js';

const router = express.Router();

// Lo que se enseña de un ejercicio. `created_by` se queda en el servidor: es el id de una
// persona, y su perfil puede ser privado.
const COLUMNS = ['slug', 'title_key', 'description_key', 'technique_key', 'unit', 'difficulty_multiplier',
  'coin_multiplier', 'is_active', 'image_url', 'stat_type', 'primary_muscle_group']
  .map(column => `e.${column}`).join(', ');

export const MAX_FAVORITES = 7;

// Los ejercicios propios. Las monedas no se eligen: un multiplicador del cliente era dinero
// infinito (×999 monedas por repetición). La dificultad son las tres opciones del formulario.
const UNITS = ['reps', 'seconds'];
const DIFFICULTIES = [0.75, 1, 1.5];
const NEW_PER_DAY = 10;

// GET /api/exercises
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await query(`SELECT ${COLUMNS} FROM exercises e WHERE e.is_active = TRUE ORDER BY e.title_key ASC`);
    // `combat_stat`: contra qué debilidades de la campaña cuenta.
    res.json(result.rows.map((row) => ({ ...row, combat_stat: getExerciseCombatStat(row) })));
  } catch (error) {
    sendError(res, error, 'Error al cargar los ejercicios');
  }
});

// GET /api/exercises/favorites
router.get('/favorites', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT ${COLUMNS}, uf.position
       FROM user_favorite_exercises uf
       JOIN exercises e ON uf.exercise_slug = e.slug
       WHERE uf.user_id = $1
       ORDER BY uf.position ASC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    sendError(res, error, 'Error al cargar los favoritos');
  }
});

// PUT /api/exercises/favorites
router.put('/favorites', authenticate, async (req, res) => {
  try {
    const { slugs } = req.body || {};
    if (!Array.isArray(slugs) || slugs.some(slug => typeof slug !== 'string')) {
      throw new RequestError(400, 'La lista de favoritos no es válida');
    }
    const wanted = [...new Set(slugs)];
    if (wanted.length > MAX_FAVORITES) {
      throw new RequestError(400, `Puedes elegir como mucho ${MAX_FAVORITES} ejercicios`);
    }

    await withTransaction(async (client) => {
      // Dos guardados a la vez (dos pestañas) van uno detrás de otro.
      await client.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [req.user.id]);
      await client.query('DELETE FROM user_favorite_exercises WHERE user_id = $1', [req.user.id]);
      const { rowCount } = await client.query(
        `INSERT INTO user_favorite_exercises (user_id, exercise_slug, position)
         SELECT $1, e.slug, wanted.position - 1
         FROM unnest($2::text[]) WITH ORDINALITY AS wanted(slug, position)
         JOIN exercises e ON e.slug = wanted.slug AND e.is_active = TRUE`,
        [req.user.id, wanted]
      );
      if (rowCount !== wanted.length) throw new RequestError(400, 'Alguno de esos ejercicios ya no existe');
    });
    res.json({ message: 'Favoritos guardados' });
  } catch (error) {
    sendError(res, error, 'Error al guardar los favoritos');
  }
});

// GET /api/exercises/:slug/progress
router.get('/:slug/progress', authenticate, async (req, res) => {
  const { slug } = req.params;
  try {
    const { rows: [exercise] } = await query(`SELECT ${COLUMNS} FROM exercises e WHERE e.slug = $1`, [slug]);
    if (!exercise) throw new RequestError(404, 'Ese ejercicio no existe');

    const progressRes = await query(
      `SELECT TO_CHAR(date, 'YYYY-MM-DD') as date, SUM(count)::int as total
       FROM reps
       WHERE user_id = $1 AND exercise_type = $2 AND date >= date_trunc('month', CURRENT_DATE)
         AND date < date_trunc('month', CURRENT_DATE) + INTERVAL '1 month'
       GROUP BY date
       ORDER BY date ASC`,
      [req.user.id, slug]
    );
    res.json({ ...exercise, progress: progressRes.rows });
  } catch (error) {
    sendError(res, error, 'Error al cargar el progreso');
  }
});

/** «Flexión diamante» → `flexion_diamante`. */
const toSlug = (title) => title
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

// POST /api/exercises — ejercicio propio. Entra en el catálogo de todos.
router.post('/', authenticate, async (req, res) => {
  try {
    const body = req.body || {};
    const title = parseText(body.title, { min: 2, max: 60 });
    if (!title) throw new RequestError(400, 'El nombre tiene que tener entre 2 y 60 caracteres');
    if (!UNITS.includes(body.unit)) throw new RequestError(400, 'La unidad tiene que ser repeticiones o segundos');
    const difficulty = Number(body.difficulty_multiplier ?? 1);
    if (!DIFFICULTIES.includes(difficulty)) throw new RequestError(400, 'Esa dificultad no existe');
    const slug = toSlug(title);
    if (!slug) throw new RequestError(400, 'El nombre necesita alguna letra o número');

    const { created, exercise } = await withTransaction(async (client) => {
      await client.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [req.user.id]);

      // Si ya está en el catálogo se usa ese; antes se creaba otro igual con un número detrás.
      // El que se mide en la otra unidad (plancha por repeticiones) no vale: ese lleva sufijo.
      const candidates = [slug, `${slug}_${body.unit}`];
      const { rows: taken } = await client.query(
        `SELECT ${COLUMNS} FROM exercises e WHERE e.slug = ANY($1)`, [candidates]);
      const match = taken.find(e => e.unit === body.unit && e.is_active);
      if (match) return { created: false, exercise: match };
      const free = candidates.find(candidate => !taken.some(e => e.slug === candidate));
      if (!free) throw new RequestError(409, 'Ya existe un ejercicio con ese nombre');

      const { rows: [{ today }] } = await client.query(
        'SELECT COUNT(*)::int AS today FROM exercises WHERE created_by = $1 AND created_at >= CURRENT_DATE', [req.user.id]);
      if (today >= NEW_PER_DAY) {
        throw new RequestError(429, `Puedes crear hasta ${NEW_PER_DAY} ejercicios al día. Mañana podrás añadir más.`);
      }

      const { rows: [row] } = await client.query(
        `INSERT INTO exercises AS e (slug, title_key, description_key, unit, difficulty_multiplier, coin_multiplier, is_active, created_by)
         VALUES ($1, $2, 'ex_custom_desc', $3, $4, 1, TRUE, $5)
         ON CONFLICT (slug) DO NOTHING
         RETURNING ${COLUMNS}`,
        [free, title, body.unit, difficulty, req.user.id]);
      // Otra persona lo creó en este mismo instante.
      if (!row) throw new RequestError(409, 'Ya existe un ejercicio con ese nombre');
      return { created: true, exercise: row };
    });
    res.status(created ? 201 : 200).json(exercise);
  } catch (error) {
    sendError(res, error, 'Error al crear el ejercicio');
  }
});

export default router;
