import express from 'express';
import { query, withTransaction } from './db.js';
import { authenticate } from './middleware.js';
import { evaluateAchievements } from './utils/achievements.js';

const router = express.Router();

// GET / → todos los logros con su progreso. Desbloquea los recién cumplidos y los
// devuelve en `newly_unlocked` (el cliente los anuncia con un aviso).
router.get('/', authenticate, async (req, res) => {
  try {
    const out = await withTransaction((client) => evaluateAchievements(client, req.user.id));
    res.json(out);
  } catch (err) {
    console.error('[achievements] error:', err);
    res.status(500).json({ message: 'Error al cargar los logros' });
  }
});

export default router;
