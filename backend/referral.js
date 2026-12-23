import express from 'express';
import { query } from './db.js';
import { authenticate } from './middleware.js';
import { sendError } from './utils/input.js';
import { generateReferralCode } from './utils/referralCode.js';

const router = express.Router();

// GET /api/referral/stats — referral code + how many referred users + reward status
router.get('/stats', authenticate, async (req, res) => {
  const userId = req.user.id;
  try {
    let { rows: [{ referral_code: code }] } = await query('SELECT referral_code FROM users WHERE id = $1', [userId]);
    if (!code) {
      // Con dos pestañas a la vez las dos tienen que enseñar el mismo código: el que se guarda.
      const { rows: [saved] } = await query(
        'UPDATE users SET referral_code = COALESCE(referral_code, $1) WHERE id = $2 RETURNING referral_code',
        [generateReferralCode(), userId]);
      code = saved.referral_code;
    }

    const { rows: [counts] } = await query(
      `SELECT COUNT(*)::int AS total_referred, COUNT(*) FILTER (WHERE referral_reward_given)::int AS total_activated
       FROM users WHERE referred_by = $1`,
      [userId]);
    res.json({ referral_code: code, ...counts });
  } catch (error) {
    sendError(res, error, 'Error al cargar tus invitaciones');
  }
});

export default router;
