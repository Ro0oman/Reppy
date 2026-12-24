<template>
  <OsSheet :title="i18n.t('custom_title')" @close="emit('close')">
    <OsTabs v-model="tab" :tabs="TABS.map(({ id, label }) => ({ id, label: i18n.t(label) }))" :label="i18n.t('custom_title')" />
    <p class="mt-3 text-sm text-muted">{{ i18n.t(`custom_hint_${tab}`) }}</p>

    <div v-if="!items" class="mt-3 space-y-2" :aria-label="i18n.t('x_loading')"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-lg bg-[var(--os-panel-raised)]"></div></div>
    <ul v-else class="os-rows mt-2">
      <li v-for="option in options" :key="option.id">
        <button type="button" class="flex min-h-[60px] w-full items-center gap-3 py-2 text-left" :disabled="saving" :aria-pressed="equippedId === option.id" @click="equip(option.id)">
          <span class="os-tile !h-11 !w-11 overflow-hidden"><ItemVisual v-if="option.type" :item="option" small /><Ban v-else class="h-5 w-5 text-muted" /></span>
          <span class="min-w-0 flex-1 truncate font-medium text-foreground">{{ option.name }}</span>
          <Check v-if="equippedId === option.id" class="h-5 w-5 shrink-0 text-[var(--os-blue)]" />
        </button>
      </li>
    </ul>
    <template #footer>
      <router-link :to="{ name: 'shop', params: { lang: i18n.locale }, query: { tab: 'customization', cat: tab } }" class="os-command os-command--secondary" @click="emit('close')">{{ locked ? i18n.t('custom_more', { n: locked }) : i18n.t('nav_shop') }}</router-link>
    </template>
  </OsSheet>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import { Ban, Check } from 'lucide-vue-next';
import ItemVisual from '@/components/items/ItemVisual.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import OsTabs from '@/components/os/OsTabs.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

// Apodo, marco, efecto de la foto y fondo de las publicaciones: elegir entre lo que ya se tiene.
const TABS = [
  { id: 'title', label: 'custom_tab_title' },
  { id: 'border', label: 'custom_tab_border' },
  { id: 'avatar', label: 'custom_tab_avatar' },
  { id: 'post_background', label: 'custom_tab_posts' },
];
const emit = defineEmits(['close', 'changed']);
const auth = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const tab = ref('title');
const items = ref(null);
const saving = ref(false);

const ofType = computed(() => items.value.filter((item) => item.type === tab.value));
const options = computed(() => [{ id: 0, name: i18n.t('custom_none') }, ...ofType.value.filter((item) => item.owned)]);
const locked = computed(() => (items.value ? ofType.value.length - (options.value.length - 1) : 0));
const equippedId = computed(() => Number(auth.user?.[`equipped_${tab.value}_id`]) || 0);

const equip = async (id) => {
  if (id === equippedId.value) return;
  saving.value = true;
  try {
    await axios.post(`/api/shop/equip/${id}`, null, { params: { type: tab.value } });
    await auth.fetchProfile(true);
    emit('changed');
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('item_equip_failed'), 'error');
  } finally {
    saving.value = false;
  }
};

onMounted(async () => {
  try {
    items.value = (await axios.get('/api/shop/cosmetics')).data;
  } catch {
    items.value = [];
    notifications.notify(i18n.t('ERR_SERVER'), 'error');
  }
});
</script>
