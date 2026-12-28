import webpush from 'web-push';
import { query } from '../db.js';
import { notificationTexts } from './notificationTexts.js';

const DAY_SECONDS = 24 * 60 * 60;
const BADGE = '/badge-96.png'; // silueta blanca: lo que Android enseña en la barra de estado

const isConfigured = (() => {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_EMAIL: email } = process.env;
  if (!publicKey || !privateKey) {
    console.warn('[PUSH] Faltan VAPID_PUBLIC_KEY o VAPID_PRIVATE_KEY: no se enviarán avisos push.');
    return false;
  }
  try {
    webpush.setVapidDetails(email || 'mailto:admin@reppy.com', publicKey, privateKey);
    return true;
  } catch (error) {
    console.error('[PUSH] Claves VAPID no válidas: no se enviarán avisos push.', error.message);
    return false;
  }
})();

/**
 * @typedef {object} PushMessage
 * @property {string} type     qué aviso es: su título y su frase están en notificationTexts.js
 * @property {object} [vars]   los datos de esa frase
 * @property {string} [actor]  nombre de quien lo provoca, que va delante de la frase
 * @property {string} url      página que abre al tocarlo, sin idioma
 * @property {string} [icon]   sin él, el service worker pone el logo
 * @property {string} [tag]    un aviso sustituye al anterior que lleve el mismo
 *
 * @typedef {object} PushOptions
 * @property {number} [ttl]  segundos que sigue teniendo sentido. Si el móvil está apagado más
 *   tiempo ya no se entrega; por defecto un día (sin límite, «te quedan 2 h» llegaba días después)
 */

/** El aviso en cada idioma, tal como lo recibe el service worker. */
const toPayloads = ({ type, vars, actor, url, icon, tag }) => Object.fromEntries(
  Object.entries(notificationTexts(type, vars)).map(([lang, { title, body }]) => [lang, JSON.stringify({
    lang, title, body: actor ? `${actor} ${body}` : body, icon, badge: BADGE, tag, data: { url, type },
  })]));

/** Envía un aviso a cada suscripción, en el idioma de su dueño, y borra las que ya no existen. */
async function deliver(subscriptions, message, { ttl = DAY_SECONDS } = {}) {
  const payloads = toPayloads(message);
  await Promise.all(subscriptions.map(async ({ id, subscription_json, locale }) => {
    try {
      // La columna es JSONB: `pg` ya la devuelve como objeto. Un JSON.parse a secas fallaba
      // siempre, así que no salía ningún aviso.
      const subscription = typeof subscription_json === 'string' ? JSON.parse(subscription_json) : subscription_json;
      await webpush.sendNotification(subscription, payloads[locale] ?? payloads.es, { TTL: Math.round(ttl), timeout: 10_000 });
    } catch (error) {
      if (error.statusCode === 410 || error.statusCode === 404) {
        await query('DELETE FROM push_subscriptions WHERE id = $1', [id]).catch(() => {});
      } else {
        console.error(`[PUSH] No se pudo enviar a la suscripción ${id}:`, error.statusCode || '', error.message);
      }
    }
  }));
}

/**
 * Aviso a todos los dispositivos de alguien, salvo que los haya desactivado en Ajustes.
 *
 * @param {string} userId
 * @param {PushMessage} message
 * @param {PushOptions} [options]
 */
export async function sendPushNotification(userId, message, options) {
  if (!isConfigured) return;
  try {
    const { rows } = await query(
      `SELECT ps.id, ps.subscription_json, u.locale
       FROM push_subscriptions ps JOIN users u ON u.id = ps.user_id
       WHERE ps.user_id = $1 AND u.push_disabled IS NOT TRUE`,
      [userId]
    );
    await deliver(rows, message, options);
  } catch (error) {
    console.error('[PUSH] No se pudo avisar:', error);
  }
}

/**
 * Aviso a toda la comunidad (menos a `exceptUserId`), respetando a quien los desactivó.
 *
 * @param {PushMessage} message
 * @param {PushOptions & {exceptUserId?: string}} [options]
 */
export async function sendPushToEveryone(message, { exceptUserId = null, ...options } = {}) {
  if (!isConfigured) return;
  try {
    const { rows } = await query(
      `SELECT ps.id, ps.subscription_json, u.locale
       FROM push_subscriptions ps JOIN users u ON u.id = ps.user_id
       WHERE u.push_disabled IS NOT TRUE AND ps.user_id IS DISTINCT FROM $1`,
      [exceptUserId]
    );
    // Por tandas, para no abrir cientos de conexiones de golpe.
    for (let i = 0; i < rows.length; i += 50) await deliver(rows.slice(i, i + 50), message, options);
  } catch (error) {
    console.error('[PUSH] No se pudo avisar a la comunidad:', error);
  }
}
