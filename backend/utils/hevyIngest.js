/**
 * Hevy workout ingestion (issue #214).
 *
 * Takes a full Hevy workout object and makes it "count" inside Reppy:
 *   - resolves each Hevy exercise to a Reppy exercise_type (global map, or a
 *     user-custom `hevy_<templateId>` exercise created on the fly),
 *   - logs each one with the same rules as a manual log (utils/logSet.js); the only
 *     difference is that its weight counts as volume and not as extra boss damage,
 *   - tracks total kg volume moved on users.hevy_volume_kg,
 *   - titles the day's feed post after the workout,
 *   - records the workout in hevy_imported_workouts, so importing it again is a no-op.
 */
import { query, withTransaction } from '../db.js';
import { getLocalDateString } from './date.js';
import { isTimedExerciseUnit } from './exerciseUnits.js';
import { getExerciseTemplate } from './hevyClient.js';
import { getMuscleGroupForTemplate } from './hevyMuscleGroups.js';
import { toInt } from './input.js';
import { finishLog, MAX_ADDED_WEIGHT, MAX_COUNT, recordSet } from './logSet.js';
import { lockUserWithGear } from './user.js';

/**
 * Warmup sets must not count toward reps/damage/coins. Hevy marks them with
 * set type "warmup" (the v1 API uses `type`; we also accept `set_type` defensively).
 * Anything not explicitly "warmup" (normal/failure/dropset/undefined) counts.
 */
export function isWarmupSet(s) {
  const t = String(s?.type ?? s?.set_type ?? '').toLowerCase();
  return t === 'warmup';
}

/**
 * Un ejercicio entero de calentamiento («Calentamiento», «Warm-up») tampoco puntúa:
 * no es una serie marcada como warmup, pero es lo mismo (issues #268 y #293).
 */
export function isWarmupExercise(ex) {
  return /^\s*(calentamiento|warm[\s-]?up)(?![a-z])/i.test(String(ex?.title ?? ''));
}

/** A Hevy exercise's working sets (warmups excluded). */
function workingSets(ex) {
  return (ex?.sets || []).filter(s => !isWarmupSet(s));
}

/** Decide a Reppy unit ('reps' | 'seconds') from a Hevy exercise's working sets. */
function inferUnit(sets) {
  const working = sets.filter(s => !isWarmupSet(s));
  const anyReps = working.some(s => s.reps != null && s.reps > 0);
  if (anyReps) return 'reps';
  const anyDuration = working.some(s => s.duration_seconds != null && s.duration_seconds > 0);
  return anyDuration ? 'seconds' : 'reps';
}

/**
 * Resolve a Hevy exercise to a Reppy exercise_type, creating a custom exercise
 * + map entry when it isn't in the global calisthenics map.
 */
async function resolveExerciseType(hevyExercise, apiKey = null) {
  const templateId = hevyExercise.exercise_template_id;
  const mapRes = await query(
    'SELECT reppy_exercise_type FROM hevy_exercise_map WHERE hevy_template_id = $1',
    [templateId]
  );
  if (mapRes.rows.length > 0) {
    const type = mapRes.rows[0].reppy_exercise_type;
    // Heal legacy custom rows whose name is still the raw `hevy_<id>` slug
    // (created before names were captured). Best-effort; never blocks ingest.
    if (/^hevy_/i.test(type)) {
      await backfillCustomName(type, templateId, hevyExercise, apiKey);
    }
    return type;
  }

  // Unmapped (bench press, deadlift, machines, …) → user-custom exercise, counts x1.
  const slug = `hevy_${String(templateId).toLowerCase()}`;
  const unit = inferUnit(hevyExercise.sets || []);
  const isWeighted = workingSets(hevyExercise).some(s => (s.weight_kg || 0) > 0);

  const title = await resolveExerciseTitle(hevyExercise, templateId, apiKey, slug);
  const statType = isWeighted ? 'str_xp' : 'end_xp';
  // Muscle group for the combat exercise-match multiplier (opción B). Prefer the
  // value on the workout payload, fall back to the bundled template snapshot.
  const muscleGroup = (hevyExercise.primary_muscle_group
    ? String(hevyExercise.primary_muscle_group).toLowerCase()
    : null) || getMuscleGroupForTemplate(templateId);
  await query(
    `INSERT INTO exercises (slug, title_key, description_key, unit, difficulty_multiplier, coin_multiplier, is_active, stat_type, primary_muscle_group)
     VALUES ($1, $2, $3, $4, 1.0, 1.0, TRUE, $5, $6)
     ON CONFLICT (slug) DO UPDATE
       SET title_key = EXCLUDED.title_key,
           description_key = EXCLUDED.description_key,
           unit = EXCLUDED.unit,
           primary_muscle_group = COALESCE(exercises.primary_muscle_group, EXCLUDED.primary_muscle_group)
       WHERE exercises.title_key LIKE 'hevy\\_%'`,
    [slug, title, `Importado de Hevy: ${title}`, unit, statType, muscleGroup]
  );
  await query(
    `INSERT INTO hevy_exercise_map (hevy_template_id, reppy_exercise_type, is_weighted)
     VALUES ($1, $2, $3) ON CONFLICT (hevy_template_id) DO NOTHING`,
    [templateId, slug, isWeighted]
  );
  return slug;
}

/**
 * Resolve a human exercise name: prefer Hevy's canonical exercise template,
 * fall back to the per-workout `title`, then to the slug. The template lookup
 * is best-effort — a failure (no key, network) must never break the import.
 */
async function resolveExerciseTitle(hevyExercise, templateId, apiKey, slug) {
  if (apiKey && templateId) {
    try {
      const tpl = await getExerciseTemplate(apiKey, templateId);
      if (tpl && tpl.title && tpl.title.trim()) return tpl.title.trim().slice(0, 120);
    } catch (err) {
      console.warn(`[Hevy] template lookup failed for ${templateId}:`, err.message);
    }
  }
  const t = (hevyExercise.title || '').trim();
  return t.slice(0, 120) || slug;
}

/** Update a custom exercise row still named after its slug, in place. */
async function backfillCustomName(slug, templateId, hevyExercise, apiKey) {
  const { rowCount: unnamed } = await query(
    `SELECT 1 FROM exercises WHERE slug = $1 AND title_key LIKE 'hevy\\_%'`, [slug]);
  if (unnamed === 0) return; // ya tiene nombre: no hace falta preguntárselo a Hevy cada vez
  const title = await resolveExerciseTitle(hevyExercise, templateId, apiKey, slug);
  if (title === slug) return; // nothing better available
  await query(
    `UPDATE exercises SET title_key = $2, description_key = $3
       WHERE slug = $1 AND title_key LIKE 'hevy\\_%'`,
    [slug, title, `Importado de Hevy: ${title}`]
  );
}

/** Suma las series de trabajo por ejercicio de Reppy. Aquí van las llamadas a la API de Hevy. */
async function aggregateWorkout(workout, apiKey) {
  const byType = new Map(); // type -> { unit, count, volumeKg, weightedReps }
  for (const ex of (workout.exercises || [])) {
    if (isWarmupExercise(ex)) continue;
    const type = await resolveExerciseType(ex, apiKey);
    let bucket = byType.get(type);
    if (!bucket) {
      const { rows: [exercise] } = await query('SELECT unit FROM exercises WHERE slug = $1', [type]);
      bucket = { unit: exercise?.unit || 'reps', count: 0, volumeKg: 0, weightedReps: 0 };
      byType.set(type, bucket);
    }
    const positive = (value) => Math.max(0, Number(value) || 0);
    for (const s of workingSets(ex)) {
      if (isTimedExerciseUnit(bucket.unit)) {
        bucket.count += positive(s.duration_seconds);
      } else {
        const reps = positive(s.reps);
        const weight = positive(s.weight_kg);
        bucket.count += reps;
        bucket.volumeKg += reps * weight;
        if (weight > 0) bucket.weightedReps += reps;
      }
    }
  }
  return byType;
}

/**
 * @param {string} userId
 * @param {object} workout  Full Hevy workout (GET /v1/workouts/{id})
 * @param {object} [opts]
 * @param {string} [opts.apiKey] Hevy API key, used to resolve canonical exercise names.
 * @returns {Promise<object>} summary
 */
export async function ingestHevyWorkout(userId, workout, { apiKey = null } = {}) {
  if (!workout || !workout.id) throw new Error('Invalid workout payload');

  const skipped = { imported: false, skipped: true, reason: 'already_imported', workoutId: workout.id };
  const known = await query('SELECT 1 FROM hevy_imported_workouts WHERE hevy_workout_id = $1', [workout.id]);
  if (known.rowCount > 0) return skipped;

  const date = getLocalDateString(workout.start_time || new Date());
  // Antes de abrir la transacción: puede preguntar a Hevy el nombre de cada ejercicio, y
  // mientras esperaba tenía bloqueados al usuario y una conexión del pool.
  const exercises = await aggregateWorkout(workout, apiKey);

  const outcome = await withTransaction(async (client) => {
    const user = await lockUserWithGear(client, userId);

    // La puerta: el aviso de Hevy y la sincronización manual pueden traer el mismo
    // entrenamiento a la vez. Solo sigue quien consigue insertarlo.
    const claim = await client.query(
      `INSERT INTO hevy_imported_workouts (hevy_workout_id, user_id, workout_date)
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING hevy_workout_id`,
      [workout.id, userId, date]
    );
    if (claim.rowCount === 0) return null;

    const logs = [];
    const byType = {};
    let volumeKg = 0;
    for (const [type, b] of exercises) {
      const count = Math.min(MAX_COUNT, Math.round(b.count));
      if (count <= 0) continue;
      const addedWeight = b.weightedReps > 0 ? Math.min(MAX_ADDED_WEIGHT, b.volumeKg / b.weightedReps) : 0;
      const log = await recordSet(client, user, { exerciseType: type, count, date, addedWeight, weightBoostsDamage: false });
      logs.push(log);
      volumeKg += b.volumeKg;
      byType[type] = { count, unit: b.unit, addedWeight: Math.round(addedWeight * 10) / 10, volumeKg: Math.round(b.volumeKg), damage: log.damage };
    }

    await client.query(
      'UPDATE users SET hevy_volume_kg = COALESCE(hevy_volume_kg, 0) + $1, hevy_last_sync = NOW() WHERE id = $2',
      [toInt(volumeKg), userId]
    );
    await client.query(
      'UPDATE hevy_imported_workouts SET volume_kg = $2, counts = $3 WHERE hevy_workout_id = $1',
      [workout.id, toInt(volumeKg), JSON.stringify(byType)]
    );
    // Use the Hevy workout title as the Reppy feed post title for that day.
    await client.query(
      `INSERT INTO daily_summaries (user_id, date, title)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, date)
       DO UPDATE SET title = EXCLUDED.title`,
      [userId, date, ((workout.title || '').trim() || 'Entrenamiento Hevy').slice(0, 255)]
    );

    return { user, logs, byType, volumeKg };
  });
  if (!outcome) return skipped;

  const { user, logs, byType, volumeKg } = outcome;
  await finishLog(user, logs, { date });

  const sum = (pick) => logs.reduce((total, log) => total + pick(log), 0);
  return {
    imported: true,
    workoutId: workout.id,
    title: workout.title,
    date,
    totalReps: sum(log => (log.timed ? 0 : log.count)),
    volumeKg: Math.round(volumeKg),
    damage: sum(log => log.damage),
    coins: sum(log => log.coins),
    bossKilled: logs.some(log => log.killedBoss),
    byType,
  };
}
