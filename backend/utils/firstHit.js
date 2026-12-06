// «Poco también cuenta»: el primer registro de cada día tiene premio, sea de
// cinco dominadas o de una hora. La fecha se guarda en users y no se borra al
// editar o deshacer, así que no se puede repetir borrando y registrando.
import { withTransaction } from '../db.js';
import { getLocalDateString } from './date.js';

export const FIRST_HIT_COINS = 50;
export const FIRST_HIT_GEMS = 1;

export const awardFirstHit = async (userId) => {
  try {
    return await withTransaction(async (client) => {
      // El UPDATE condicional es la puerta: dos peticiones a la vez no cobran dos veces.
      const claimed = await client.query(
        `UPDATE users
            SET last_first_hit_date = $2,
                reppy_coins = COALESCE(reppy_coins, 0) + $3,
                reppy_gems = COALESCE(reppy_gems, 0) + $4
          WHERE id = $1 AND (last_first_hit_date IS NULL OR last_first_hit_date < $2)
          RETURNING id`,
        [userId, getLocalDateString(), FIRST_HIT_COINS, FIRST_HIT_GEMS]
      );
      if (!claimed.rowCount) return null;
      await client.query(
        "INSERT INTO gem_transactions (user_id, amount, source, description) VALUES ($1, $2, 'first_hit', 'Primer golpe del día')",
        [userId, FIRST_HIT_GEMS]
      );
      return { coins: FIRST_HIT_COINS, gems: FIRST_HIT_GEMS };
    });
  } catch (error) {
    // El premio nunca puede tumbar un registro ya guardado.
    console.error('[first-hit] non-critical error:', error.message);
    return null;
  }
};
