import { sendPushNotification } from './pushNotifications.js';
import { listOvertaken } from './rivalry.js';

/** Push diario «tu rival te saca N reps», a quien ha entrenado esta semana y no va primero. */
export async function runRivalReminders() {
  const overtaken = await listOvertaken();
  console.log(`[RIVAL_REMINDER] Elegibles: ${overtaken.length} usuarios.`);

  for (const { user_id: userId, rival_name: rival, reps_diff: reps } of overtaken) {
    await sendPushNotification(userId, {
      type: 'RIVAL_OVERTAKE', vars: { rival, reps }, url: '/social', tag: 'RIVAL_OVERTAKE',
    });
  }

  console.log(`[RIVAL_REMINDER] Enviadas ${overtaken.length} notificaciones.`);
  return overtaken.length;
}
