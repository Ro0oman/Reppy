// Fotos de los entrenamientos. Un entrenamiento es (usuario, día), igual que en
// daily_summaries. La imagen va en la BD y se sirve por un token imposible de
// adivinar, porque <img> no puede mandar la cabecera de autenticación.
import express from 'express';
import crypto from 'node:crypto';
import { cachedThumb, compressPhoto, decodeDataUrl, forgetThumb, makeThumb } from './utils/photoImage.js';
import { query, withTransaction } from './db.js';
import { authenticate, optionalAuthenticate } from './middleware.js';
import { parseDay, parseId, RequestError, sendError } from './utils/input.js';
import { imageLimiter } from './utils/rateLimiters.js';

const router = express.Router();

const MAX_PHOTOS_PER_WORKOUT = 4;

/** Lanza un error si ese día no se entrenó o si ya están todas las fotos. */
async function checkRoomForPhoto(q, userId, date) {
  const { rows: [state] } = await q(
    `SELECT EXISTS(SELECT 1 FROM reps WHERE user_id = $1 AND date = $2) AS trained,
            (SELECT COUNT(*) FROM workout_photos WHERE user_id = $1 AND date = $2)::int AS total`,
    [userId, date]
  );
  if (!state.trained) throw new RequestError(404, 'No hay entrenamiento en esa fecha');
  if (state.total >= MAX_PHOTOS_PER_WORKOUT) throw new RequestError(409, `Máximo ${MAX_PHOTOS_PER_WORKOUT} fotos por entrenamiento`);
}

router.post('/', authenticate, imageLimiter, async (req, res) => {
  const userId = req.user.id;
  try {
    const date = parseDay(req.body?.date);
    if (!date) throw new RequestError(400, 'Fecha no válida');
    const image = decodeDataUrl(req.body?.image);
    if (!image) throw new RequestError(400, 'Formato de imagen no válido');

    await checkRoomForPhoto(query, userId, date); // antes de gastar CPU en comprimirla
    const photo = await compressPhoto(image).catch((error) => {
      console.error('Photo processing failed:', error.message);
      throw new RequestError(400, 'No se pudo procesar la imagen');
    });

    // Con la fila del usuario bloqueada, varias subidas a la vez no se saltan el máximo.
    const saved = await withTransaction(async (client) => {
      await client.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);
      await checkRoomForPhoto(client.query.bind(client), userId, date);
      const { rows } = await client.query(
        'INSERT INTO workout_photos (token, user_id, date, image) VALUES ($1, $2, $3, $4) RETURNING id, token',
        [crypto.randomBytes(18).toString('hex'), userId, date, photo]
      );
      return rows[0];
    });
    res.status(201).json(saved);
  } catch (error) {
    sendError(res, error, 'No se pudo guardar la foto');
  }
});

// Fotos de uno de mis entrenamientos.
router.get('/', authenticate, async (req, res) => {
  const date = parseDay(req.query.date);
  if (!date) return res.status(400).json({ message: 'Fecha no válida' });
  try {
    const result = await query(
      'SELECT id, token FROM workout_photos WHERE user_id = $1 AND date = $2 ORDER BY id',
      [req.user.id, date]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error listing photos:', error);
    res.status(500).json({ message: 'Error al cargar las fotos' });
  }
});

// Fotos de un perfil, de la más reciente a la más antigua. Las de un perfil
// privado solo las lista su dueño.
router.get('/user/:id', optionalAuthenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT p.id, p.token
         FROM workout_photos p
         JOIN users u ON u.id = p.user_id
        WHERE p.user_id = $1 AND (u.is_private = false OR u.id = $2)
        ORDER BY p.date DESC, p.id DESC
        LIMIT 20`,
      [req.params.id, req.user?.id || null]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error listing profile photos:', error);
    res.status(500).json({ message: 'Error al cargar las fotos' });
  }
});

// `?thumb=1` sirve la miniatura de la cabecera del perfil.
router.get('/:token', async (req, res) => {
  const { token } = req.params;
  const wantsThumb = req.query.thumb !== undefined;
  const send = (image) => {
    res.set('Content-Type', 'image/webp');
    // Una foto no cambia nunca (otra foto, otro token): el navegador no vuelve a pedirla.
    res.set('Cache-Control', 'private, max-age=31536000, immutable');
    res.send(image);
  };
  try {
    if (wantsThumb && cachedThumb(token)) return send(cachedThumb(token));
    const result = await query('SELECT image FROM workout_photos WHERE token = $1', [token]);
    if (!result.rows[0]) return res.status(404).end();
    const { image } = result.rows[0];
    send(wantsThumb ? await makeThumb(token, image) : image);
  } catch (error) {
    console.error('Error serving photo:', error);
    res.status(500).end();
  }
});

router.delete('/:id', authenticate, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Id no válido' });
  try {
    const result = await query('DELETE FROM workout_photos WHERE id = $1 AND user_id = $2 RETURNING token', [id, req.user.id]);
    if (!result.rowCount) return res.status(404).json({ message: 'Foto no encontrada' });
    forgetThumb(result.rows[0].token);
    res.json({ message: 'Foto borrada' });
  } catch (error) {
    console.error('Error deleting photo:', error);
    res.status(500).json({ message: 'No se pudo borrar la foto' });
  }
});

export default router;
