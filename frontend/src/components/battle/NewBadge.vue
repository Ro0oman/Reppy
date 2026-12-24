<template>
  <span v-if="featureSeen.isNew(featureKey)" class="os-chip os-chip--accent">{{ i18n.t('badge_new') }}</span>
</template>

<script setup>
import { onMounted } from 'vue';
import { useFeatureSeenStore } from '@/stores/featureSeen';
import { useI18nStore } from '@/stores/i18n';

// «Nuevo» hasta que la persona entra en esa parte (stores/featureSeen.js).
defineProps({ featureKey: { type: String, required: true } });
const featureSeen = useFeatureSeenStore();
const i18n = useI18nStore();
onMounted(() => featureSeen.load());
</script>
