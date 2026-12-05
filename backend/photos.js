// Fotos de los entrenamientos. Un entrenamiento es (usuario, día), igual que en
// daily_summaries. La imagen va en la BD y se sirve por un token imposible de
// adivinar, porque <img> no puede mandar la cabecera de autenticación.
import express from 'express';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { query } from './db.js';
import { authenticate } from './middleware.js';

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
    // rotate() aplica la orientación EXIF; al recodificar se descartan los
    // metadatos, incluida la ubicación GPS de las fotos del móvil.
    buffer = await sharp(Buffer.from(image.split(';base64,').pop(), 'base64'))
      .rotate()
      .resize(1280, 1280, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 70 })
      .toBuffer();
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

router.get('/:token', async (req, res) => {
  try {
    const result = await query('SELECT image FROM workout_photos WHERE token = $1', [req.params.token]);
    if (!result.rows[0]) return res.status(404).end();
    res.set('Content-Type', 'image/webp');
    res.set('Cache-Control', 'private, max-age=86400');
    res.send(result.rows[0].image);
  } catch (error) {
    console.error('Error serving photo:', error);
    res.status(500).end();
  }
});

router.delete('/:id', authenticate, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ message: 'Id no válido' });
  try {
    const result = await query('DELETE FROM workout_photos WHERE id = $1 AND user_id = $2', [id, req.user.id]);
    if (!result.rowCount) return res.status(404).json({ message: 'Foto no encontrada' });
    res.json({ message: 'Foto borrada' });
  } catch (error) {
    console.error('Error deleting photo:', error);
    res.status(500).json({ message: 'No se pudo borrar la foto' });
  }
});

export default router;
