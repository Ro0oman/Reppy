<template>
  <div class="mx-auto flex w-full max-w-md flex-col px-5 pb-12 pt-4 sm:pt-10">
    <div class="flex items-center justify-between">
      <router-link :to="{ name: 'landing', params: { lang: i18n.locale } }" class="flex min-h-[44px] items-center gap-2.5" :aria-label="i18n.t('login_home')">
        <span class="grid h-9 w-9 place-items-center rounded-lg bg-primary-500 font-semibold text-white" aria-hidden="true">R</span>
        <span class="text-xl font-semibold text-foreground">Reppy</span>
      </router-link>
      <router-link :to="{ name: 'login', params: { lang: i18n.locale === 'es' ? 'en' : 'es' }, query: route.query }" class="os-command os-command--quiet"
        :aria-label="i18n.t('nav_switch_language')">{{ i18n.locale === 'es' ? 'EN' : 'ES' }}</router-link>
    </div>

    <h1 class="mt-8 text-3xl leading-tight text-foreground">{{ i18n.t(signingUp ? 'signup_title' : 'login_title') }}</h1>
    <p class="mt-1 text-muted">{{ i18n.t(signingUp ? 'signup_subtitle' : 'login_subtitle') }}</p>

    <p v-if="invited" class="os-card os-card--accent mt-5 flex gap-3 p-4 text-sm text-foreground">
      <Gift class="h-5 w-5 shrink-0 text-primary-500" />{{ i18n.t('login_invited') }}
    </p>
    <p v-if="counted" class="os-card os-card--accent mt-5 flex gap-3 p-4 text-sm text-foreground">
      <Dumbbell class="h-5 w-5 shrink-0 text-primary-500" />{{ i18n.t('login_counted', { n: counted.count, exercise: i18n.t(SHOWCASE_EXERCISES[counted.exercise].name) }) }}
    </p>

    <OsTabs v-model="mode" class="mt-6" :tabs="tabs" :label="i18n.t('login_choose')" />

    <form class="mt-6 space-y-4" @submit.prevent="submit">
      <label v-if="signingUp" class="block">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('login_name') }}</span>
        <input v-model="form.name" type="text" required maxlength="50" autocomplete="nickname" class="os-field" />
        <span class="mt-1.5 block text-sm text-muted">{{ i18n.t('login_name_hint') }}</span>
      </label>

      <label class="block">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('login_email') }}</span>
        <input v-model="form.email" type="email" required autocomplete="email" autocapitalize="none" spellcheck="false" class="os-field" />
      </label>

      <div>
        <label for="login-password" class="mb-1.5 block text-sm text-muted">{{ i18n.t('login_password') }}</label>
        <div class="relative">
          <input id="login-password" v-model="form.password" :type="visible ? 'text' : 'password'" required maxlength="200"
            :minlength="signingUp ? 8 : undefined" :autocomplete="signingUp ? 'new-password' : 'current-password'" class="os-field !pr-14" />
          <span class="absolute right-0.5 top-0.5">
            <button type="button" class="os-iconbtn" :aria-pressed="visible" :aria-label="i18n.t('login_password_show')" :title="i18n.t('login_password_show')" @click="visible = !visible">
              <component :is="visible ? EyeOff : Eye" class="h-5 w-5" />
            </button>
          </span>
        </div>
        <p v-if="signingUp" class="mt-1.5 text-sm text-muted">{{ i18n.t('login_password_hint') }}</p>
      </div>

      <div v-if="error" role="alert" class="text-sm text-[var(--os-danger)]">
        <p>{{ i18n.t(error) }}</p>
        <button v-if="otherWay" type="button" class="mt-1 min-h-[36px] font-medium text-primary-500" @click="mode = otherWay">{{ i18n.t(LABELS[otherWay]) }}</button>
      </div>

      <button type="submit" :disabled="loading" class="os-command w-full">{{ i18n.t(LABELS[mode]) }}</button>
    </form>

    <!-- El botón es de Google y lo pinta su script, con el ancho que se le diga. Si el script no carga
         (sin red, bloqueador de anuncios), no se deja el hueco. -->
    <template v-if="!googleBlocked">
      <div class="my-6 flex items-center gap-3 text-sm text-muted" aria-hidden="true">
        <span class="h-px flex-1 bg-[var(--os-line)]"></span>{{ i18n.t('login_or') }}<span class="h-px flex-1 bg-[var(--os-line)]"></span>
      </div>
      <div ref="google" class="flex min-h-[44px] justify-center">
        <GoogleSignInButton v-if="googleWidth" :key="`${i18n.locale}-${mode}`" :width="googleWidth" :locale="i18n.locale"
          theme="filled_black" :text="signingUp ? 'signup_with' : 'signin_with'"
          @success="withGoogle" @error="error = 'login_google_error'" />
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Dumbbell, Eye, EyeOff, Gift } from 'lucide-vue-next';
import { GoogleSignInButton, useGsiScript } from 'vue3-google-signin';
import OsTabs from '@/components/os/OsTabs.vue';
import { SHOWCASE_EXERCISES } from '@/data/showcase';
import { SESSION_EXPIRED_KEY, useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { countedSet } from '@/utils/countedSet';

const LABELS = { login: 'login_btn', signup: 'signup_btn' };
// Con estos errores lo que toca es la otra pestaña: se ofrece, con el correo ya escrito.
const OTHER_WAY = { ERR_USER_EXISTS: 'login', ERR_EMAIL_HAS_PASSWORD: 'login', ERR_USER_NOT_FOUND: 'signup' };
const INVITE_DAYS = 30;

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();

const mode = ref('login'); // login | signup
const form = reactive({ name: '', email: '', password: '' });
const visible = ref(false);
const loading = ref(false);
const error = ref('');
const invited = ref(false);
const counted = ref(null); // la serie que viene de un contador y falta por guardar
const google = ref(null);
const googleWidth = ref(0);
const { scriptLoadError: googleBlocked } = useGsiScript();

const signingUp = computed(() => mode.value === 'signup');
const tabs = computed(() => Object.entries(LABELS).map(([id, label]) => ({ id, label: i18n.t(label) })));
const otherWay = computed(() => (OTHER_WAY[error.value] !== mode.value ? OTHER_WAY[error.value] : undefined));

watch(mode, () => { error.value = ''; });
watch(() => route.query.mode, (next) => { if (LABELS[next]) mode.value = next; });

/** A la página que pidió entrar (`?next=`, siempre de la propia app) o a Entrenar. */
const goToApp = () => {
  const { next } = route.query;
  const inApp = typeof next === 'string' && /^\/(?!\/)/.test(next);
  router.push(inApp ? next : `/${i18n.locale}/dashboard`);
};

const enter = async (request) => {
  if (loading.value) return;
  loading.value = true;
  error.value = '';
  try {
    await request();
    goToApp();
  } catch (failure) {
    error.value = failure.message;
  } finally {
    loading.value = false;
  }
};
const submit = () => enter(() => (signingUp.value ? authStore.signup(form) : authStore.login({ email: form.email, password: form.password })));
const withGoogle = ({ credential }) => enter(() => authStore.loginWithGoogle(credential));

onMounted(() => {
  if (LABELS[route.query.mode]) mode.value = route.query.mode;
  counted.value = countedSet();

  if (route.query.ref) {
    const expiry = Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000;
    localStorage.setItem('referral_pending', JSON.stringify({ code: route.query.ref, expiry }));
    mode.value = 'signup';
    invited.value = true;
  }

  if (sessionStorage.getItem(SESSION_EXPIRED_KEY)) {
    sessionStorage.removeItem(SESSION_EXPIRED_KEY);
    notifications.notify(i18n.t('session_expired'), 'info');
  }

  googleWidth.value = Math.min(400, google.value.clientWidth);
});
</script>
