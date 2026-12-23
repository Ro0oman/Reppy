import Pusher from 'pusher';
import dotenv from 'dotenv';
dotenv.config();

let instance;

/** Cliente de Pusher, o null si faltan sus variables de entorno (entonces no hay tiempo real). */
const getPusher = () => {
  if (instance === undefined) {
    const { PUSHER_APP_ID: appId, PUSHER_SECRET: secret } = process.env;
    const key = process.env.PUSHER_KEY || process.env.VITE_PUSHER_KEY;
    const cluster = process.env.PUSHER_CLUSTER || process.env.VITE_PUSHER_CLUSTER;

    instance = appId && key && secret ? new Pusher({ appId, key, secret, cluster, useTLS: true }) : null;
    if (!instance) console.warn('[PUSHER] Faltan PUSHER_APP_ID, PUSHER_KEY o PUSHER_SECRET: sin eventos en directo.');
  }
  return instance;
};

export default getPusher;
