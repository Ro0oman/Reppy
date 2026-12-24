<template>
  <div class="flex items-start justify-between gap-3">
    <p class="max-w-prose text-sm text-muted">{{ i18n.t('adm_boss_hint') }}</p>
    <button type="button" class="os-command os-command--sm shrink-0" @click="open()"><Plus class="h-4 w-4" />{{ i18n.t('adm_boss_new') }}</button>
  </div>

  <EmptyState v-if="failed" :icon="CloudOff" :title="i18n.t('adm_load_failed')">
    <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
  </EmptyState>
  <div v-else-if="!bosses" class="os-card h-72 animate-pulse" role="status" :aria-label="i18n.t('profile_loading')"></div>
  <ul v-else class="os-card os-rows">
    <li v-for="boss in bosses" :key="boss.id">
      <button type="button" class="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-[var(--os-panel-raised)]" @click="open(boss)">
        <span class="os-tile !h-14 !w-14 overflow-hidden">
          <img v-if="boss.image_url" :src="boss.image_url" alt="" class="h-full w-full object-cover" :style="{ objectPosition: bossArt(boss).focus }" loading="lazy" />
          <Skull v-else class="h-6 w-6 text-muted" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block truncate font-medium text-foreground">{{ boss.name }}</span>
          <span class="block text-sm text-muted">{{ detail(boss) }}</span>
        </span>
        <span v-if="boss.status === 'defeated'" class="os-chip">{{ i18n.t('adm_boss_defeated') }}</span>
        <span v-else-if="boss.id === current" class="os-chip os-chip--accent">{{ i18n.t('adm_boss_now') }}</span>
      </button>
    </li>
  </ul>

  <OsSheet v-if="form" :title="i18n.t(form.id ? 'adm_boss_edit' : 'adm_boss_new')" :dismissible="!saving" @close="form = null">
    <form id="boss-form" class="space-y-4" @submit.prevent="save">
      <label class="block">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('adm_name') }}</span>
        <input v-model="form.name" required maxlength="255" class="os-field" />
      </label>
      <label class="block">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('adm_boss_story') }}</span>
        <textarea v-model="form.description" rows="5" class="os-field"></textarea>
      </label>
      <label class="block">
        <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('adm_boss_image') }}</span>
        <input v-model="form.image_url" class="os-field" placeholder="/images/bosses/…" autocapitalize="off" spellcheck="false" />
      </label>
      <img v-if="form.image_url" :key="form.image_url" :src="form.image_url" alt="" class="h-40 w-full rounded-lg bg-[var(--os-panel-raised)] object-cover" :style="{ objectPosition: bossArt(form).focus }" />
      <fieldset class="min-w-0">
        <legend class="mb-1.5 text-sm text-muted">{{ i18n.t('adm_boss_kind') }}</legend>
        <div class="os-tabs">
          <button v-for="kind in KINDS" :key="kind" type="button" class="os-tabs__tab" :aria-pressed="form.kind === kind" @click="form.kind = kind">{{ i18n.t(`adm_kind_${kind}`) }}</button>
        </div>
        <p class="mt-2 text-sm text-muted">{{ i18n.t(`adm_kind_${form.kind}_hint`) }}</p>
      </fieldset>
      <p v-if="!form.id" class="text-sm text-muted">{{ i18n.t('adm_boss_last') }}</p>
      <button v-else type="button" class="os-command os-command--danger w-full" @click="remove"><Trash2 class="h-4 w-4" />{{ i18n.t('adm_boss_delete') }}</button>
    </form>
    <template #footer>
      <button type="submit" form="boss-form" class="os-command" :disabled="saving">{{ i18n.t(form.id ? 'btn_save' : 'adm_boss_add') }}</button>
    </template>
  </OsSheet>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import { CloudOff, Plus, Skull, Trash2 } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { bossArt } from '@/utils/enemyArt';

// Los jefes de la comunidad, en el orden en que tocan. Siempre hay uno en juego y la vida la
// calcula el servidor con la gente activa, así que aquí no se pide ni fecha ni vida.
const i18n = useI18nStore();
const notifications = useNotificationStore();
const KINDS = ['normal', 'epic', 'legendary'];

const bosses = ref(null);
const failed = ref(false);
const form = ref(null);
const saving = ref(false);

const load = async () => {
  failed.value = false;
  try {
    bosses.value = (await axios.get('/api/admin/bosses')).data;
  } catch {
    failed.value = true;
  }
};
onMounted(load);

const current = computed(() => bosses.value?.find((boss) => boss.status !== 'defeated')?.id);
const kindOf = (boss) => (boss.is_legendary ? 'legendary' : boss.is_epic ? 'epic' : 'normal');
const detail = (boss) => [
  i18n.t(`adm_kind_${kindOf(boss)}`),
  i18n.t(boss.id === current.value ? 'adm_boss_life_left' : 'adm_boss_life', { n: i18n.n(boss.current_hp, 0), total: i18n.n(boss.total_hp, 0) }),
  boss.fighters ? i18n.tn('adm_boss_fighters', boss.fighters) : '',
].filter(Boolean).join(' · ');

const open = (boss = {}) => {
  form.value = { id: boss.id, name: boss.name || '', description: boss.description || '', image_url: boss.image_url || '', kind: kindOf(boss), fighters: boss.fighters || 0 };
};

const fail = (error) => notifications.notify(error.response?.data?.message || i18n.t('adm_save_failed'), 'error');
const save = async () => {
  saving.value = true;
  try {
    const { id, ...fields } = form.value;
    await (id ? axios.put(`/api/admin/bosses/${id}`, fields) : axios.post('/api/admin/bosses', fields));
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
  const { id, name, fighters } = form.value;
  const text = fighters ? i18n.tn('adm_boss_delete_hit', fighters) : i18n.t('adm_boss_delete_clean');
  notifications.confirm(i18n.t('adm_delete_title', { name }), text, async () => {
    try {
      await axios.delete(`/api/admin/bosses/${id}`);
      form.value = null;
      await load();
    } catch (error) {
      fail(error);
    }
  }, { label: i18n.t('adm_boss_delete'), danger: true });
};
</script>
