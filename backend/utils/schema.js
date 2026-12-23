import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { query, withTransaction } from '../db.js';

const ATTEMPTS = 4;

/**
 * Aplica `schema.sql`, la única fuente de verdad del esquema (auditoría 2026-07, opción A). Es
 * idempotente de principio a fin, así que se repite en cada arranque.
 *
 * Al desplegar, la versión anterior sigue atendiendo peticiones mientras arranca la nueva, y sus
 * transacciones pueden cruzarse con esta. Por eso no se espera más de 5 s por una tabla (mientras
 * tanto la app entera haría cola detrás) y, si Postgres la corta, se vuelve a intentar.
 */
export async function applySchema() {
  const sql = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      await withTransaction(async (client) => {
        await client.query("SET LOCAL lock_timeout = '5s'");
        await client.query("SELECT pg_advisory_xact_lock(hashtext('schema.sql'))"); // dos arranques a la vez
        await client.query(sql);
      });
      console.log('[BOOT] schema.sql aplicado.');
      return;
    } catch (error) {
      console.error(`[BOOT] schema.sql, intento ${attempt} de ${ATTEMPTS}:`, error.message);
      if (attempt < ATTEMPTS) await sleep(attempt * 1000);
    }
  }
  // Se arranca igualmente: con una base ya migrada todo funciona, y caerse dejaría la app entera
  // abajo por una migración.
  console.error('[BOOT] schema.sql NO se ha aplicado: puede fallar lo que dependa de sus últimos cambios.');
}

/** Da de alta los ejercicios que usan los planes de entrenamiento y no están en el catálogo. */
export async function addMissingTrainingExercises() {
  try {
    const { rows } = await query(
      `INSERT INTO exercises (slug, title_key, description_key, unit, difficulty_multiplier, coin_multiplier, is_active)
       SELECT DISTINCT exercise_type, exercise_type, 'Ejercicio de entrenamiento: ' || exercise_type, 'reps', 1.0, 1.0, TRUE
       FROM training_plan_blocks WHERE exercise_type IS NOT NULL
       ON CONFLICT (slug) DO NOTHING
       RETURNING slug`);
    if (rows.length) console.log('[BOOT] Ejercicios añadidos al catálogo:', rows.map(({ slug }) => slug).join(', '));
  } catch (error) {
    console.error('[BOOT] No se han podido revisar los ejercicios de los planes:', error.message);
  }
}
