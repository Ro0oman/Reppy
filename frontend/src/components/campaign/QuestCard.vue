<template>
  <li class="os-card p-3.5" :class="{ 'os-card--success': quest.state === 'completed' }">
    <div class="flex items-start gap-3">
      <div class="min-w-0 flex-1">
        <p class="font-semibold leading-snug" :class="status ? 'text-muted' : 'text-foreground'">{{ i18n.pick(quest.name) }}</p>
        <p class="mt-0.5 text-sm text-muted">{{ i18n.pick(quest.description) }}</p>
      </div>
      <button v-if="quest.state === 'available'" type="button" class="os-command os-command--sm" :disabled="busy" @click="emit('accept', quest)">{{ i18n.t('quest_accept') }}</button>
      <button v-else-if="quest.state === 'completed'" type="button" class="os-command os-command--sm os-command--success" :disabled="busy" @click="emit('claim', quest)">{{ i18n.t('challenge_claim') }}</button>
    </div>
    <div v-if="quest.state === 'accepted'" class="mt-2.5 flex items-center gap-3">
      <div class="os-minibar flex-1"><i :style="{ width: `${Math.min(100, (quest.current_value / quest.target) * 100)}%` }"></i></div>
      <span class="os-num shrink-0 text-xs text-muted">{{ i18n.n(quest.current_value, 0) }} / {{ i18n.n(quest.target, 0) }}</span>
    </div>
    <p v-if="status" class="mt-2 flex items-center gap-1.5 text-sm font-medium" :class="quest.state === 'claimed' ? 'text-[var(--os-success)]' : 'text-foreground'">
      <component :is="{ claimed: Check, failed: X }[quest.state] || Lock" class="h-4 w-4 shrink-0" />{{ status }}
    </p>
    <template v-else>
      <p class="os-num mt-2 text-sm" :class="quest.state === 'completed' ? 'font-medium text-[var(--os-success)]' : 'text-muted'">{{ reward }}</p>
      <p v-if="timing && quest.state !== 'completed'" class="mt-1 flex items-start gap-1.5 text-sm text-[var(--os-orange)]"><Timer class="mt-0.5 h-4 w-4 shrink-0" />{{ timing }}</p>
    </template>
  </li>
</template>

<script setup>
import { computed } from 'vue';
import { Check, Lock, Timer, X } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { formatHoursLeft } from '@/utils/duration';
import { statLabel } from '@/utils/items';
import { rewardText } from '@/utils/missions';

// Misión de un personaje de la campaña: qué pide, qué da y, si es un pacto, qué pasa si no se llega.
const props = defineProps({
  quest: { type: Object, required: true },
  before: { type: Object, default: null }, // la que hay que completar antes, si está bloqueada
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['accept', 'claim']);
const i18n = useI18nStore();

const hours = (n) => `${i18n.n(n, 0)} h`;
const buff = (multiplier, time) => i18n.t('quest_buff', { n: `${multiplier < 1 ? '−' : '+'}${i18n.pct(Math.abs(multiplier - 1) * 100, 0)}`, time: hours(time) });

const reward = computed(() => {
  const { coins, gems, xp, buff: bonus } = props.quest.rewards || {};
  return [rewardText({ reward_coins: coins, reward_gems: gems, reward_xp: xp }, i18n), bonus && buff(bonus.multiplier, bonus.hours)].filter(Boolean).join(' · ');
});
const timing = computed(() => {
  const { time_limit_hours: limit, deadline_at: deadline, penalty } = props.quest;
  if (!limit) return '';
  const time = deadline ? i18n.t('quest_time_left', { time: formatHoursLeft(new Date(deadline) - Date.now()) }) : i18n.t('quest_time_limit', { time: hours(limit) });
  const losses = [
    penalty?.coins && `−${i18n.tn('reward_coins', penalty.coins)}`,
    penalty?.curse_hours && buff(Number(penalty.curse_multiplier) || 0.75, penalty.curse_hours),
  ].filter(Boolean);
  return losses.length ? `${time} ${i18n.t('quest_penalty', { list: i18n.list(losses) })}` : time;
});
const status = computed(() => {
  const { state, objective } = props.quest;
  if (state === 'claimed') return i18n.t('quest_state_claimed');
  if (state === 'failed') return i18n.t('quest_state_failed');
  if (state !== 'locked') return '';
  if (props.before) return i18n.t('quest_locked_after', { name: i18n.pick(props.before.name) });
  if (objective?.type === 'kill' && props.quest.enemies_left < props.quest.target) return i18n.t('quest_locked_few');
  if (objective?.type === 'stat_check') return i18n.t('campaign_need_stat', { stat: statLabel(objective.stat), n: objective.min_level });
  return i18n.t('quest_state_locked');
});
</script>
