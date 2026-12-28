import { defineStore } from 'pinia'
import axios from 'axios'
import { detachPush } from '@/utils/pushService'
import { useI18nStore } from './i18n'

const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

/** Marca de que la sesión se cortó sola, para que Login.vue lo explique. */
export const SESSION_EXPIRED_KEY = 'reppy_session_expired';

const storedUser = () => {
  try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
};

/** Código de quien invitó, si se llegó por su enlace hace menos de un mes. */
const pendingReferral = () => {
  try {
    const { code, expiry } = JSON.parse(localStorage.getItem('referral_pending'));
    if (expiry > Date.now()) return { referral_code: code };
  } catch { /* no hay ninguno */ }
  localStorage.removeItem('referral_pending');
  return {};
};

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: (!import.meta.env.SSR && storedUser()) || null,
    token: (!import.meta.env.SSR && localStorage.getItem('token')) || null,
    interceptorRegistered: false,
    lastFetch: 0,
    fetchPromise: null,
  }),
  getters: {
    isAuthenticated: (state) => !!state.token,
  },
  actions: {
    /**
     * Pide la sesión al servidor y le dice en qué idioma está la app, que será el de los avisos.
     * Si falla lanza un Error cuyo mensaje es una clave de i18n (`ERR_…`).
     */
    async enter(path, data) {
      try {
        const { data: session } = await axios.post(`/api/auth/${path}`, { ...data, locale: useI18nStore().locale });
        this.startSession(session);
        return this.user;
      } catch (error) {
        console.error(`${path} failed:`, error);
        throw new Error(error.response?.data?.code || (error.response ? 'ERR_SERVER' : 'ERR_NETWORK'));
      }
    },
    login(data) {
      return this.enter('login', data);
    },
    async signup(data) {
      const user = await this.enter('signup', { ...data, ...pendingReferral() });
      localStorage.removeItem('referral_pending');
      return user;
    },
    async loginWithGoogle(token) {
      const user = await this.enter('google', { token, ...pendingReferral() });
      localStorage.removeItem('referral_pending');
      return user;
    },
    /** Cierra la sesión en los demás dispositivos; este sigue con el token nuevo. */
    async changePassword(currentPassword, newPassword) {
      const { data } = await axios.post('/api/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
      this.startSession({ token: data.token, user: this.user });
    },

    startSession({ token, user }) {
      this.token = token;
      this.user = user;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      localStorage.setItem('reppy_last_visit', Date.now().toString());
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    },
    endSession() {
      this.token = null;
      this.user = null;
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      sessionStorage.removeItem('reppy_push_synced');
      delete axios.defaults.headers.common['Authorization'];
    },
    /**
     * Se sale recargando la página: así no queda en memoria nada de esta persona
     * (inventario, avisos, socket…) para quien entre después.
     */
    async logout() {
      await detachPush(this.token);
      this.endSession();
      window.location.assign('/');
    },
    async deleteAccount() {
      await axios.delete('/api/users/me');
      this.endSession();
      window.location.assign('/');
    },
    /** El servidor ya no acepta la sesión. Al recargar, el router pide entrar si la página lo necesita. */
    expireSession() {
      this.endSession();
      sessionStorage.setItem(SESSION_EXPIRED_KEY, '1');
      window.location.reload();
    },

    /** Guarda en qué idioma usa la app: en ese le llegan los avisos al móvil. */
    async saveLocale(locale) {
      this.user.locale = locale;
      try {
        await axios.patch('/api/users/profile', { locale });
      } catch (error) {
        console.error('Saving locale failed:', error);
      }
    },

    // Estado del onboarding en el servidor (users.onboarding_flags). Se aplica de
    // inmediato en local y se persiste con PATCH; si falla, la UI sigue igual y el
    // flag se reintenta la próxima vez que se pulse (no es crítico).
    async setOnboardingFlag(key, value = true) {
      if (this.user) {
        this.user = { ...this.user, onboarding_flags: { ...(this.user.onboarding_flags || {}), [key]: value } };
        try { localStorage.setItem('user', JSON.stringify(this.user)); } catch (_) {}
      }
      try {
        await axios.patch('/api/users/onboarding', { key, value });
      } catch (error) {
        console.error('Saving onboarding flag failed:', error);
      }
    },

    async fetchProfile(force = false) {
      // Con `force` hace falta el perfil de DESPUÉS del cambio que se acaba de hacer: una petición
      // que ya estaba en marcha puede traer el de antes, así que se espera y se pide otra.
      if (this.fetchPromise && force) await this.fetchPromise.catch(() => {});
      if (this.fetchPromise) return this.fetchPromise;

      const now = Date.now();
      if (!force && this.lastFetch && now - this.lastFetch < 10000) {
        return this.user;
      }

      this.fetchPromise = (async () => {
        try {
          const response = await axios.get('/api/users/me');
          this.lastFetch = Date.now();
          const oldLevel = this.user?.current_level;
          this.user = response.data;
          localStorage.setItem('user', JSON.stringify(this.user));

          if (oldLevel && this.user.current_level > oldLevel) {
            const { useAudioStore } = await import('./audio');
            const audioStore = useAudioStore();
            audioStore.play('level_up');
          }

          return this.user;
        } catch (error) {
          console.error('Fetch profile failed:', error);
          throw error;
        } finally {
          this.fetchPromise = null;
        }
      })();

      return this.fetchPromise;
    },

    init() {
      if (import.meta.env.SSR) return;

      // El token dura 30 días: pasado ese tiempo sin entrar, se empieza de cero.
      const lastVisit = Number(localStorage.getItem('reppy_last_visit'));
      if (this.token && lastVisit && Date.now() - lastVisit > THIRTY_DAYS) {
        this.expireSession();
        return;
      }
      localStorage.setItem('reppy_last_visit', Date.now().toString());

      if (!this.interceptorRegistered) {
        axios.interceptors.response.use(undefined, (error) => {
          // Un 401 cierra la sesión solo si es ESTA la que ha rechazado el servidor: entrar con una
          // contraseña equivocada también responde 401, y una petición enviada con el token de
          // antes puede contestar cuando ya hay otro.
          const sent = error.config?.headers?.Authorization;
          if (error.response?.status === 401 && this.token && sent === `Bearer ${this.token}`) this.expireSession();
          return Promise.reject(error);
        });
        this.interceptorRegistered = true;
      }

      if (this.token) {
        axios.defaults.headers.common['Authorization'] = `Bearer ${this.token}`;
        this.fetchProfile().catch(() => {}); // si la sesión ya no vale, lo resuelve el interceptor
      }
    }
  },
})
