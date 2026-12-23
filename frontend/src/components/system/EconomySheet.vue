<template>
  <OsSheet :open="open" :title="i18n.t('economy_title')" @close="emit('close')">
    <dl class="grid grid-cols-2 gap-2">
      <div class="rounded-lg bg-[var(--os-panel-raised)] p-3">
        <dt class="flex items-center gap-1.5 text-sm text-muted"><Coins class="h-4 w-4 text-amber-500" /> {{ i18n.t('economy_coins') }}</dt>
        <dd class="os-num mt-0.5 text-xl font-semibold text-foreground">{{ number(authStore.user?.reppy_coins) }}</dd>
      </div>
      <div class="rounded-lg bg-[var(--os-panel-raised)] p-3">
        <dt class="flex items-center gap-1.5 text-sm text-muted"><Gem class="h-4 w-4 text-primary-500" /> {{ i18n.t('economy_gems') }}</dt>
        <dd class="os-num mt-0.5 text-xl font-semibold text-foreground">{{ number(authStore.user?.reppy_gems) }}</dd>
      </div>
    </dl>

    <h3 class="os-section mt-6">{{ i18n.t('economy_earn_title') }}</h3>
    <ul class="os-rows mt-1">
      <li v-for="way in EARN" :key="way.id" class="flex items-center gap-3 py-3">
        <component :is="way.icon" class="h-5 w-5 shrink-0 text-muted" />
        <div class="min-w-0 flex-1">
          <p class="text-sm font-medium text-foreground">{{ i18n.t(`economy_earn_${way.id}`) }}</p>
          <p class="text-sm text-muted">{{ i18n.t(`economy_earn_${way.id}_desc`) }}</p>
        </div>
        <span class="shrink-0 text-right text-sm font-semibold text-foreground">{{ i18n.t(`economy_earn_${way.id}_value`) }}</span>
      </li>
    </ul>

    <h3 class="os-section mt-5">{{ i18n.t('economy_spend_title') }}</h3>
    <ul class="mt-2 space-y-2 text-sm text-muted">
      <li class="flex gap-3"><Coins class="mt-0.5 h-4 w-4 shrink-0 text-amber-500" /> {{ i18n.t('economy_spend_coins') }}</li>
      <li class="flex gap-3"><Gem class="mt-0.5 h-4 w-4 shrink-0 text-primary-500" /> {{ i18n.t('economy_spend_gems') }}</li>
    </ul>

    <template #footer>
      <router-link class="os-command os-command--secondary" :to="{ name: 'missions', params: { lang: i18n.locale } }" @click="emit('close')">{{ i18n.t('nav_missions') }}</router-link>
      <router-link class="os-command" :to="{ name: 'shop', params: { lang: i18n.locale } }" @click="emit('close')">{{ i18n.t('dock_shop') }}</router-link>
    </template>
  </OsSheet>
</template>

<script setup>
import { CalendarCheck, Coins, Dices, Dumbbell, Flame, Gem, Sunrise, Target } from 'lucide-vue-next';
import OsSheet from '@/components/os/OsSheet.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';

defineProps({ open: { type: Boolean, default: false } });
const emit = defineEmits(['close']);

const authStore = useAuthStore();
const i18n = useI18nStore();

// Las cifras están en los textos (economy_earn_*). Salen de exercises.coin_multiplier,
// utils/firstHit.js, utils/stats.js (racha), utils/streak.js (semana) y roulette.js.
const EARN = [
  { id: 'reps', icon: Dumbbell },
  { id: 'first', icon: Sunrise },
  { id: 'streak', icon: Flame },
  { id: 'week', icon: CalendarCheck },
  { id: 'missions', icon: Target },
  { id: 'wheel', icon: Dices },
];

const number = (value) => new Intl.NumberFormat(i18n.locale === 'es' ? 'es-ES' : 'en-GB').format(Number(value) || 0);
</script>
