<template>
  <div class="flex items-start justify-between gap-3">
    <p class="max-w-prose text-sm text-muted">{{ i18n.t('adm_item_hint') }}</p>
    <button type="button" class="os-command os-command--sm shrink-0" @click="open()"><Plus class="h-4 w-4" />{{ i18n.t('adm_item_new') }}</button>
  </div>

  <EmptyState v-if="failed" :icon="CloudOff" :title="i18n.t('adm_load_failed')">
    <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
  </EmptyState>
  <div v-else-if="!items" class="os-card h-72 animate-pulse" role="status" :aria-label="i18n.t('profile_loading')"></div>
  <template v-else>
    <div class="os-filters">
      <button v-for="type in ['', ...types]" :key="type" type="button" class="os-filter" :aria-pressed="filter === type" @click="filter = type">{{ type ? typeLabel({ type }) : i18n.t('cat_all') }}</button>
    </div>
    <ul class="os-card os-rows">
      <li v-for="item in shown" :key="item.id">
        <button type="button" class="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-[var(--os-panel-raised)]" @click="open(item)">
          <span class="os-tile !h-12 !w-12 overflow-hidden"><ItemVisual :item="item" small /></span>
          <span class="min-w-0 flex-1">
            <span class="block truncate font-medium text-foreground">{{ item.name }}</span>
            <span class="flex items-center gap-1.5 text-sm text-muted">
              <i class="os-rarity shrink-0" :style="{ background: rarityColor(item.rarity) }"></i>
              <span class="truncate">{{ kindLabel(item) }}<template v-if="item.owners"> · {{ i18n.tn('adm_item_owners', item.owners) }}</template></span>
            </span>
          </span>
          <span v-if="item.is_seasonal && isCosmetic(item)" class="os-chip shrink-0">{{ i18n.t('adm_item_seasonal_chip') }}</span>
          <PriceTag v-else-if="item.price || item.price_gems" :item="item" class="shrink-0 text-sm font-semibold text-foreground" />
          <span v-else class="shrink-0 text-sm text-muted">{{ i18n.t('adm_item_unsold') }}</span>
        </button>
      </li>
    </ul>
  </template>

  <OsSheet v-if="form" :title="i18n.t(form.id ? 'adm_item_edit' : 'adm_item_new')" :dismissible="!saving" @close="form = null">
    <form id="item-form" class="space-y-4" @submit.prevent="save">
      <!-- Como se verá: lo que se escribe abajo se pinta aquí al momento -->
      <div class="relative h-44 overflow-hidden rounded-lg bg-[var(--os-panel-raised)]"><ItemVisual :key="form.type" :item="form" large /></div>

      <label v-if="!form.id" class="block">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('adm_item_type') }}</span>
        <select v-model="form.type" class="os-field"><option v-for="type in COSMETIC_TYPES" :key="type" :value="type">{{ typeLabel({ type }) }}</option></select>
      </label>
      <label class="block">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('adm_name') }}</span>
        <input v-model="form.name" required maxlength="255" class="os-field" />
      </label>
      <label class="block">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('adm_item_text') }}</span>
        <input v-model="form.description" class="os-field" />
      </label>
      <label v-if="form.type !== 'title' && isCosmetic(form)" class="block">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('adm_item_css') }}</span>
        <input v-model="form.css_value" class="os-field font-mono" autocapitalize="off" spellcheck="false" placeholder="frame-…, bg-…" />
      </label>
      <label class="block">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('adm_item_rarity') }}</span>
        <select v-model="form.rarity" class="os-field"><option v-for="rarity in RARITIES" :key="rarity" :value="rarity">{{ rarityLabel(rarity) }}</option></select>
      </label>
      <div class="grid grid-cols-2 gap-3">
        <label v-for="field in PRICES" :key="field.key" class="block">
          <span class="mb-1.5 block text-sm text-muted">{{ i18n.t(field.label) }}</span>
          <input v-model.number="form[field.key]" type="number" inputmode="numeric" min="0" step="1" class="os-field" />
        </label>
      </div>
      <SettingsSwitch v-if="isCosmetic(form)" v-model="form.is_seasonal" :label="i18n.t('adm_item_seasonal')" :description="i18n.t('adm_item_seasonal_hint')" />
      <button v-if="form.id" type="button" class="os-command os-command--danger w-full" @click="remove"><Trash2 class="h-4 w-4" />{{ i18n.t('adm_item_delete') }}</button>
    </form>
    <template #footer>
      <button type="submit" form="item-form" class="os-command" :disabled="saving">{{ i18n.t(form.id ? 'btn_save' : 'adm_item_add') }}</button>
    </template>
  </OsSheet>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import { CloudOff, Plus, Trash2 } from 'lucide-vue-next';
import ItemVisual from '@/components/items/ItemVisual.vue';
import PriceTag from '@/components/items/PriceTag.vue';
import EmptyState from '@/components/os/EmptyState.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import SettingsSwitch from '@/components/settings/SettingsSwitch.vue';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { COSMETIC_TYPES, isCosmetic, kindLabel, typeLabel } from '@/utils/items';
import { normalizeRarity, RARITIES, rarityColor, rarityLabel } from '@/utils/rarity';

// Los cosméticos y las pociones de la tienda. Se crean cosméticos; de lo demás se cambian el
// nombre, el precio y la rareza.
const i18n = useI18nStore();
const notifications = useNotificationStore();
const PRICES = [{ key: 'price', label: 'adm_item_coins' }, { key: 'price_gems', label: 'adm_item_gems' }];

const items = ref(null);
const failed = ref(false);
const filter = ref('');
const form = ref(null);
const saving = ref(false);

const load = async () => {
  failed.value = false;
  try {
    items.value = (await axios.get('/api/admin/cosmetics')).data;
  } catch {
    failed.value = true;
  }
};
onMounted(load);

const types = computed(() => [...COSMETIC_TYPES, 'consumable', 'bundle'].filter((type) => items.value.some((item) => item.type === type)));
const shown = computed(() => items.value.filter((item) => !filter.value || item.type === filter.value));

const EMPTY = { name: '', description: '', type: 'border', css_value: '', rarity: 'common', price: 0, price_gems: 0, is_seasonal: false };
const open = (item) => {
  form.value = item
    ? { ...item, description: item.description || '', css_value: item.css_value || '', rarity: normalizeRarity(item.rarity), is_seasonal: Boolean(item.is_seasonal) }
    : { ...EMPTY, type: isCosmetic({ type: filter.value }) ? filter.value : EMPTY.type };
};

const fail = (error) => notifications.notify(error.response?.data?.message || i18n.t('adm_save_failed'), 'error');
const save = async () => {
  saving.value = true;
  try {
    const { id } = form.value;
    await (id ? axios.put(`/api/admin/cosmetics/${id}`, form.value) : axios.post('/api/admin/cosmetics', form.value));
    form.value = null;
    notifications.notify(i18n.t('settings_success'), 'success');
    await load();
  } catch (error) {
    fail(error);
  } finally {
    saving.value = false;
  }
};

const remove = () => {
  const { id, name, owners } = form.value;
  const text = owners ? i18n.tn('adm_item_delete_owned', owners) : i18n.t('adm_item_delete_clean');
  notifications.confirm(i18n.t('adm_delete_title', { name }), text, async () => {
    try {
      await axios.delete(`/api/admin/cosmetics/${id}`);
      form.value = null;
      await load();
    } catch (error) {
      fail(error);
    }
  }, { label: i18n.t('adm_item_delete'), danger: true });
};
</script>
