<template>
  <OsSheet :title="i18n.t('workout_edit')" :dismissible="!saving" @close="emit('close')">
    <div class="space-y-2">
      <input v-model="title" maxlength="120" class="os-field" :placeholder="i18n.t('workout_title_placeholder')" :aria-label="i18n.t('workout_title_placeholder')" />
      <textarea v-model="description" maxlength="500" rows="2" class="os-field" :placeholder="i18n.t('workout_description_placeholder')" :aria-label="i18n.t('workout_description_placeholder')"></textarea>
      <PhotoPicker :date="activity.date" @change="activity.photos = $event" />
    </div>

    <ul class="os-rows mt-4">
      <li v-for="row in rows" :key="row.id" class="py-3">
        <div class="flex items-center gap-3">
          <ExerciseSigil :exercise="row.source.exercise_type" :size="36" :class="{ 'opacity-40': row.removed }" />
          <span class="min-w-0 flex-1" :class="row.removed ? 'text-muted line-through' : 'text-foreground'">{{ row.label }}</span>
          <input v-if="!row.removed && row.unit !== 'seconds'" v-model.number="row.count" type="number" min="0" max="100000" inputmode="numeric" class="os-field !w-24 text-center tabular-nums" :aria-label="`${row.label}, ${i18n.t('session_reps').toLowerCase()}`" />
          <button type="button" class="os-iconbtn" :aria-label="i18n.t(row.removed ? 'workout_restore' : 'dash_delete_entry')" :title="i18n.t(row.removed ? 'workout_restore' : 'dash_delete_entry')" @click="row.removed = !row.removed">
            <Undo2 v-if="row.removed" class="h-5 w-5" /><Trash2 v-else class="h-5 w-5" />
          </button>
        </div>
        <DurationInput v-if="!row.removed && row.unit === 'seconds'" v-model="row.count" compact :label="row.label" class="mt-2" />
      </li>
    </ul>

    <template #footer><button type="button" class="os-command w-full" :disabled="saving" @click="save">{{ i18n.t('dash_save') }}</button></template>
  </OsSheet>
</template>

<script setup>
import { reactive, ref } from 'vue';
import axios from 'axios';
import { Trash2, Undo2 } from 'lucide-vue-next';
import OsSheet from '@/components/os/OsSheet.vue';
import DurationInput from '@/components/training/DurationInput.vue';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import PhotoPicker from '@/components/training/PhotoPicker.vue';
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
</script>
