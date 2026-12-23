import { query } from '../db.js';
import { broadcastBossKill } from '../socketManager.js';
import { publicIdentity } from './presence.js';
import { sendPushToEveryone } from './pushNotifications.js';

/**
 * Publica que ha caído un jefe: entrada en el feed, aviso en directo y push a la comunidad.
 * Lo llama settleBossKill una sola vez por jefe y vuelta. No lanza nunca.
 *
 * Todo esto lo lee cualquiera, así que los perfiles privados salen como anónimos.
 *
 * @param {{id: number, name: string, image_url?: string}} boss
 * @param {{id: string, name: string, is_private?: boolean}} killer
 */
export async function createBossKillEvent(boss, killer) {
  try {
    const { rows } = await query(
      `SELECT u.id, u.name, u.avatar_url, u.is_private, ep.damage_dealt
       FROM event_participants ep
       JOIN users u ON ep.user_id = u.id
       WHERE ep.boss_fight_id = $1 AND ep.damage_dealt > 0
       ORDER BY ep.damage_dealt DESC
       LIMIT 3`,
      [boss.id]
    );
    const top3 = rows.map((row, i) => ({ ...publicIdentity(row, null, i + 1), damage_dealt: row.damage_dealt }));
    const { id: killerId, name: killerName } = publicIdentity(killer);

    // `killer_user_id` guarda el id real (es una clave foránea); el feed lo anonimiza al leer.
    const { rows: [post] } = await query(
      `INSERT INTO boss_kill_posts (boss_fight_id, boss_name, boss_image, killer_user_id, killer_name, top3)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [boss.id, boss.name, boss.image_url, killer.id, killerName, JSON.stringify(top3)]
    );

    // Solo lo que usa el cliente: con los avatares (algunos en base64) se pasaba del límite
    // de 10 KB de Pusher y el aviso no llegaba a nadie.
    broadcastBossKill({ postId: post.id, bossId: boss.id, bossName: boss.name, killerUserId: killerId, killerName });

    await sendPushToEveryone({
      title: `☠️ ${boss.name} ha caído`,
      body: `${killerName} dio el último golpe. ¡Ve a reclamar tu recompensa!`,
      icon: '/icon-192.png',
      data: { url: '/social' },
    }, { exceptUserId: killer.id });
  } catch (err) {
    console.error('[BOSS_KILL_EVENT] Error creating boss kill event:', err);
  }
}
