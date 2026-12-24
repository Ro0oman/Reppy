<template>
  <ul class="os-rows">
    <li v-for="attribute in attributes" :key="attribute.key">
      <button type="button" class="flex w-full items-center gap-3 py-3 text-left" @click="emit('select', attribute.key)">
        <span class="os-tile"><component :is="attribute.icon" class="h-5 w-5" /></span>
        <span class="min-w-0 flex-1">
          <span class="flex items-baseline justify-between gap-2">
            <span class="font-medium text-foreground">{{ statLabel(attribute.key) }}</span>
            <span class="shrink-0 text-sm text-muted">{{ i18n.t('comp_level_short') }} <span class="os-num font-medium text-foreground">{{ attribute.level }}</span></span>
          </span>
          <span class="os-minibar mt-2 block"><i :style="{ width: `${attributePercent(attribute)}%` }"></i></span>
        </span>
        <ChevronRight class="h-4 w-4 shrink-0 text-muted" />
      </button>
    </li>
  </ul>
</template>

<script setup>
import { computed } from 'vue';
import { ChevronRight } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { attributePercent, attributesOf } from '@/utils/attributes';
import { statLabel } from '@/utils/items';

// Los siete atributos de una persona; al tocar uno se abre su ficha (CodexModal).
const props = defineProps({ user: { type: Object, default: () => ({}) } });
const emit = defineEmits(['select']);
const i18n = useI18nStore();
const attributes = computed(() => attributesOf(props.user));
</script>
