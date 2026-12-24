<template>
  <section class="os-card flex items-start gap-3 p-3 pb-1">
    <AvatarFrame :src="auth.user?.avatar_url" :border-css="auth.user?.border_css" :size="44" class="shrink-0" />
    <div class="min-w-0 flex-1 pt-0.5">
      <p class="flex items-baseline justify-between gap-2 text-sm">
        <span class="font-semibold text-foreground">{{ i18n.t('dmg_level') }} {{ auth.user?.current_level || 1 }}</span>
        <span class="text-xs tabular-nums text-muted">{{ i18n.n(xp, 0) }} / {{ i18n.n(needed, 0) }} XP</span>
      </p>
      <div class="os-minibar mt-1.5"><i :style="{ width: `${Math.min(100, (xp / needed) * 100)}%` }"></i></div>
      <div class="flex flex-wrap items-center gap-x-3">
        <HitButton v-if="power" :power="power" />
        <BattleActiveBuffs />
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import BattleActiveBuffs from '@/components/battle/BattleActiveBuffs.vue';
import HitButton from '@/components/battle/HitButton.vue';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';

// Quién pega: su nivel, su golpe medio y las pociones que le están haciendo efecto.
defineProps({ power: { type: Object, default: null } }); // `combatPower` de GET /api/reps/stats
const auth = useAuthStore();
const i18n = useI18nStore();
const xp = computed(() => Math.max(0, auth.user?.xp_into_level || 0));
const needed = computed(() => Math.max(1, auth.user?.xp_for_next_level || 1));
</script>
