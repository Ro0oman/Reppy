<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 sm:items-center sm:p-4" @click.self="$emit('close')">
      <div class="sheet max-h-[92vh] w-full max-w-lg overflow-y-auto p-5" role="dialog" aria-modal="true" :aria-label="i18n.t('workout_edit')">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-bold text-foreground">{{ i18n.t('workout_edit') }}</h2>
          <button type="button" class="icon" :aria-label="i18n.t('inv_close')" @click="$emit('close')"><X class="h-5 w-5" /></button>
        </div>

        <input v-model="title" maxlength="120" class="text-field mt-4" :placeholder="i18n.t('workout_title_placeholder')" :aria-label="i18n.t('workout_title_placeholder')" />
        <textarea v-model="description" maxlength="500" rows="2" class="text-field mt-2 py-2" :placeholder="i18n.t('workout_description_placeholder')" :aria-label="i18n.t('workout_description_placeholder')"></textarea>

        <PhotoPicker :date="activity.date" class="mt-3" @change="activity.photos = $event" />

        <ul class="mt-3 divide-y divide-border">
          <li v-for="row in rows" :key="row.id" class="py-3">
            <div class="flex items-center justify-between gap-2">
              <span class="min-w-0 truncate text-sm font-semibold" :class="row.removed ? 'text-muted line-through' : 'text-foreground'">{{ row.label }}</span>
              <button type="button" class="icon" :aria-label="row.removed ? i18n.t('workout_restore') : i18n.t('dash_delete_entry')" :title="row.removed ? i18n.t('workout_restore') : i18n.t('dash_delete_entry')" @click="row.removed = !row.removed">
                <Undo2 v-if="row.removed" class="h-4 w-4" />
                <Trash2 v-else class="h-4 w-4" />
              </button>
            </div>
            <template v-if="!row.removed">
              <DurationInput v-if="row.unit === 'seconds'" v-model="row.count" compact :label="row.label" class="mt-2" />
              <label v-else class="mt-2 flex items-center gap-2">
                <input v-model.number="row.count" type="number" min="0" max="100000" inputmode="numeric" class="text-field h-11 !w-28 text-center text-lg" :aria-label="row.label" />
                <span class="text-sm text-muted">{{ i18n.t('session_reps') }}</span>
              </label>
            </template>
          </li>
        </ul>

        <button type="button" class="os-command mt-4 w-full" :disabled="saving" @click="save">{{ i18n.t('dash_save') }}</button>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { onMounted, onUnmounted, reactive, ref } from 'vue';
import axios from 'axios';
import { Trash2, Undo2, X } from 'lucide-vue-next';
import PhotoPicker from '@/components/training/PhotoPicker.vue';
import DurationInput from '@/components/training/DurationInput.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

const props = defineProps({
  activity: { type: Object, required: true },
  labelFor: { type: Function, required: true },
});
const emit = defineEmits(['close']);

const i18n = useI18nStore();
const authStore = useAuthStore();
const notifications = useNotificationStore();

const title = ref(props.activity.title || '');
const description = ref(props.activity.description || '');
const saving = ref(false);
const rows = reactive((props.activity.exercises || []).map(ex => ({
  id: ex.id, source: ex, unit: ex.unit, label: props.labelFor(ex), count: Number(ex.count), removed: false,
})));

// Cada cambio se refleja en la tarjeta en cuanto el servidor lo confirma, para
// que un fallo a medias no deje la pantalla mintiendo.
const refreshTotals = () => {
  const list = props.activity.exercises;
  props.activity.total_reps_today = list.reduce((s, e) => s + (e.unit === 'seconds' ? 0 : Number(e.count)), 0);
  props.activity.total_damage_today = list.reduce((s, e) => s + Number(e.boss_damage || 0), 0);
};

const save = async () => {
  saving.value = true;
  try {
    for (const row of rows) {
      const count = Math.max(0, Math.floor(Number(row.count) || 0));
      if (row.removed || count === 0) {
        if (!props.activity.exercises.includes(row.source)) continue;
        await axios.delete(`/api/reps/${row.id}`);
        props.activity.exercises = props.activity.exercises.filter(e => e.id !== row.id);
      } else if (count !== Number(row.source.count)) {
        const res = await axios.put(`/api/reps/${row.id}`, { count });
        const target = props.activity.exercises.find(e => e.id === row.id);
        target.count = count;
        target.boss_damage = res.data.boss_damage_dealt ?? target.boss_damage;
      }
    }
    if (props.activity.exercises.length && (title.value !== (props.activity.title || '') || description.value !== (props.activity.description || ''))) {
      await axios.put('/api/social-feed/summary', { date: props.activity.date, title: title.value, description: description.value });
      props.activity.title = title.value;
      props.activity.description = description.value;
    }
    notifications.notify(i18n.t('dash_entry_updated'), 'success');
    emit('close');
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('dash_update_failed'), 'error');
  } finally {
    refreshTotals();
    saving.value = false;
    authStore.fetchProfile(true)?.catch?.(() => {});
  }
};

onMounted(() => { document.body.style.overflow = 'hidden'; });
onUnmounted(() => { document.body.style.overflow = ''; });
</script>

<style scoped>
.sheet { border-radius: var(--os-radius-sheet) var(--os-radius-sheet) 0 0; border: 1px solid hsl(var(--border)); background: hsl(var(--surface)); }
@media (min-width: 640px) { .sheet { border-radius: var(--os-radius-sheet); } }
.icon { display: grid; height: 40px; width: 40px; flex: none; place-items: center; border-radius: var(--os-radius); color: hsl(var(--muted)); }
.icon:hover { background: hsla(var(--foreground) / 0.07); color: hsl(var(--foreground)); }
.text-field { width: 100%; min-height: 44px; border-radius: var(--os-radius); border: 1px solid var(--os-line-strong); background: var(--os-panel-raised); padding-inline: 0.75rem; font-size: 0.9375rem; color: hsl(var(--foreground)); }
</style>
