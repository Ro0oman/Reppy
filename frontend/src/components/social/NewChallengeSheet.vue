<template>
  <OsSheet :title="i18n.t('ch24_new_title')" :dismissible="!sending" @close="emit('close')">
    <PeopleSearch v-if="!rival" @pick="rival = $event" />
    <div v-else class="space-y-5">
      <div class="flex items-center gap-3">
        <UserAvatar :src="rival.avatar_url" :name="rival.name" class="h-11 w-11 shrink-0 rounded-full" />
        <p class="min-w-0 flex-1 truncate font-medium text-foreground">{{ rival.name }}</p>
        <button type="button" class="os-command os-command--sm os-command--quiet" @click="rival = null">{{ i18n.t('ch24_change_rival') }}</button>
      </div>

      <div role="group" :aria-label="i18n.t('ch24_goal')">
        <p class="os-section">{{ i18n.t('ch24_goal') }}</p>
        <div class="os-tabs mt-2">
          <button v-for="(option, type) in GOALS" :key="type" type="button" class="os-tabs__tab" :aria-pressed="goal === type" @click="choose(type)">{{ i18n.t(option.label) }}</button>
        </div>
      </div>

      <label class="block">
        <span class="flex items-baseline justify-between gap-3">
          <span class="os-section">{{ i18n.t('ch24_target') }}</span>
          <span class="os-num text-xl font-semibold text-foreground">{{ i18n.n(target, 0) }}</span>
        </span>
        <input v-model.number="target" type="range" class="mt-3 w-full accent-[var(--os-blue)]" :min="GOALS[goal].min" :max="GOALS[goal].max" :step="GOALS[goal].step" />
      </label>

      <p class="flex items-center justify-between gap-3 border-t border-[var(--os-line)] pt-4"><span class="text-muted">{{ i18n.t('ch24_prize_for') }}</span><PriceTag :item="prize" class="font-semibold text-foreground" /></p>
      <p class="text-sm text-muted">{{ i18n.t('ch24_rules') }}</p>
    </div>
    <template v-if="rival" #footer>
      <button type="button" class="os-command" :disabled="sending" @click="send">{{ i18n.t('ch24_send') }}</button>
    </template>
  </OsSheet>
</template>

<script setup>
import { computed, ref } from 'vue';
import axios from 'axios';
import PriceTag from '@/components/items/PriceTag.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import PeopleSearch from '@/components/social/PeopleSearch.vue';
import UserAvatar from '@/components/ui/UserAvatar.vue';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

// Retar a alguien a 24 horas: con quién, a qué y hasta cuánto.
const emit = defineEmits(['close', 'created']);
const i18n = useI18nStore();
const notifications = useNotificationStore();

// El premio lo decide el servidor (calcReward en backend/async_challenges.js); aquí se adelanta.
const GOALS = {
  reps: { label: 'ch24_goal_reps', min: 50, max: 1000, step: 50, start: 100, coinRate: 2, gemEvery: 100 },
  damage: { label: 'x_boss_damage', min: 500, max: 50000, step: 500, start: 5000, coinRate: 0.04, gemEvery: 5000 },
};
const rival = ref(null);
const goal = ref('reps');
const target = ref(GOALS.reps.start);
const sending = ref(false);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const prize = computed(() => ({
  price: clamp(Math.round(target.value * GOALS[goal.value].coinRate), 50, 2000),
  price_gems: clamp(Math.floor(target.value / GOALS[goal.value].gemEvery), 1, 10),
}));
const choose = (type) => {
  goal.value = type;
  target.value = GOALS[type].start;
};

const send = async () => {
  sending.value = true;
  try {
    await axios.post('/api/challenges', { challengedId: rival.value.id, goalType: goal.value, goalValue: target.value });
    notifications.notify(i18n.t('ch24_sent'), 'success');
    emit('created');
    emit('close');
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('pvp_challenge_failed'), 'error');
  } finally {
    sending.value = false;
  }
};
</script>
