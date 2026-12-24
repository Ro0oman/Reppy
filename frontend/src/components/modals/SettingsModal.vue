<template>
  <OsSheet :title="i18n.t('settings_title')" size="lg" @close="emit('close')">
    <form id="settings-form" class="grid gap-4 sm:grid-cols-2" @submit.prevent="save">
      <label class="block">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('profile_name') }}</span>
        <input v-model="form.name" type="text" required maxlength="50" class="os-field" :placeholder="i18n.t('name_placeholder')" />
      </label>
      <label class="block">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('daily_goal') }}</span>
        <input v-model.number="form.daily_goal" type="number" inputmode="numeric" min="0" max="100000" class="os-field" />
      </label>
      <label class="block sm:col-span-2">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('profile_bio') }}</span>
        <textarea v-model="form.bio" maxlength="200" rows="2" class="os-field" :placeholder="i18n.t('profile_bio_placeholder')"></textarea>
      </label>
      <label class="block sm:col-span-2">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('profile_link') }}</span>
        <input v-model="form.profile_link" type="text" inputmode="url" maxlength="255" class="os-field" placeholder="https://" />
      </label>
      <SettingsSwitch v-model="form.is_private" class="sm:col-span-2" :label="i18n.t('set_private')" :description="i18n.t('private_desc')" />
    </form>

    <h3 class="os-section mt-6">{{ i18n.t('set_interface') }}</h3>
    <div class="mt-3 space-y-4">
      <div v-for="choice in choices" :key="choice.label" role="group" :aria-label="i18n.t(choice.label)">
        <p class="mb-1.5 text-sm text-muted">{{ i18n.t(choice.label) }}</p>
        <div class="os-tabs">
          <button v-for="option in choice.options" :key="option.id" type="button" class="os-tabs__tab" :aria-pressed="choice.value === option.id" @click="choice.set(option.id)">
            <span v-if="option.swatch" class="h-4 w-4 shrink-0 rounded-full border border-[var(--os-line-strong)]" :style="{ background: option.swatch }"></span>
            <component :is="option.icon" v-if="option.icon" class="h-4 w-4 shrink-0" />{{ option.label }}
          </button>
        </div>
      </div>
    </div>

    <h3 class="os-section mt-6">{{ i18n.t('notif_dropdown_title') }}</h3>
    <PushSwitch />

    <h3 class="os-section mt-6">Hevy</h3>
    <HevySettings class="mt-2" @imported="emit('imported')" />

    <h3 class="os-section mt-6">{{ i18n.t('set_account') }}</h3>
    <div class="os-rows">
      <router-link v-if="auth.user?.is_admin" :to="{ name: 'admin', params: { lang: i18n.locale } }" class="flex min-h-[56px] w-full items-center gap-3 font-medium text-foreground"><Shield class="h-5 w-5 text-muted" /><span class="flex-1">{{ i18n.t('adm_title') }}</span><ChevronRight class="h-4 w-4 text-muted" /></router-link>
      <PasswordForm v-if="auth.user?.has_password" />
      <button type="button" class="flex min-h-[56px] w-full items-center gap-3 text-left font-medium text-foreground" @click="auth.logout()"><LogOut class="h-5 w-5 text-muted" />{{ i18n.t('sign_out') }}</button>
      <DeleteAccount />
    </div>

    <template #footer>
      <button type="submit" form="settings-form" class="os-command" :disabled="saving || !dirty">{{ i18n.t(saving ? 'profile_loading' : 'btn_save') }}</button>
    </template>
  </OsSheet>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import { ChevronRight, LogOut, Monitor, Moon, Shield, Sun } from 'lucide-vue-next';
import OsSheet from '@/components/os/OsSheet.vue';
import DeleteAccount from '@/components/settings/DeleteAccount.vue';
import HevySettings from '@/components/settings/HevySettings.vue';
import PasswordForm from '@/components/settings/PasswordForm.vue';
import PushSwitch from '@/components/settings/PushSwitch.vue';
import SettingsSwitch from '@/components/settings/SettingsSwitch.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { UI_STYLES, useThemeStore } from '@/stores/theme';

// Ajustes: los datos del perfil se guardan con el botón; el resto se aplica al momento.
const props = defineProps({ initialData: { type: Object, required: true } });
const emit = defineEmits(['close', 'updated', 'imported']);
const i18n = useI18nStore();
const route = useRoute();
const router = useRouter();
const theme = useThemeStore();
const auth = useAuthStore();
const notifications = useNotificationStore();

const form = ref({ ...props.initialData });
const saving = ref(false);
const dirty = computed(() => Object.keys(props.initialData).some((key) => form.value[key] !== props.initialData[key]));

const SWATCH = {
  brasa: 'linear-gradient(135deg, #0e0d0b 50%, #d9822b 50%)',
  grafito: 'linear-gradient(135deg, #000 50%, #0a84ff 50%)',
};
const choices = computed(() => [
  { label: 'settings_style', value: theme.uiStyle, set: theme.setUiStyle, options: UI_STYLES.map((id) => ({ id, label: i18n.t(`settings_style_${id}`), swatch: SWATCH[id] })) },
  {
    label: 'settings_theme_label', value: theme.theme, set: theme.setTheme,
    options: [
      { id: 'light', label: i18n.t('theme_light'), icon: Sun },
      { id: 'dark', label: i18n.t('theme_dark'), icon: Moon },
      { id: 'system', label: i18n.t('theme_system'), icon: Monitor },
    ],
  },
  // El idioma va en la dirección (/es, /en): si solo cambiase el texto, volvería al navegar.
  {
    label: 'settings_language_label', value: i18n.locale, set: (lang) => router.replace({ name: route.name, params: { ...route.params, lang }, query: route.query }),
    options: [{ id: 'es', label: 'Español' }, { id: 'en', label: 'English' }],
  },
]);

const save = async () => {
  saving.value = true;
  try {
    const { data: { user } } = await axios.patch('/api/users/profile', form.value);
    Object.assign(auth.user, user);
    notifications.notify(i18n.t('settings_success'), 'success');
    emit('updated', user);
    emit('close');
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('ERR_SERVER'), 'error');
  } finally {
    saving.value = false;
  }
};
</script>
