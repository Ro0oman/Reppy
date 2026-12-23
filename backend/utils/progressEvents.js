/**
 * Bus de progreso: el único punto por el que pasa «el jugador ha hecho X».
 *
 * Quien registra algo emite aquí sus eventos y no sabe quién los escucha. Hoy escuchan las
 * misiones (integradas) y las misiones de campaña (utils/campaignQuests.js, con `onProgress`).
 *
 * Emite SIEMPRE después del COMMIT: los suscriptores usan sus propias conexiones, y pedirlas
 * con una transacción abierta puede agotar el pool y colgar el servidor. Un suscriptor que
 * falle se anota en el log y no afecta a nadie más.
 *
 * @typedef {{type: string, value?: number, context?: object}} ProgressEvent
 *   type: 'reps', 'damage', 'night_owl', 'boss_last_hit', 'campaign_kill'…
 *   context: datos para suscriptores más finos (exercise_type, enemy_family, zone_slug…)
 */
import { updateMissions } from './missions.js';

/** @type {Array<(userId: string, events: ProgressEvent[]) => Promise<void>|void>} */
const subscribers = [];

/** Registra un suscriptor. Se llama una vez, al cargar el módulo que escucha. */
export function onProgress(fn) {
  if (typeof fn === 'function') subscribers.push(fn);
}

/** Emite de una vez todos los eventos de una misma acción. No lanza nunca. */
export async function emitProgress(userId, events) {
  if (events.length === 0) return;

  const totals = {};
  for (const { type, value = 1 } of events) totals[type] = (totals[type] || 0) + value;
  await updateMissions(userId, totals);

  for (const fn of subscribers) {
    try {
      await fn(userId, events);
    } catch (e) {
      console.error('[progress] subscriber error:', e);
    }
  }
}
