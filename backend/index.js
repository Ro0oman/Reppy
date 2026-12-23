// Arranque del servidor. Las rutas están en app.js; las tareas programadas, en cron.js.
import { missingEnv } from './env.js';
import app from './app.js';
import { startScheduledTasks } from './cron.js';
import pool from './db.js';
import { addMissingTrainingExercises, applySchema } from './utils/schema.js';

const PORT = process.env.PORT || 5001;
const STOP_MS = 8000; // Docker espera 10 s antes de matar el proceso

async function start() {
  const missing = missingEnv();
  if (missing.length) {
    console.error(`[BOOT] Faltan variables de entorno: ${missing.join(', ')} (ver backend/.env.example).`);
    process.exit(1);
  }

  // Un aviso o un cálculo suelto que falle no debe llevarse por delante a todo el servidor.
  process.on('unhandledRejection', (reason) => console.error('[ERROR] Promesa sin capturar:', reason));

  await applySchema();
  await addMissingTrainingExercises();

  const server = app.listen(PORT, (error) => {
    if (error) throw error; // p. ej. el puerto está ocupado
    console.log(`Server is running on port ${PORT}`);
  });
  const stopTasks = startScheduledTasks();

  // Al desplegar o parar: no se aceptan más peticiones y se terminan las que están en curso.
  const stop = async (signal) => {
    console.log(`[STOP] ${signal}: terminando las peticiones en curso…`);
    setTimeout(() => process.exit(1), STOP_MS).unref();
    stopTasks();
    await new Promise((resolve) => {
      server.close(resolve);
      setInterval(() => server.closeIdleConnections(), 100).unref(); // las que quedan abiertas sin nada que hacer
    });
    await pool.end();
    process.exit(0);
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}

// En Vercel no hay proceso que arrancar: importa este módulo y usa la app directamente.
if (process.env.VERCEL !== '1') await start();

export default app;
