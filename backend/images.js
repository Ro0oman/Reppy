// Sirve los avatares y portadas subidos por la gente (ver utils/userImages.js).
import express from 'express';
import { findUserImage } from './utils/userImages.js';

const router = express.Router();

router.get('/:token', async (req, res) => {
  try {
    const found = await findUserImage(req.params.token);
    if (!found) return res.status(404).end();
    res.set('Content-Type', found.mime);
    // La dirección cambia con cada imagen, así que esta no caduca nunca.
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(found.image);
  } catch (error) {
    console.error('Error serving image:', error);
    res.status(500).end();
  }
});

export default router;
