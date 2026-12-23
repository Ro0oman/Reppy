// Avatar y portada propios. La imagen vive en `user_images` y en `users` solo queda su
// dirección (/api/images/<token>): así cabe en el feed, en los avisos y en Pusher, y el
// navegador la descarga una vez.
import crypto from 'node:crypto';
import { query, withTransaction } from '../db.js';
import { RequestError } from './input.js';
import { decodeDataUrl, toCover } from './photoImage.js';

const KINDS = {
  avatar: { column: 'avatar_url', width: 256, height: 256 },
  banner: { column: 'banner_url', width: 1200, height: 360 },
};

/**
 * Guarda la imagen que manda el cliente (base64) y devuelve la fila del usuario ya actualizada.
 * @param {string} userId
 * @param {'avatar'|'banner'} kind
 * @param {unknown} dataUrl
 */
export async function saveUserImage(userId, kind, dataUrl) {
  const { column, width, height } = KINDS[kind];
  const original = decodeDataUrl(dataUrl);
  if (!original) throw new RequestError(400, 'Formato de imagen no válido');
  const image = await toCover(original, width, height).catch((error) => {
    console.error('Image processing failed:', error.message);
    throw new RequestError(400, 'No se pudo procesar la imagen');
  });

  // Token nuevo con cada cambio: la dirección es distinta y nadie ve la imagen vieja en caché.
  const token = crypto.randomBytes(18).toString('hex');
  return withTransaction(async (client) => {
    await client.query(
      `INSERT INTO user_images (token, user_id, kind, mime, image) VALUES ($1, $2, $3, 'image/webp', $4)
       ON CONFLICT (user_id, kind) DO UPDATE
         SET token = EXCLUDED.token, mime = EXCLUDED.mime, image = EXCLUDED.image, created_at = CURRENT_TIMESTAMP`,
      [token, userId, kind, image]);
    const { rows: [user] } = await client.query(
      `UPDATE users SET ${column} = $1 WHERE id = $2 RETURNING *`, [`/api/images/${token}`, userId]);
    return user;
  });
}

/** Cambia la imagen propia por `url` (un avatar de la galería, o null) y borra la que hubiera. */
export async function replaceUserImage(userId, kind, url) {
  return withTransaction(async (client) => {
    await client.query('DELETE FROM user_images WHERE user_id = $1 AND kind = $2', [userId, kind]);
    const { rows: [user] } = await client.query(
      `UPDATE users SET ${KINDS[kind].column} = $1 WHERE id = $2 RETURNING *`, [url, userId]);
    return user;
  });
}

export const findUserImage = async (token) =>
  (await query('SELECT mime, image FROM user_images WHERE token = $1', [token])).rows[0] || null;
