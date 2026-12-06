// Fotos de los entrenamientos. Un entrenamiento es (usuario, día), igual que en
// daily_summaries. La imagen va en la BD y se sirve por un token imposible de
// adivinar, porque <img> no puede mandar la cabecera de autenticación.
import express from 'express';
import crypto from 'node:crypto';
import { cachedThumb, compressPhoto, forgetThumb, makeThumb } from './utils/photoImage.js';
import { query } from './db.js';
import { authenticate, optionalAuthenticate } from './middleware.js';

const router = express.Router();

const MAX_PHOTOS_PER_WORKOUT = 4;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

router.post('/', authenticate, async (req, res) => {
  const { date, image } = req.body || {};
  if (typeof date !== 'string' || !DATE_RE.test(date) || Number.isNaN(Date.parse(date))) {
    return res.status(400).json({ message: 'Fecha no válida' });
  }
  if (typeof image !== 'string' || !image.startsWith('data:image/')) {
    return res.status(400).json({ message: 'Formato de imagen no válido' });
  }

  let buffer;
  try {
    buffer = await compressPhoto(Buffer.from(image.split(';base64,').pop(), 'base64'));
  } catch (error) {
    console.error('Photo processing failed:', error);
    return res.status(400).json({ message: 'No se pudo procesar la imagen' });
  }

  try {
    const state = await query(
      `SELECT EXISTS(SELECT 1 FROM reps WHERE user_id = $1 AND date = $2) AS trained,
              (SELECT COUNT(*) FROM workout_photos WHERE user_id = $1 AND date = $2)::int AS total`,
      [req.user.id, date]
    );
    if (!state.rows[0].trained) return res.status(404).json({ message: 'No hay entrenamiento en esa fecha' });
    if (state.rows[0].total >= MAX_PHOTOS_PER_WORKOUT) {
      return res.status(409).json({ message: `Máximo ${MAX_PHOTOS_PER_WORKOUT} fotos por entrenamiento` });
    }
    const result = await query(
      'INSERT INTO workout_photos (token, user_id, date, image) VALUES ($1, $2, $3, $4) RETURNING id, token',
      [crypto.randomBytes(18).toString('hex'), req.user.id, date, buffer]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error saving photo:', error);
    res.status(500).json({ message: 'No se pudo guardar la foto' });
  }
});

// Fotos de uno de mis entrenamientos.
router.get('/', authenticate, async (req, res) => {
  const { date } = req.query;
  if (typeof date !== 'string' || !DATE_RE.test(date)) return res.status(400).json({ message: 'Fecha no válida' });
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
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ message: 'Id no válido' });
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
