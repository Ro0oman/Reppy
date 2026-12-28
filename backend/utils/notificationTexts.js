// Lo que dicen los avisos, en la campana y en el móvil, en los dos idiomas. Quien avisa pasa el tipo y
// los datos que cambian (nombre, racha, nivel, monedas…); la frase se escribe solo aquí.
//
// Cuando el aviso lo provoca otra persona, `body` sigue a su nombre: «Ana» + «te ha retado…».
import { ANONYMOUS_NAME } from './presence.js';

const TEXTS = {
  // --- En la campana y en el móvil (notifications.js) ---
  LIKE: () => ({
    es: { title: '💪 ¡Nuevo Like!', body: 'le ha dado like a tu entrenamiento' },
    en: { title: '💪 New like!', body: 'liked your workout' },
  }),
  COMMENT: ({ isOwner }) => ({
    es: { title: '💬 Nuevo comentario', body: isOwner ? 'ha comentado en tu publicación' : 'ha respondido en una publicación que sigues' },
    en: { title: '💬 New comment', body: isOwner ? 'commented on your post' : 'replied to a post you follow' },
  }),
  FRIEND_ADDED: ({ invited }) => ({
    es: { title: '🤝 Nueva amistad', body: invited ? 'se ha unido con tu invitación y ya sois amigos' : 'te ha añadido como amigo' },
    en: { title: '🤝 New friend', body: invited ? 'joined with your invite and you’re now friends' : 'added you as a friend' },
  }),
  PVP_CHALLENGE: () => ({
    es: { title: '🥊 Desafío PvP', body: 'te ha retado a un duelo PvP ⚔' },
    en: { title: '🥊 PvP challenge', body: 'challenged you to a PvP duel ⚔' },
  }),
  PVP_ACCEPTED: () => ({
    es: { title: '🥊 ¡Tu duelo ha empezado!', body: 'ha aceptado tu duelo ⚔ ¡Ya ha empezado!' },
    en: { title: '🥊 Your duel has started!', body: 'accepted your duel ⚔ It’s already started!' },
  }),
  CHALLENGE_RECEIVED: () => ({
    es: { title: '⚔️ Nuevo reto de 24 horas', body: 'te ha enviado un reto de 24h ⚔️' },
    en: { title: '⚔️ New 24-hour challenge', body: 'sent you a 24-hour challenge ⚔️' },
  }),
  CHALLENGE_ACCEPTED: () => ({
    es: { title: '⚔️ ¡Reto aceptado!', body: 'ha aceptado tu reto ⚔️ ¡Tenéis 24 horas!' },
    en: { title: '⚔️ Challenge accepted!', body: 'accepted your challenge ⚔️ You have 24 hours!' },
  }),
  LEVEL_UP: ({ level }) => ({
    es: { title: '⭐ ¡Subida de nivel!', body: `¡Has alcanzado el nivel ${level}!` },
    en: { title: '⭐ Level up!', body: `You’ve reached level ${level}!` },
  }),
  NEW_CHEST: ({ chests }) => ({
    es: { title: '🎁 ¡Nuevo cofre!', body: `¡Has recibido ${chests} cofre(s) de jefe!` },
    en: { title: '🎁 New chest!', body: `You’ve received ${chests} boss ${chests === 1 ? 'chest' : 'chests'}!` },
  }),
  BOSS_DEFEATED: ({ boss }) => ({
    es: { title: '⚔️ ¡Jefe derrotado!', body: `¡Has asestado el golpe de gracia a ${boss}! Recompensa otorgada.` },
    en: { title: '⚔️ Boss defeated!', body: `You landed the final hit on ${boss}! Reward granted.` },
  }),
  STREAK_REWARD: ({ streak, coins }) => ({
    es: { title: '🔥 ¡Premio de racha!', body: `¡Racha de ${streak} días! Has ganado ${coins} Reppy Coins` },
    en: { title: '🔥 Streak reward!', body: `${streak}-day streak! You’ve earned ${coins} Reppy Coins` },
  }),
  MISSION_COMPLETED: () => ({
    es: { title: '🎯 ¡Misión completada!', body: 'Misión completada: ¡Reclama tu recompensa!' },
    en: { title: '🎯 Mission complete!', body: 'Mission complete: claim your reward!' },
  }),
  QUEST_COMPLETED: () => ({
    es: { title: '📜 ¡Misión de campaña completada!', body: 'Misión de campaña completada: ¡reclama tu recompensa!' },
    en: { title: '📜 Campaign quest complete!', body: 'Campaign quest complete: claim your reward!' },
  }),
  // `quest`: el nombre de la misión, que la base de datos guarda como { es, en }.
  QUEST_FAILED: ({ quest }) => ({
    es: { title: '😈 Pacto roto', body: `Pacto roto: ${quest?.es || 'misión'}. Sufres las consecuencias.` },
    en: { title: '😈 Broken pact', body: `Broken pact: ${quest?.en || quest?.es || 'quest'}. You suffer the consequences.` },
  }),

  // --- Solo en el móvil ---
  // `killer`: sin nombre si su perfil es privado.
  BOSS_KILL: ({ boss, killer }) => ({
    es: { title: `☠️ ${boss} ha caído`, body: `${killer || ANONYMOUS_NAME} dio el último golpe. ¡Ve a reclamar tu recompensa!` },
    en: { title: `☠️ ${boss} has fallen`, body: `${killer || 'An anonymous athlete'} landed the final hit. Go claim your reward!` },
  }),
  STREAK_REMINDER: ({ name, hours, streak }) => ({
    es: { title: '🔥 Racha en riesgo', body: `${name}, te quedan ${hours} h para salvar tu racha de ${streak} días.` },
    en: { title: '🔥 Streak at risk', body: `${name}, you have ${hours} h left to save your ${streak}-day streak.` },
  }),
  RIVAL_OVERTAKE: ({ rival, reps }) => ({
    es: { title: '¡Te han adelantado! 😤', body: `${rival} te saca ${reps} reps esta semana. ¿Vas a dejar que gane?` },
    en: { title: 'You’ve been overtaken! 😤', body: `${rival} is ${reps} ${Number(reps) === 1 ? 'rep' : 'reps'} ahead of you this week. Are you going to let them win?` },
  }),
  REFERRAL_REMINDER: () => ({
    es: { title: '¡Gana 50 gemas gratis!', body: 'Invita a amigos desde tu perfil, sección "Invita amigos", para ganar 50 gemas.' },
    en: { title: 'Get 50 free gems!', body: 'Invite friends from your profile, under "Invite someone", to earn 50 gems.' },
  }),
  // `days`: 3, 7 o 14 sin entrenar. `streak`: la racha que llevaba al dejarlo.
  WINBACK: ({ name, days, streak, reps }) => {
    const hadStreak = streak >= 2;
    const es = {
      3: hadStreak
        ? `hace 3 días que no entrenas. Tenías una racha de ${streak} días — aún estás a tiempo de retomarla. 💪`
        : 'hace 3 días que no entrenas. Una serie corta y vuelves al ruedo. 💪',
      7: `una semana sin entrenar. Tus ${reps} reps en Reppy te esperan. ¡Vuelve a la barra!`,
      14: hadStreak
        ? `dos semanas fuera. Tu yo de ${streak} días de racha no se rendiría. Vuelve hoy.`
        : 'dos semanas fuera. Un último empujón: retoma tu entrenamiento hoy.',
    };
    const en = {
      3: hadStreak
        ? `it’s been 3 days since your last workout. You had a ${streak}-day streak, and there’s still time to pick it back up. 💪`
        : 'it’s been 3 days since your last workout. One short set and you’re back in the game. 💪',
      7: `a week without training. Your ${reps} reps on Reppy are waiting for you. Get back on the bar!`,
      14: hadStreak
        ? `two weeks away. The you who held a ${streak}-day streak wouldn’t give up. Come back today.`
        : 'two weeks away. One last push: get back to training today.',
    };
    return {
      es: { title: '¿Te has perdido? 🏋️', body: `${name || 'Atleta'}, ${es[days]}` },
      en: { title: 'Lost your way? 🏋️', body: `${name || 'Athlete'}, ${en[days]}` },
    };
  },
};

/**
 * Un aviso en los dos idiomas.
 *
 * @param {keyof typeof TEXTS} type
 * @param {object} [vars]  los datos de su frase
 * @returns {{es: {title: string, body: string}, en: {title: string, body: string}}}
 */
export const notificationTexts = (type, vars = {}) => TEXTS[type](vars);
