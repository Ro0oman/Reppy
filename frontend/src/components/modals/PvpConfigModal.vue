<template>
  <OsSheet :title="i18n.t('pvp_config_title', { name: target.user_name || target.name })" :dismissible="!sending" @close="emit('close')">
    <div class="space-y-5">
      <div role="group" :aria-label="i18n.t('pvp_allowed_exercises')">
        <p class="os-section">{{ i18n.t('pvp_allowed_exercises') }}</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <button v-for="exercise in EXERCISES" :key="exercise" type="button" class="os-filter" :aria-pressed="form.exercises.includes(exercise)" @click="toggle(exercise)">{{ i18n.t(exercise) }}</button>
        </div>
        <p v-if="!form.exercises.length" class="mt-2 text-sm text-[var(--os-danger)]">{{ i18n.t('pvp_min_exercise') }}</p>
      </div>

      <div role="group" :aria-label="i18n.t('pvp_time_limit')">
        <p class="os-section">{{ i18n.t('pvp_time_limit') }}</p>
        <div class="os-tabs mt-2">
          <button v-for="minutes in MINUTES" :key="minutes" type="button" class="os-tabs__tab" :aria-pressed="!custom && form.minutes === minutes" @click="form.minutes = minutes; custom = false">{{ minutes }} min</button>
          <button type="button" class="os-tabs__tab" :aria-pressed="custom" @click="custom = true">{{ i18n.t('pvp_custom_time') }}</button>
        </div>
        <label v-if="custom" class="mt-3 flex items-center gap-3 text-sm text-muted">
          <input v-model.number="form.minutes" type="number" inputmode="numeric" min="1" max="30" class="os-field os-num !w-24 text-center" :aria-label="i18n.t('pvp_time_limit')" />
          {{ i18n.t('pvp_custom_time_hint') }}
        </label>
      </div>

      <div role="group" :aria-label="i18n.t('pvp_target_hp')">
        <p class="os-section">{{ i18n.t('pvp_target_hp') }}</p>
        <p class="text-sm text-muted">{{ i18n.t('pvp_target_hp_hint') }}</p>
        <div class="os-tabs mt-2">
          <button v-for="hp in LIVES" :key="hp" type="button" class="os-tabs__tab" :aria-pressed="form.hp === hp" @click="form.hp = hp">{{ i18n.n(hp, 0) }}</button>
        </div>
      </div>

      <div role="group" :aria-label="i18n.t('pvp_select_battlefield')">
        <p class="os-section">{{ i18n.t('pvp_select_battlefield') }}</p>
        <div class="mt-2 grid grid-cols-3 gap-2">
          <button v-for="arena in ARENAS" :key="arena" type="button" class="overflow-hidden rounded-lg text-left" :class="{ 'ring-2 ring-[var(--os-blue)]': !form.image && form.arena === arena }"
            :aria-pressed="!form.image && form.arena === arena" @click="form.arena = arena; form.image = ''">
            <img :src="arenaImage(arena)" alt="" width="200" height="112" class="aspect-video w-full object-cover" />
            <span class="block truncate bg-[var(--os-panel-raised)] px-2 py-1.5 text-sm text-foreground">{{ i18n.t(arenaNameKey(arena)) }}</span>
          </button>
        </div>
        <label class="mt-3 block">
          <span class="mb-1.5 block text-sm text-muted">{{ i18n.t('pvp_custom_bg_desc') }}</span>
          <input v-model.trim="form.image" type="url" inputmode="url" class="os-field" placeholder="https://" />
        </label>
      </div>

      <SettingsSwitch v-model="form.anticheat" :label="i18n.t('pvp_anticheat')" :description="i18n.t('pvp_anticheat_desc')" />
    </div>
    <template #footer>
      <button type="button" class="os-command" :disabled="sending || !form.exercises.length || !validTime" @click="send"><Swords class="h-4 w-4" />{{ i18n.t('pvp_send') }}</button>
    </template>
  </OsSheet>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import axios from 'axios';
import { Swords } from 'lucide-vue-next';
import OsSheet from '@/components/os/OsSheet.vue';
import SettingsSwitch from '@/components/settings/SettingsSwitch.vue';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { ARENAS, DEFAULT_ARENA, arenaImage, arenaNameKey } from '@/utils/pvpArenas';

// Retar a duelo: con qué ejercicios, cuánto dura y dónde.
const props = defineProps({
  // Una publicación del feed (`user_id`, `user_name`) o un perfil (`id`, `name`).
  target: { type: Object, required: true },
});
const emit = defineEmits(['close']);
const i18n = useI18nStore();
const router = useRouter();
const notifications = useNotificationStore();

const EXERCISES = ['pullups', 'pushups', 'dips', 'legs'];
const MINUTES = [1, 5, 10];
const LIVES = [3000, 5000, 8000];
const form = reactive({ exercises: ['pullups', 'pushups'], minutes: 1, hp: 5000, arena: DEFAULT_ARENA, image: '', anticheat: true });
const custom = ref(false); // la duración se escribe
const validTime = computed(() => Number.isInteger(form.minutes) && form.minutes >= 1 && form.minutes <= 30);
const sending = ref(false);

const toggle = (exercise) => {
  form.exercises = form.exercises.includes(exercise) ? form.exercises.filter((slug) => slug !== exercise) : [...form.exercises, exercise];
};

const send = async () => {
  sending.value = true;
  try {
    const { data } = await axios.post('/api/pvp/challenge', {
      challengedId: props.target.user_id || props.target.id,
      maxHp: form.hp,
      timeLimit: form.minutes * 60,
      battlefield: form.image || form.arena,
      allowedExercises: form.exercises,
      anticheatEnabled: form.anticheat,
    });
    notifications.notify(i18n.t('pvp_challenge_sent'), 'success');
    emit('close');
    router.push({ name: 'pvp', params: { lang: i18n.locale, id: data.id } });
  } catch (error) {
    // El servidor dice por qué: ya hay un duelo entre los dos, demasiados retos sin contestar…
    notifications.notify(error.response?.data?.message || i18n.t('pvp_challenge_failed'), 'error');
  } finally {
    sending.value = false;
  }
};
</script>
