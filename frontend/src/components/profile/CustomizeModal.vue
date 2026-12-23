<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[95] flex items-end justify-center bg-black/70 sm:items-center sm:p-4" @click.self="$emit('close')" @keydown.esc="$emit('close')">
      <div class="sheet flex max-h-[92vh] w-full max-w-lg flex-col" role="dialog" aria-modal="true" :aria-label="i18n.t('custom_title')">
        <header class="flex items-center justify-between gap-3 p-5 pb-3">
          <h2 class="text-xl font-bold text-foreground">{{ i18n.t('custom_title') }}</h2>
          <button ref="closeButton" type="button" class="icon" :aria-label="i18n.t('inv_close')" @click="$emit('close')"><X class="h-5 w-5" /></button>
        </header>

        <div class="grid grid-cols-4 border-b border-border px-3" role="tablist">
          <button v-for="t in tabs" :key="t.type" type="button" role="tab" :aria-selected="tab === t.type"
            class="min-h-[44px] border-b-2 px-1 text-center text-[13px] font-semibold leading-tight"
            :class="tab === t.type ? 'border-primary-500 text-primary-500' : 'border-transparent text-muted'" @click="tab = t.type">
            {{ t.label }}
          </button>
        </div>

        <div class="flex-1 overflow-y-auto p-5">
          <p class="mb-3 text-sm text-muted">{{ current.hint }}</p>

          <div v-if="loading" class="py-10 text-center text-sm text-muted">{{ i18n.t('x_loading') }}</div>
          <ul v-else class="grid gap-2" :class="tab === 'title' ? 'grid-cols-1' : 'grid-cols-2'">
            <li>
              <button type="button" class="option" :class="{ 'is-on': equippedId === 0 }" :disabled="saving" @click="equip(0)">
                <span class="text-sm font-semibold text-foreground">{{ i18n.t('custom_none') }}</span>
                <Check v-if="equippedId === 0" class="ml-auto h-4 w-4 text-primary-500" />
              </button>
            </li>
            <li v-for="item in owned" :key="item.id">
              <button type="button" class="option" :class="{ 'is-on': equippedId === item.id }" :disabled="saving" :aria-pressed="equippedId === item.id" @click="equip(item.id)">
                <template v-if="tab === 'title'">
                  <span class="min-w-0 truncate text-base font-bold" :class="isInline(item) ? '' : item.css_value" :style="isInline(item) ? item.css_value : null">{{ item.name }}</span>
                </template>
                <template v-else-if="tab === 'border'">
                  <AvatarFrame :src="authStore.user?.avatar_url" :border-css="item.css_value" :size="56" />
                  <span class="min-w-0 truncate text-sm font-semibold text-foreground">{{ item.name }}</span>
                </template>
                <template v-else-if="tab === 'avatar'">
                  <AvatarFrame :src="authStore.user?.avatar_url" :avatar-css="item.css_value" :size="56" />
                  <span class="min-w-0 truncate text-sm font-semibold text-foreground">{{ item.name }}</span>
                </template>
                <template v-else>
                  <span class="relative block h-14 w-full overflow-hidden rounded-md border border-border"><span class="absolute inset-0" :class="item.css_value"></span></span>
                  <span class="min-w-0 truncate text-sm font-semibold text-foreground">{{ item.name }}</span>
                </template>
                <Check v-if="equippedId === item.id" class="ml-auto h-4 w-4 shrink-0 text-primary-500" />
              </button>
            </li>
          </ul>

          <p v-if="!loading && !owned.length" class="mt-3 text-sm text-muted">{{ i18n.t('custom_empty') }}</p>
          <router-link v-if="!loading" :to="{ name: 'shop', params: { lang: i18n.locale }, query: { tab: 'customization', cat: tab } }" class="mt-4 inline-block text-sm font-semibold text-primary-500" @click="$emit('close')">
            {{ i18n.t('custom_more', { n: locked }) }}
          </router-link>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import axios from 'axios';
import { Check, X } from 'lucide-vue-next';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

const props = defineProps({ initialTab: { type: String, default: 'title' } });
const emit = defineEmits(['close', 'changed']);

const authStore = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();

const tab = ref(props.initialTab);
const items = ref([]);
const loading = ref(true);
const saving = ref(false);
const closeButton = ref(null);

const tabs = computed(() => [
  { type: 'title', label: i18n.t('custom_tab_title'), hint: i18n.t('custom_hint_title'), field: 'equipped_title_id' },
  { type: 'border', label: i18n.t('custom_tab_border'), hint: i18n.t('custom_hint_border'), field: 'equipped_border_id' },
  { type: 'avatar', label: i18n.t('custom_tab_avatar'), hint: i18n.t('custom_hint_avatar'), field: 'equipped_avatar_id' },
  { type: 'post_background', label: i18n.t('custom_tab_posts'), hint: i18n.t('custom_hint_post_background'), field: 'equipped_post_background_id' },
]);
const current = computed(() => tabs.value.find(t => t.type === tab.value));
const ofType = computed(() => items.value.filter(i => i.type === tab.value));
const owned = computed(() => ofType.value.filter(i => i.owned));
const locked = computed(() => ofType.value.length - owned.value.length);
const equippedId = computed(() => Number(authStore.user?.[current.value.field]) || 0);

// css_value puede ser una clase (frame-blood-god) o CSS en línea (color: #a0a0a0;).
const isInline = (item) => String(item.css_value || '').includes(':');

const equip = async (id) => {
  saving.value = true;
  try {
    await axios.post(`/api/shop/equip/${id}`, null, { params: { type: tab.value } });
    await authStore.fetchProfile(true);
    emit('changed');
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('dash_update_failed'), 'error');
  } finally {
    saving.value = false;
  }
};

onMounted(async () => {
  document.body.style.overflow = 'hidden';
  closeButton.value?.focus();
  try {
    items.value = (await axios.get('/api/shop/cosmetics')).data;
  } catch (error) {
    notifications.notify(i18n.t('dash_update_failed'), 'error');
  } finally {
    loading.value = false;
  }
});
onUnmounted(() => { document.body.style.overflow = ''; });
</script>

<style scoped>
.sheet { border-radius: var(--os-radius-sheet) var(--os-radius-sheet) 0 0; border: 1px solid hsl(var(--border)); background: hsl(var(--surface)); }
@media (min-width: 640px) { .sheet { border-radius: var(--os-radius-sheet); } }
.icon { display: grid; height: 40px; width: 40px; flex: none; place-items: center; border-radius: var(--os-radius); color: hsl(var(--muted)); }
.option { display: flex; min-height: 56px; width: 100%; align-items: center; gap: 0.75rem; border-radius: var(--os-radius); border: 1px solid var(--os-line-strong); padding: 0.5rem 0.75rem; text-align: left; }
.option:hover { background: hsla(var(--foreground) / 0.05); }
.option.is-on { border-color: hsl(var(--primary)); background: hsl(var(--primary) / 0.1); }
.option:disabled { opacity: 0.6; }
</style>
