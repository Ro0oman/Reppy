import { sendPushNotification } from './pushNotifications.js';
import { listOvertaken } from './rivalry.js';

/** Push diario «tu rival te saca N reps», a quien ha entrenado esta semana y no va primero. */
export async function runRivalReminders() {
  const overtaken = await listOvertaken();
  console.log(`[RIVAL_REMINDER] Elegibles: ${overtaken.length} usuarios.`);

  for (const { user_id: userId, rival_name: rival, reps_diff: diff } of overtaken) {
    await sendPushNotification(userId, {
      title: '¡Te han adelantado! 😤',
      body: `${rival} te saca ${diff} reps esta semana. ¿Vas a dejar que gane?`,
      tag: 'RIVAL_OVERTAKE',
      data: { url: '/social', type: 'RIVAL_OVERTAKE' },
    });
  }

  console.log(`[RIVAL_REMINDER] Enviadas ${overtaken.length} notificaciones.`);
  return overtaken.length;
}
