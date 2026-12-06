<template>
  <span v-if="level > 0" class="prestige-badge" :class="`tier-${tier}`" :title="i18n.t('prestige_badge_title', { n: roman })">
    <Flame class="prestige-badge__icon" aria-hidden="true" />
    <span class="prestige-badge__roman">{{ roman }}</span>
  </span>
</template>

<script setup>
import { computed } from 'vue';
import { Flame } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { toRoman, prestigeTier } from '@/utils/roman';

const props = defineProps({ level: { type: Number, default: 0 } });
const i18n = useI18nStore();
const roman = computed(() => toRoman(props.level));
const tier = computed(() => prestigeTier(props.level));
</script>

<style scoped>
.prestige-badge {
  --pb: #ff7a1a;
  display: inline-flex; align-items: center; gap: 0.2rem;
  border-radius: 9999px; border: 1px solid color-mix(in srgb, var(--pb) 55%, transparent);
  background: color-mix(in srgb, var(--pb) 16%, transparent);
  color: var(--pb);
  padding: 0.05rem 0.5rem 0.05rem 0.35rem;
  font-weight: 700; letter-spacing: 0.04em; line-height: 1.4; font-size: 0.75rem; white-space: nowrap;
}
.prestige-badge.tier-2 { --pb: #ff5a1a; }
.prestige-badge.tier-3 { --pb: #ff3b30; }
.prestige-badge.tier-4 { --pb: #8fb4ff; }
.prestige-badge__icon { width: 0.85rem; height: 0.85rem; }
.prestige-badge__roman { font-variant-numeric: tabular-nums; }
</style>
