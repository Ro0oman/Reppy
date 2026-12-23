import webpush from 'web-push';
import dotenv from 'dotenv';
import { query } from '../db.js';

dotenv.config();

const publicVapidKey = process.env.VAPID_PUBLIC_KEY;
const privateVapidKey = process.env.VAPID_PRIVATE_KEY;
const vapidEmail = process.env.VAPID_EMAIL || 'mailto:admin@reppy.com';

if (!publicVapidKey || !privateVapidKey) {
  console.warn('[PUSH_NOTIFICATIONS] VAPID keys not found in environment variables.');
} else {
  webpush.setVapidDetails(
    vapidEmail,
    publicVapidKey,
    privateVapidKey
  );
}

/**
 * Envía un aviso a una lista de suscripciones y borra las caducadas. No lanza nunca.
 * @param {Array<{id: number, subscription_json: object|string}>} subscriptions
 */
async function deliver(subscriptions, payload) {
  const body = JSON.stringify(payload);
  await Promise.all(subscriptions.map(async ({ id, subscription_json }) => {
    try {
      // La columna es JSONB: `pg` ya la devuelve como objeto. Un JSON.parse a secas fallaba
      // siempre, así que no salía ningún aviso.
      const subscription = typeof subscription_json === 'string' ? JSON.parse(subscription_json) : subscription_json;
      await webpush.sendNotification(subscription, body);
    } catch (error) {
      if (error.statusCode === 410 || error.statusCode === 404) {
        await query('DELETE FROM push_subscriptions WHERE id = $1', [id]).catch(() => {});
      } else {
        console.error(`[PUSH_NOTIFICATIONS] Error sending to sub ${id}:`, error.statusCode || '', error.message);
      }
    }
  }));
}

/**
 * Aviso a todos los dispositivos de un usuario, salvo que los haya desactivado en Ajustes.
 *
 * @param {string} userId
 * @param {{title: string, body: string, icon?: string, badge?: string, data?: object}} payload
 */
export async function sendPushNotification(userId, payload) {
  try {
    const { rows } = await query(
      `SELECT ps.id, ps.subscription_json
       FROM push_subscriptions ps JOIN users u ON u.id = ps.user_id
       WHERE ps.user_id = $1 AND u.push_disabled IS NOT TRUE`,
      [userId]
    );
    if (rows.length > 0) await deliver(rows, payload);
  } catch (error) {
    console.error('[PUSH_NOTIFICATIONS] Failed to process push notifications:', error);
  }
}

/** Aviso a toda la comunidad (menos a `exceptUserId`), respetando a quien los desactivó. */
export async function sendPushToEveryone(payload, { exceptUserId = null } = {}) {
  try {
    const { rows } = await query(
      `SELECT ps.id, ps.subscription_json
       FROM push_subscriptions ps JOIN users u ON u.id = ps.user_id
       WHERE u.push_disabled IS NOT TRUE AND ps.user_id IS DISTINCT FROM $1`,
      [exceptUserId]
    );
    // Por tandas, para no abrir cientos de conexiones de golpe.
    for (let i = 0; i < rows.length; i += 50) await deliver(rows.slice(i, i + 50), payload);
  } catch (error) {
    console.error('[PUSH_NOTIFICATIONS] Failed to notify everyone:', error);
  }
}
