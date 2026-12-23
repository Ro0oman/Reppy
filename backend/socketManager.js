import getPusher from './pusher.js';

/** Publica un evento en directo. Si Pusher falla o no está configurado se pierde; nunca lanza. */
const publish = async (channel, event, data) => {
  try {
    await getPusher()?.trigger(channel, event, data);
  } catch (error) {
    console.warn(`[PUSHER] No se pudo enviar ${event} a ${channel}:`, error.message);
  }
};

export const sendToUser = (userId, event, data) => publish(`private-user-${userId}`, event, data);

export const broadcastPvP = (fightId, type, data) => publish(`presence-pvp-${fightId}`, 'pvp_event', { type, ...data });

// `global-events` es un canal público: lo que se mande aquí lo puede leer cualquiera.
export const broadcastDamage = (damage) => publish('global-events', 'boss_damage', damage);
export const broadcastBossKill = (kill) => publish('global-events', 'boss_kill', kill);
