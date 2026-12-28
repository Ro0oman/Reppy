import { defineStore } from 'pinia';
import { useAuthStore } from './auth';
import { useDamageStore } from './damage';
import { useI18nStore } from './i18n';
import { useNotificationStore } from './notification';
import { useNotificationsStore } from './notifications';
import { logInfo } from '@/utils/logger';

// Fuera del estado: Pinia lo haría reactivo hasta el último socket.
let pusher = null;

// Conexión en curso, compartida: quien llama mientras se está conectando la espera.
let connecting = null;

// Cada `disconnect()` invalida las conexiones en vuelo. Sin esto, salir mientras carga pusher-js
// dejaría montada la conexión de la sesión anterior.
let generation = 0;

/** Los perfiles privados llegan sin nombre y con un alias `anon-…` (backend/utils/presence.js). */
export const isAnonymous = (id) => String(id).startsWith('anon-');

export const useSocketStore = defineStore('socket', {
  state: () => ({
    connected: false,
    members: [], // quién está conectado
    liveId: null, // con qué id salgo yo: el mío o, con el perfil privado, un alias
  }),
  getters: {
    /** Personas conectadas, con uno mismo el primero (también sin conexión con Pusher). */
    online: (state) => {
      const { user } = useAuthStore();
      const others = state.members.filter(({ id }) => id !== state.liveId && id !== user?.id);
      if (!user) return others;
      const { id, name, avatar_url: avatar, current_level: level, prestige_level: prestige } = user;
      return [{ id, name, avatar_url: avatar, level: level || 1, prestige_level: prestige || 0 }, ...others];
    },
  },
  actions: {
    /** Conecta si hace falta. La promesa se cumple cuando la conexión está lista o se sabe que no lo estará. */
    async init() {
      if (pusher || !import.meta.env.VITE_PUSHER_KEY) return; // sin clave (en local) no hay tiempo real
      connecting ??= this.connect().finally(() => { connecting = null; });
      await connecting;
    },

    async connect() {
      const myGeneration = generation;
      const authStore = useAuthStore();
      let Pusher;
      let user;
      try {
        // Import diferido (~60 KB): si fuera estático lo precargarían también la portada y el blog.
        [{ default: Pusher }, user] = await Promise.all([import('pusher-js'), authStore.user ?? authStore.fetchProfile()]);
      } catch (error) {
        console.error('[PUSHER] Sin tiempo real:', error);
        return;
      }
      if (myGeneration !== generation) return;

      pusher = new Pusher(import.meta.env.VITE_PUSHER_KEY, {
        cluster: import.meta.env.VITE_PUSHER_CLUSTER || 'mt1',
        forceTLS: true,
        channelAuthorization: {
          endpoint: '/api/pusher/auth',
          // En cada petición, no al conectar: el token cambia al cambiar la contraseña.
          headersProvider: () => ({ Authorization: `Bearer ${authStore.token}` }),
        },
      });
      pusher.connection.bind('state_change', ({ current }) => {
        this.connected = current === 'connected';
        logInfo(`[PUSHER] ${current}`);
      });

      this.followPresence(pusher.subscribe('presence-global'));
      this.followBoss(pusher.subscribe('global-events'));
      pusher.subscribe(`private-user-${user.id}`).bind('notification', (notification) => {
        useNotificationsStore().receive(notification);
        const { actor_name: actor, content: es, content_en: en } = notification;
        const text = useI18nStore().pick({ es, en });
        useNotificationStore().notify(actor ? `${actor} ${text}` : text, 'info');
      });
    },

    followPresence(channel) {
      const update = () => {
        const members = [];
        channel.members.each(({ id, info }) => members.push({ id, ...info }));
        this.members = members;
        this.liveId = channel.members.myID;
      };
      channel.bind('pusher:subscription_succeeded', update);
      channel.bind('pusher:member_added', update);
      channel.bind('pusher:member_removed', update);
    },

    followBoss(channel) {
      const { t } = useI18nStore();
      const isMe = (id) => id === useAuthStore().user?.id || id === this.liveId;

      channel.bind('boss_damage', (event) => {
        if (event.type !== 'LAST_HIT') {
          if (!isMe(event.userId)) {
            useDamageStore().addDamage(event.amount, event.exerciseType, undefined, undefined, event.isCrit, event.userName, event.userId);
          }
        } else if (isMe(event.userId)) {
          const { type, amount, data } = event.reward ?? {};
          const prize = type === 'item' ? data?.name : `${amount} Reppy Coins`;
          useNotificationStore().notify(t('boss_last_hit_me', { boss: event.bossName, prize }), 'success', 10000);
        }
      });
      // A quien lo ha rematado ya se lo ha dicho el mensaje de arriba.
      channel.bind('boss_kill', ({ killerUserId, killerName, bossName }) => {
        if (isMe(killerUserId)) return;
        const name = isAnonymous(killerUserId) ? t('x_anon_athlete') : killerName;
        useNotificationStore().notify(t('boss_fallen', { boss: bossName, name }), 'info', 8000);
      });
    },

    async subscribeToPvp(fightId, onEvent) {
      await this.init();
      pusher?.subscribe(`presence-pvp-${fightId}`).bind('pvp_event', onEvent);
    },

    unsubscribeFromPvp(fightId) {
      pusher?.unsubscribe(`presence-pvp-${fightId}`);
    },

    disconnect() {
      generation += 1;
      pusher?.disconnect();
      pusher = null;
      this.$reset();
    },
  },
});
