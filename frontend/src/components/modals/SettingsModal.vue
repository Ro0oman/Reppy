<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
    <div v-if="show" class="cursor-pointer fixed inset-0 z-[2000] flex justify-center items-start overflow-y-auto overscroll-contain p-4 md:p-8 bg-background/90 backdrop-blur-xl" @click.self="$emit('close')">
        <div role="dialog" aria-modal="true" :aria-label="i18n.t('settings_title')" class="glass max-w-xl w-full p-8 md:p-12 rounded-2xl border border-border shadow-2xl relative overflow-hidden flex flex-col max-h-none md:max-h-[85vh] animate-in slide-in-from-bottom-4 zoom-in-95 duration-300 mt-4 md:my-auto">
          <!-- Background Detail -->
          <div class="absolute -top-32 -right-32 w-64 h-64 bg-primary-500/5 rounded-full blur-[100px] pointer-events-none"></div>

          <!-- Close Button -->
          <button @click="$emit('close')" :aria-label="i18n.t('btn_cancel')" class="absolute top-8 right-8 p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-all group z-20">
             <X class="w-6 h-6 text-muted group-hover:text-foreground" />
          </button>

          <!-- Header -->
          <div class="mb-10 pr-12">
            <h2 class="text-2xl md:text-3xl font-bold  tracking-tighter text-foreground  leading-tight">
              {{ i18n.t('settings_title') }}<span class="text-primary-500">.</span>
            </h2>
            <p class="mt-3 text-sm text-muted">{{ i18n.t('set_subtitle') }}</p>
          </div>

          <div class="flex-1 space-y-8 overflow-y-auto pr-2 custom-scrollbar pb-24 md:pb-4">
            <!-- Identity Section -->
            <div class="space-y-4">
              <h3 class="text-[10px] font-black uppercase text-primary-500 tracking-[0.3em]">{{ i18n.t('set_identity') }}</h3>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div class="space-y-2">
                  <label class="text-[10px] font-black uppercase text-muted tracking-widest px-1">{{ i18n.t('profile_name') }}</label>
                  <input v-model="form.name" type="text" maxlength="50" class="input-tactical w-full h-12" :placeholder="i18n.t('name_placeholder')" />
                </div>
                <div class="space-y-2">
                  <label class="text-[10px] font-black uppercase text-muted tracking-widest px-1">{{ i18n.t('daily_goal') }}</label>
                  <input v-model.number="form.daily_goal" type="number" min="0" max="100000" class="input-tactical w-full h-12" />
                </div>
                <label class="space-y-2 md:col-span-2">
                  <span class="block px-1 text-sm font-semibold text-muted">{{ i18n.t('profile_bio') }}</span>
                  <textarea v-model="form.bio" maxlength="200" rows="2" class="input-tactical w-full py-3" :placeholder="i18n.t('profile_bio_placeholder')"></textarea>
                </label>
                <label class="space-y-2 md:col-span-2">
                  <span class="block px-1 text-sm font-semibold text-muted">{{ i18n.t('profile_link') }}</span>
                  <input v-model="form.profile_link" type="text" maxlength="255" class="input-tactical w-full h-12" placeholder="https://" />
                </label>
              </div>
            </div>

            <!-- Interface Section -->
            <div class="space-y-4">
              <h3 class="text-[10px] font-black uppercase text-primary-500 tracking-[0.3em]">{{ i18n.t('set_interface') }}</h3>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-6 text-left">
                <div class="space-y-3">
                  <p class="px-1 text-sm font-semibold text-muted">{{ i18n.t('settings_style') }}</p>
                  <div class="mb-3 grid grid-cols-2 gap-2">
                    <button v-for="style in UI_STYLES" :key="style" type="button" :aria-pressed="themeStore.uiStyle === style"
                      class="flex min-h-[48px] items-center gap-2 rounded-md border px-3 text-sm font-semibold text-foreground transition-colors"
                      :class="themeStore.uiStyle === style ? 'border-primary-500 bg-primary-500/10' : 'border-border hover:bg-surface/40'"
                      @click="themeStore.setUiStyle(style)">
                      <span class="h-5 w-5 shrink-0 rounded-full border border-border" :style="{ background: STYLE_SWATCH[style] }"></span>
                      {{ i18n.t(`settings_style_${style}`) }}
                    </button>
                  </div>
                  <label class="text-[10px] font-black uppercase text-muted tracking-widest px-1">{{ i18n.t('settings_theme_label') }}</label>
                  <div class="flex items-center bg-surface/40 border border-border rounded-xl p-1 h-12">
                    <button v-for="m in ['light', 'dark', 'system']" :key="m" @click="themeStore.setTheme(m)"
                      class="flex-1 flex items-center justify-center h-full rounded-lg transition-all"
                      :class="themeStore.theme === m ? 'bg-primary-500 text-white shadow-lg' : 'text-muted hover:bg-surface/10'">
                      <component :is="m === 'light' ? Sun : m === 'dark' ? Moon : Monitor" class="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div class="space-y-3">
                  <label class="text-[10px] font-black uppercase text-muted tracking-widest px-1">{{ i18n.t('settings_language_label') }}</label>
                  <div class="flex items-center bg-surface/40 border border-border rounded-xl p-1 h-12">
                     <button @click="setLanguage('en')"
                             class="flex-1 h-full rounded-lg text-[10px] font-black transition-all"
                             :class="i18n.locale === 'en' ? 'bg-primary-500 text-white' : 'text-muted'">EN</button>
                     <button @click="setLanguage('es')"
                             class="flex-1 h-full rounded-lg text-[10px] font-black transition-all"
                             :class="i18n.locale === 'es' ? 'bg-primary-500 text-white' : 'text-muted'">ES</button>
                  </div>
                </div>
              </div>
            </div>

            <!-- Privacidad y avisos -->
            <div class="space-y-4">
              <h3 class="text-[10px] font-black uppercase text-primary-500 tracking-[0.3em]">{{ i18n.t('privacy_settings') }}</h3>
              <SettingsSwitch v-model="form.is_private" :label="i18n.t('set_private')" :description="i18n.t('private_desc')" />
              <PushSwitch />
            </div>

            <div class="space-y-4">
              <h3 class="text-[10px] font-black uppercase text-primary-500 tracking-[0.3em]">Hevy</h3>
              <HevySettings @imported="$emit('imported')" />
            </div>

            <!-- Cuenta -->
            <div class="space-y-4 border-t border-border pt-8">
              <h3 class="text-[10px] font-black uppercase text-primary-500 tracking-[0.3em]">{{ i18n.t('set_account') }}</h3>
              <PasswordForm v-if="authStore.user?.has_password" />
              <button type="button" class="flex w-full items-center justify-between rounded-2xl border border-border bg-surface/40 p-4 text-left transition-colors hover:bg-surface/60" @click="authStore.logout()">
                <span class="flex items-center gap-4 text-sm font-semibold text-foreground"><LogOut class="h-4 w-4 text-muted" /> {{ i18n.t('sign_out') }}</span>
                <ChevronRight class="h-4 w-4 text-muted" />
              </button>
              <DeleteAccount />
            </div>
          </div>

          <!-- Footer Actions -->
          <div class="mt-auto pt-8 border-t border-border flex gap-4">
            <button @click="$emit('close')" class="flex-1 px-4 py-4 bg-surface/20 border border-border rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-surface/30 transition-all">
              {{ i18n.t('btn_cancel') }}
            </button>
            <button @click="save" :disabled="saving" class="btn-reppy flex-[2] !py-4 !text-xs">
              {{ saving ? i18n.t('profile_loading') : i18n.t('btn_save') }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, watch, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { X, Sun, Moon, Monitor, LogOut, ChevronRight } from 'lucide-vue-next';
import DeleteAccount from '@/components/settings/DeleteAccount.vue';
import HevySettings from '@/components/settings/HevySettings.vue';
import PasswordForm from '@/components/settings/PasswordForm.vue';
import PushSwitch from '@/components/settings/PushSwitch.vue';
import SettingsSwitch from '@/components/settings/SettingsSwitch.vue';
import { useI18nStore } from '@/stores/i18n';
import { useThemeStore, UI_STYLES } from '@/stores/theme';
import { useAuthStore } from '@/stores/auth';
import { useNotificationStore } from '@/stores/notification';
import axios from 'axios';

const props = defineProps({
  show: Boolean,
  initialData: Object
});

const emit = defineEmits(['close', 'updated', 'imported']);

const i18n = useI18nStore();
const route = useRoute();
const router = useRouter();
const themeStore = useThemeStore();
const STYLE_SWATCH = {
  brasa: 'linear-gradient(135deg, #0e0d0b 50%, #d9822b 50%)',
  grafito: 'linear-gradient(135deg, #000 50%, #0a84ff 50%)',
};
const authStore = useAuthStore();
const notificationStore = useNotificationStore();

const form = ref({ ...props.initialData });
const saving = ref(false);

// El idioma va en la dirección (/es, /en): si solo cambiase el texto, volvería al navegar.
const setLanguage = (lang) => router.replace({ name: route.name, params: { ...route.params, lang }, query: route.query, hash: route.hash });

watch(() => props.show, (open) => {
  // Se parte siempre de lo guardado: lo que se canceló la vez anterior no sigue a medias.
  if (open) form.value = { ...props.initialData };
  // Fix #99: Prevent background scroll when modal is open
  document.body.style.overflow = open ? 'hidden' : '';
}, { immediate: true });

onUnmounted(() => {
  document.body.style.overflow = '';
});

const save = async () => {
  saving.value = true;
  try {
    const { data: { user } } = await axios.patch('/api/users/profile', form.value);
    Object.assign(authStore.user, user);
    notificationStore.notify(i18n.t('settings_success'), 'success');
    emit('updated', user);
    emit('close');
  } catch (error) {
    notificationStore.notify(error.response?.data?.message || i18n.t('ERR_SERVER'), 'error');
  } finally {
    saving.value = false;
  }
};
</script>
