import express from 'express';
import { query } from './db.js';
import { optionalAuthenticate } from './middleware.js';
import { sendError } from './utils/input.js';
import { updateMissionProgress } from './utils/missions.js';
import { recalculateUserStats } from './utils/stats.js';
import { blogData } from './blogData.js';

const router = express.Router();

// El slug de un artículo en cualquiera de los dos idiomas → el español, que es con el que se
// guarda la lectura: leerlo en los dos idiomas cuenta una vez.
const canonicalSlugs = new Map(blogData.flatMap(({ slug, slugEn }) => [[slugEn, slug], [slug, slug]]));

// Record a blog read event
router.post('/read', optionalAuthenticate, async (req, res) => {
  const slug = canonicalSlugs.get(req.body?.slug);
  const userId = req.user?.id;
  if (!slug) return res.status(404).json({ message: 'Invalid blog slug' });
  if (!userId) return res.json({ message: 'Blog read seen (guest)', isFirstRead: false });

  try {
    const { rowCount } = await query(
      'INSERT INTO user_read_blogs (user_id, post_slug) VALUES ($1, $2) ON CONFLICT (user_id, post_slug) DO NOTHING',
      [userId, slug]
    );
    if (rowCount === 0) return res.json({ message: 'Blog read recorded (already read)', isFirstRead: false });

    // La primera lectura de cada artículo da 100 XP de INT.
    await updateMissionProgress(userId, 'read_blog', 1);
    await recalculateUserStats(userId);
    res.json({ message: 'Blog read recorded! INT XP awarded.', isFirstRead: true });
  } catch (error) {
    sendError(res, error, 'Error recording blog read');
  }
});

export default router;
