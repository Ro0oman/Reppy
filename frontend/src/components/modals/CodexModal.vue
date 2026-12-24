<template>
  <OsSheet :open="!!attribute" :title="attribute ? statLabel(attribute.key) : ''" :subtitle="attribute ? levelLine : ''" :z-index="110" @close="emit('close')">
    <template v-if="attribute">
      <div class="os-minibar"><i :style="{ width: `${attributePercent(attribute)}%` }"></i></div>
      <p class="os-num mt-2 text-sm text-muted">{{ i18n.n(attribute.xp, 0) }} / {{ i18n.n(attribute.next, 0) }} XP</p>

      <h3 class="os-section mt-5">{{ i18n.t('attr_does') }}</h3>
      <p class="mt-1 leading-relaxed text-foreground">{{ i18n.t(`attr_does_${attribute.key}`) }}</p>
      <h3 class="os-section mt-5">{{ i18n.t('attr_gain') }}</h3>
      <p class="mt-1 leading-relaxed text-foreground">{{ i18n.t(`attr_gain_${attribute.key}`) }}</p>
    </template>
    <template v-if="own && attribute && attribute.route !== route.name" #footer>
      <router-link class="os-command" :to="{ name: attribute.route, params: { lang: i18n.locale } }" @click="emit('close')">{{ i18n.t(attribute.action) }}</router-link>
    </template>
  </OsSheet>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import OsSheet from '@/components/os/OsSheet.vue';
import { useI18nStore } from '@/stores/i18n';
import { attributePercent, attributesOf } from '@/utils/attributes';
import { statLabel } from '@/utils/items';

// Ficha de un atributo: su nivel, qué hace y cómo se sube.
const props = defineProps({
  // 'str', 'dex'…; vacío, cerrada.
  selected: { type: String, default: '' },
  user: { type: Object, default: () => ({}) },
  own: { type: Boolean, default: false },
});
const emit = defineEmits(['close']);
const i18n = useI18nStore();
const route = useRoute();

const attribute = computed(() => attributesOf(props.user).find(({ key }) => key === props.selected));
const levelLine = computed(() => {
  const { level, bonus } = attribute.value;
  return bonus > 0 ? i18n.t('attr_level_bonus', { level, bonus }) : i18n.t('lb_level_n', { n: level });
});
</script>
