<template>
  <OsSheet :title="i18n.t('summary_title')" @close="emit('close')">
    <div class="space-y-6">
      <dl class="grid auto-cols-fr grid-flow-col gap-2">
        <div v-for="figure in figures" :key="figure.label" class="os-card min-w-0 px-2 py-3 text-center">
          <dd class="truncate text-lg font-semibold tabular-nums text-foreground">{{ figure.value }}</dd>
          <dt class="text-sm text-muted">{{ i18n.t(figure.label) }}</dt>
        </div>
      </dl>

      <BodyMuscleMap :activation="activation" />

      <section class="space-y-2">
        <h3 class="os-section">{{ i18n.t('summary_post') }}</h3>
        <input v-model.trim="title" maxlength="120" class="os-field" :placeholder="i18n.t('workout_title_placeholder')" :aria-label="i18n.t('workout_title_placeholder')" />
        <textarea v-model.trim="description" rows="3" maxlength="500" class="os-field" :placeholder="i18n.t('workout_description_placeholder')" :aria-label="i18n.t('workout_description_placeholder')"></textarea>
        <PhotoPicker :date="today" />
      </section>
    </div>
    <template #footer>
      <button type="button" class="os-command w-full" :disabled="saving" @click="save">{{ i18n.t('dash_save') }}</button>
    </template>
  </OsSheet>
</template>

<script setup>
// El resumen al terminar un entreno. La publicación ya existe: aquí se le pone título, texto y fotos.
import { computed, ref } from 'vue';
import axios from 'axios';
import OsSheet from '@/components/os/OsSheet.vue';
import BodyMuscleMap from '@/components/training/BodyMuscleMap.vue';
import PhotoPicker from '@/components/training/PhotoPicker.vue';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { getLocalDateString } from '@/utils/dateUtils.js';
import { formatDuration } from '@/utils/duration';
import { aggregateMuscleActivation } from '@/utils/muscleMap';

const props = defineProps({
  exercises: { type: Array, required: true },
  stats: { type: Object, required: true }, // { reps, seconds, damage, coins }
  post: { type: Object, default: () => ({}) }, // { title, description }
});
const emit = defineEmits(['close']);

const i18n = useI18nStore();
const notifications = useNotificationStore();

const today = getLocalDateString();
const title = ref(props.post.title || '');
const description = ref(props.post.description || '');
const saving = ref(false);

const activation = computed(() => aggregateMuscleActivation(props.exercises));
const figures = computed(() => [
  props.stats.reps > 0 && { label: 'session_reps', value: i18n.n(props.stats.reps) },
  props.stats.seconds > 0 && { label: 'summary_time', value: formatDuration(props.stats.seconds) },
  props.stats.damage > 0 && { label: 'ui_dmg', value: i18n.n(props.stats.damage, 0) },
  props.stats.coins > 0 && { label: 'summary_coins', value: `+${i18n.n(props.stats.coins, 0)}` },
].filter(Boolean));

const save = async () => {
  if (title.value === (props.post.title || '') && description.value === (props.post.description || '')) return emit('close');
  saving.value = true;
  try {
    await axios.put('/api/social-feed/summary', { date: today, title: title.value, description: description.value });
    emit('close');
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('dash_update_failed'), 'error');
  } finally {
    saving.value = false;
  }
};
</script>
