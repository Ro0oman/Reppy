import { query } from '../db.js';
import { augmentUserWithLevels } from './stats.js';

const USER_WITH_GEAR = `
  SELECT u.*,
         iHead.stats AS head_stats, iWeapon.stats AS weapon_stats,
         iArmor.stats AS armor_stats, iBoots.stats AS boots_stats,
         (SELECT COALESCE(MAX(prestige_level), 0) FROM campaign_runs WHERE user_id = u.id)::int AS prestige_lap
  FROM users u
  LEFT JOIN items iHead ON u.equipped_head_id = iHead.id
  LEFT JOIN items iWeapon ON u.equipped_weapon_id = iWeapon.id
  LEFT JOIN items iArmor ON u.equipped_armor_id = iArmor.id
  LEFT JOIN items iBoots ON u.equipped_boots_id = iBoots.id
  WHERE u.id = $1`;

/** Usuario con el equipo puesto y sus niveles ya calculados, o null si no existe. */
export const getUserWithGear = async (userId) => {
  const { rows: [user] } = await query(USER_WITH_GEAR, [userId]);
  return augmentUserWithLevels(user);
};

/**
 * La persona `otherId`, si `viewerId` puede dirigirse a ella (añadirla, retarla): tiene el
 * perfil público o ya son amigos. Si no existe o es privada devuelve null en los dos casos,
 * para que la respuesta no revele cuál de las dos es.
 */
export const findReachableUser = async (viewerId, otherId) => {
  if (typeof otherId !== 'string') return null;
  const { rows: [user] } = await query(
    `SELECT u.id, u.name FROM users u
     WHERE u.id = $2
       AND (u.is_private IS NOT TRUE OR EXISTS (
         SELECT 1 FROM friendships f
         WHERE (f.user_id_1 = $1 AND f.user_id_2 = u.id) OR (f.user_id_1 = u.id AND f.user_id_2 = $1)))`,
    [viewerId, otherId]);
  return user || null;
};

/**
 * Lo mismo que `getUserWithGear`, en una transacción y con la fila del usuario bloqueada:
 * dos registros a la vez de la misma persona se hacen uno detrás de otro.
 *
 * NO KEY UPDATE y no UPDATE: así no frena los INSERT de otras tablas que apuntan a users.
 */
export const lockUserWithGear = async (client, userId) => {
  const { rows: [user] } = await client.query(`${USER_WITH_GEAR} FOR NO KEY UPDATE OF u`, [userId]);
  if (!user) throw new Error(`El usuario ${userId} no existe`);
  return augmentUserWithLevels(user);
};
