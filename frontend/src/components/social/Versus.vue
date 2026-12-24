<template>
  <ul class="space-y-3">
    <li v-for="side in sides" :key="side.id" class="flex items-center gap-3">
      <UserAvatar :src="side.avatar" :name="side.name" class="h-10 w-10 shrink-0 rounded-full" />
      <div class="min-w-0 flex-1">
        <p class="flex items-baseline justify-between gap-3">
          <span class="flex min-w-0 items-center gap-1.5 text-foreground" :class="side.won ? 'font-semibold' : 'font-medium'">
            <span class="truncate">{{ side.name }}</span>
            <Trophy v-if="side.won" class="h-4 w-4 shrink-0 self-center text-amber-500" :aria-label="i18n.t('pvp_card_winner')" />
          </span>
          <span class="shrink-0 text-sm tabular-nums text-muted"><b class="font-semibold text-foreground">{{ side.value }}</b> {{ side.unit }}</span>
        </p>
        <span class="os-minibar mt-1.5 block" :class="`os-minibar--${side.tone || 'blue'}`"><i :style="{ width: `${Math.min(100, Math.max(0, side.percent))}%` }"></i></span>
      </div>
    </li>
  </ul>
</template>

<script setup>
import { Trophy } from 'lucide-vue-next';
import UserAvatar from '@/components/ui/UserAvatar.vue';
import { useI18nStore } from '@/stores/i18n';

// Dos personas y cómo va cada una, en un duelo o en un reto de 24 horas.
// `sides`: [{ id, name, avatar, value, unit, percent, tone?, won? }]
defineProps({ sides: { type: Array, required: true } });
const i18n = useI18nStore();
</script>
