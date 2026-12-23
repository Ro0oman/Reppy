<template>
  <!-- Pociones haciendo efecto, en una línea -->
  <ul v-if="boosts.length" class="flex flex-wrap gap-2" :aria-label="i18n.t('dash_active_effects')">
    <li v-for="boost in boosts" :key="boost.type" class="os-chip os-chip--success">
      <FlaskConical class="h-3.5 w-3.5" />{{ boost.effect }}<span class="tabular-nums opacity-80">{{ boost.timeLeft }}</span>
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
