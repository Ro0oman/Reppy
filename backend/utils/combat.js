/**
 * Daño al jefe de la comunidad: aplicarlo cuando se registra una serie y devolverlo cuando
 * se corrige o se borra. Todo va por el `client` de la transacción de quien llama.
 *
 * La fila del jefe la comparte todo el mundo, así que se bloquea la ÚLTIMA (después del
 * usuario y sus reps) y durante lo mínimo. El premio y los avisos de un jefe caído van
 * después del COMMIT, en bossRewards.js#settleBossKill.
 */
import { calculateDamage } from './damage.js';
import { getLocalDateString } from './date.js';
import { MAX_INT, toInt } from './input.js';

/** Bloquea y devuelve el jefe activo (el primero que siga en pie), o null. */
async function lockActiveBoss(client) {
  // Si otro registro lo remata mientras se espera el bloqueo, esa fila deja de cumplir el
  // WHERE y el SELECT vuelve vacío aunque haya un siguiente jefe: se busca otra vez.
  for (;;) {
    const { rows: [next] } = await client.query(
      `SELECT id FROM boss_fights WHERE status != 'defeated' ORDER BY order_index ASC, id ASC LIMIT 1`);
    if (!next) return null;
    // Sin `weakness_stat` a propósito: hoy la debilidad solo cuenta en la campaña.
    const { rows: [boss] } = await client.query(
      `SELECT id, name, image_url, current_hp, total_hp FROM boss_fights
       WHERE id = $1 AND status != 'defeated' FOR NO KEY UPDATE`, [next.id]);
    if (boss) return boss;
  }
}

/**
 * Descarga una serie sobre el jefe activo.
 *
 * @param {object} client  conexión con la transacción abierta y la fila del usuario bloqueada
 * @param {object} params
 * @param {object} params.user            usuario con niveles y equipo (ver utils/user.js)
 * @param {number} params.effectiveCount  repeticiones equivalentes (ver getDamageCount)
 * @param {string} params.exerciseType
 * @param {number|null} [params.diffMult]     multiplicador propio del ejercicio
 * @param {number} [params.addedWeight]       lastre en kg
 * @param {string|null} [params.exerciseStat] atributo que trabaja el ejercicio (str/vig/end)
 * @returns {Promise<{boss: object|null, damage: number, hit: object, killed: boolean}>}
 *   `hit` es el desglose de calculateDamage de ESTE golpe (sin jefe, el que habría hecho).
 */
export async function applyBossDamage(client, { user, effectiveCount, exerciseType, diffMult = null, addedWeight = 0, exerciseStat = null }) {
  const boss = await lockActiveBoss(client);
  const hit = calculateDamage(user, effectiveCount, exerciseType, boss, false, false, diffMult, addedWeight, exerciseStat);
  if (!boss) return { boss: null, damage: 0, hit, killed: false };

  const damage = toInt(hit.totalDamage);
  const { rows: [{ current_hp }] } = await client.query(
    `UPDATE boss_fights
     SET current_hp = GREATEST(0, current_hp - $1),
         status = CASE WHEN current_hp <= $1 THEN 'defeated' ELSE status END
     WHERE id = $2
     RETURNING current_hp`,
    [damage, boss.id]
  );

  await client.query(
    `INSERT INTO event_participants (boss_fight_id, user_id, damage_dealt)
     VALUES ($1, $2, $3)
     ON CONFLICT (boss_fight_id, user_id) DO UPDATE
     SET damage_dealt = LEAST(${MAX_INT}, COALESCE(event_participants.damage_dealt, 0)::bigint + EXCLUDED.damage_dealt)`,
    [boss.id, user.id, damage]
  );
  await client.query(
    `UPDATE users
     SET daily_boss_damage = LEAST(${MAX_INT}, $1 + CASE
           WHEN last_boss_damage_date = CURRENT_DATE THEN COALESCE(daily_boss_damage, 0)::bigint
           ELSE 0
         END),
         last_boss_damage_date = CURRENT_DATE
     WHERE id = $2`,
    [damage, user.id]
  );

  return { boss, damage, hit, killed: current_hp === 0 };
}

/**
 * Devuelve al jefe el daño de una serie corregida o borrada.
 *
 * - Nunca más de lo que esa persona le ha hecho en esta vuelta, ni más vida de la que le
 *   corresponde según el daño que conservan los demás. Antes, borrar el golpe que lo
 *   remataba lo dejaba con la vida llena y anulaba lo que habían hecho todos.
 * - Un jefe caído solo revive si el daño que queda ya no alcanza para tumbarlo.
 * - Si la serie es de una vuelta anterior, el jefe de ahora no se toca.
 */
export async function refundBossDamage(client, { userId, bossId, date, damage }) {
  if (!bossId || damage <= 0) return;

  const { rows: [boss] } = await client.query(
    'SELECT loop_started_at FROM boss_fights WHERE id = $1 FOR NO KEY UPDATE', [bossId]);
  const { rows: [mine] } = await client.query(
    'SELECT damage_dealt, past_damage FROM event_participants WHERE boss_fight_id = $1 AND user_id = $2 FOR UPDATE',
    [bossId, userId]);
  if (!boss || !mine) return;

  const isThisLoop = !boss.loop_started_at || getLocalDateString(date) >= getLocalDateString(boss.loop_started_at);
  const fromThisLoop = isThisLoop ? Math.min(mine.damage_dealt, damage) : 0;
  const fromPastLoops = Math.min(Number(mine.past_damage), damage - fromThisLoop);

  await client.query(
    `UPDATE event_participants SET damage_dealt = damage_dealt - $3, past_damage = past_damage - $4
     WHERE boss_fight_id = $1 AND user_id = $2`,
    [bossId, userId, fromThisLoop, fromPastLoops]
  );
  if (fromThisLoop === 0) return;

  await client.query(
    `UPDATE boss_fights b
     SET current_hp = hp.value,
         status = CASE WHEN b.status = 'defeated' AND hp.value > 0 THEN 'active' ELSE b.status END
     FROM (
       SELECT GREATEST(current_hp, LEAST(
                total_hp::bigint,
                current_hp::bigint + $2,
                total_hp - (SELECT COALESCE(SUM(damage_dealt), 0) FROM event_participants WHERE boss_fight_id = $1)
              )) AS value
       FROM boss_fights WHERE id = $1
     ) hp
     WHERE b.id = $1`,
    [bossId, fromThisLoop]
  );
}
