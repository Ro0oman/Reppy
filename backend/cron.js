// Tareas programadas. Las horas son las del servidor (UTC, si no se define TZ).
import cron from 'node-cron';
import { sweepExpiredPacts } from './utils/campaignQuests.js';
import { resolveExpiredChallenges } from './utils/challenges.js';
import { autoFinishExpiredFights } from './utils/pvp_cleanup.js';
import { runReferralReminders } from './utils/referralReminders.js';
import { runRivalReminders } from './utils/rivalReminders.js';
import { runStreakReminders } from './utils/streakReminders.js';
import { runWinbackReminders } from './utils/winbackReminders.js';

const TASKS = [
  ['0 12 1,16 * *', 'recordatorios de invitar a amigos', runReferralReminders],
  ['0 17 * * *', 'avisos a quien lleva 3, 7 o 14 días sin entrenar', runWinbackReminders],
  ['0 18 * * *', 'recordatorios de racha', runStreakReminders],
  ['0 19 * * *', 'avisos de rival', runRivalReminders],
  // Lo que caduca se cierra a su hora, no cuando alguien abre la página.
  ['*/2 * * * *', 'duelos terminados', autoFinishExpiredFights],
  ['*/5 * * * *', 'retos de 24 h terminados', resolveExpiredChallenges],
  ['*/5 * * * *', 'pactos de campaña rotos', sweepExpiredPacts],
];

/** Programa todas las tareas y devuelve cómo pararlas. */
export function startScheduledTasks() {
  const tasks = TASKS.map(([when, name, run]) => cron.schedule(when, async () => {
    try {
      const count = await run();
      if (count) console.log(`[CRON] ${name}: ${count}`);
    } catch (error) {
      console.error(`[CRON] ${name}:`, error);
    }
  }, { noOverlap: true }));
  return () => tasks.forEach((task) => task.stop());
}
