<template>
  <!-- Pociones haciendo efecto, con lo que les queda -->
  <ul v-if="boosts.length" class="os-card os-card--success os-rows text-sm" :aria-label="i18n.t('dash_active_effects')">
    <li v-for="boost in boosts" :key="boost.type" class="flex items-center gap-3 px-3 py-2.5">
      <FlaskConical class="h-4 w-4 shrink-0 text-[var(--os-success)]" />
      <span class="min-w-0 flex-1 font-medium text-foreground">{{ boost.effect }}</span>
      <span class="shrink-0 tabular-nums text-muted">{{ boost.timeLeft }}</span>
    </li>
  </ul>
</template>

<script setup>
import { FlaskConical } from 'lucide-vue-next';
import { useActiveBoosts } from '@/composables/useActiveBoosts';
import { useI18nStore } from '@/stores/i18n';

const i18n = useI18nStore();
const { boosts } = useActiveBoosts();
</script>
