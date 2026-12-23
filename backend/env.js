// Variables de entorno (la lista, en `.env.example`). Va en su propio módulo porque los `import` se
// ejecutan antes que el código de quien los pide: así db.js y los demás ya las encuentran cargadas,
// se arranque desde donde se arranque.
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config({ path: fileURLToPath(new URL('.env', import.meta.url)), quiet: true });

/** Las que faltan de entre las imprescindibles: sin ellas no se puede ni iniciar sesión. */
export const missingEnv = () => ['DATABASE_URL', 'JWT_SECRET'].filter((name) => !process.env[name]);
