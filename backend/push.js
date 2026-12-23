import express from 'express';
import { query, withTransaction } from './db.js';
import { parseText, RequestError, sendError } from './utils/input.js';
import { authenticate } from './middleware.js';

const router = express.Router();

/** Navegadores por persona. Al dar de alta uno más se olvida el más antiguo. */
const MAX_DEVICES = 10;

const byteLength = (base64url) => (typeof base64url === 'string' ? Buffer.from(base64url, 'base64url').length : 0);

/**
 * Lo que da `PushSubscription.toJSON()` en el navegador, o un 400. El servidor va a hacer
 * peticiones a `endpoint`, así que solo valen direcciones https de un dominio, no de la red interna.
 */
function parseSubscription(body) {
  const endpoint = parseText(body?.endpoint, { max: 2000 });
  const { p256dh, auth } = body?.keys ?? {};
  let url;
  try { url = new URL(endpoint); } catch { /* no es una dirección */ }

  const isPublicHost = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(url?.hostname ?? '')
    && !/\.(local|internal|localhost)$/i.test(url.hostname);
  if (url?.protocol !== 'https:' || url.port || !isPublicHost || byteLength(p256dh) !== 65 || byteLength(auth) < 16) {
    throw new RequestError(400, 'La suscripción no es válida');
  }
  return { endpoint, keys: { p256dh, auth } };
}

router.get('/preferences', authenticate, async (req, res) => {
  try {
    const { rows: [user] } = await query('SELECT push_disabled FROM users WHERE id = $1', [req.user.id]);
    res.json({ push_disabled: user?.push_disabled === true });
  } catch (error) {
    sendError(res, error, 'Error al leer tus avisos');
  }
});

router.patch('/preferences', authenticate, async (req, res) => {
  try {
    const { push_disabled: isDisabled } = req.body ?? {};
    if (typeof isDisabled !== 'boolean') throw new RequestError(400, 'push_disabled tiene que ser true o false');
    await query('UPDATE users SET push_disabled = $1 WHERE id = $2', [isDisabled, req.user.id]);
    res.json({ push_disabled: isDisabled });
  } catch (error) {
    sendError(res, error, 'Error al guardar tus avisos');
  }
});

/** Da de alta este navegador. Se repite en cada visita: el navegador puede cambiar la dirección. */
router.post('/subscribe', authenticate, async (req, res) => {
  try {
    const subscription = parseSubscription(req.body);
    await withTransaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [subscription.endpoint]);
      // Un navegador es de quien tiene la sesión abierta. Si antes entró otra persona se le quita:
      // le seguían llegando a este móvil los avisos de las dos.
      await client.query(`DELETE FROM push_subscriptions WHERE subscription_json::jsonb ->> 'endpoint' = $1`, [subscription.endpoint]);
      await client.query('INSERT INTO push_subscriptions (user_id, subscription_json) VALUES ($1, $2)', [req.user.id, JSON.stringify(subscription)]);
      await client.query(
        `DELETE FROM push_subscriptions WHERE id IN (
           SELECT id FROM push_subscriptions WHERE user_id = $1 ORDER BY created_at DESC, id DESC OFFSET $2)`,
        [req.user.id, MAX_DEVICES]
      );
      await client.query('UPDATE users SET push_disabled = FALSE WHERE id = $1', [req.user.id]);
    });
    res.status(201).json({ message: 'Avisos activados' });
  } catch (error) {
    sendError(res, error, 'Error al activar los avisos');
  }
});

/** Este navegador deja de recibir avisos (al cerrar la sesión). */
router.post('/unsubscribe', authenticate, async (req, res) => {
  try {
    await query(
      `DELETE FROM push_subscriptions WHERE user_id = $1 AND subscription_json::jsonb ->> 'endpoint' = $2`,
      [req.user.id, parseText(req.body?.endpoint, { max: 2000 })]
    );
    res.json({ message: 'Este dispositivo ya no recibirá avisos' });
  } catch (error) {
    sendError(res, error, 'Error al desactivar los avisos');
  }
});

/** Clave pública con la que el navegador crea la suscripción. */
router.get('/key', (req, res) => {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  if (!publicKey) return res.status(404).json({ message: 'Los avisos push no están configurados' });
  res.json({ publicKey });
});

export default router;
