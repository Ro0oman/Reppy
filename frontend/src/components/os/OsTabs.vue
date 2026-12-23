<template>
  <div role="tablist" :aria-label="label" class="os-tabs" @keydown="onKeydown">
    <button v-for="tab in tabs" :key="tab.id" ref="buttons" type="button" role="tab"
      class="os-tabs__tab" :aria-selected="tab.id === modelValue" :tabindex="tab.id === modelValue ? 0 : -1"
      @click="emit('update:modelValue', tab.id)">
      <component :is="tab.icon" v-if="tab.icon" class="h-4 w-4 shrink-0" />
      <span class="truncate">{{ tab.label }}</span>
      <span v-if="tab.count" class="os-count">{{ tab.count }}</span>
    </button>
  </div>
</template>

<script setup>
import { nextTick, ref } from 'vue';

// Pestañas segmentadas. `tabs`: [{ id, label, icon?, count? }]
const props = defineProps({
  modelValue: { type: String, required: true },
  tabs: { type: Array, required: true },
  label: { type: String, default: undefined },
});
const emit = defineEmits(['update:modelValue']);
const buttons = ref([]);

// Con teclado las pestañas se recorren con las flechas, no con el tabulador.
const onKeydown = async (event) => {
  const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (!move) return;
  event.preventDefault();
  const at = props.tabs.findIndex((tab) => tab.id === props.modelValue);
  const next = (at + move + props.tabs.length) % props.tabs.length;
  emit('update:modelValue', props.tabs[next].id);
  await nextTick();
  buttons.value[next]?.focus();
};
</script>
